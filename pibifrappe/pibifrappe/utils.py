# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import datetime
import hashlib
import math
import os
import re
import tempfile
import time
from email import policy
from email.parser import BytesParser
from email.utils import parsedate_to_datetime
from ftplib import FTP, FTP_TLS, error_perm
from html import escape as html_escape

import frappe
import html2markdown
import requests
from frappe import _, enqueue, get_doc, msgprint, throw
from frappe.model.document import Document
from frappe.utils.backups import scheduled_backup
from frappe.utils.password import get_decrypted_password
from requests.auth import HTTPBasicAuth

NETWORK_TIMEOUT = 60  # seconds to connect or wait for an answer
UPLOAD_TIMEOUT = 3600  # seconds between bytes while streaming a backup file
# Files above this size go up in pieces (Nextcloud chunked upload v2): a single PUT of a
# multi-GB backup is refused by the server's request size limit (12 GB private files,
# 14/10/2026). Each piece is one small request; Nextcloud joins them on the final MOVE.
CHUNK_SIZE = 100 * 1024 * 1024
CHUNK_RETRIES = 3


def _webdav_put(remote_url, file_path, auth, chunk_size=CHUNK_SIZE):
    """Upload ``file_path`` to the WebDAV ``remote_url``: one PUT for small files, Nextcloud
    chunked upload (v2) for big ones. Returns the final HTTP response."""
    size = os.path.getsize(file_path)
    marker = "/remote.php/dav/files/"
    if size <= chunk_size or marker not in remote_url:
        with open(file_path, "rb") as f:
            return requests.put(remote_url, data=f, auth=auth, timeout=(NETWORK_TIMEOUT, UPLOAD_TIMEOUT))

    base, rest = remote_url.split(marker, 1)
    user = rest.split("/", 1)[0]
    upload_dir = "{0}/remote.php/dav/uploads/{1}/pibifrappe-{2}".format(base, user, frappe.generate_hash(length=16))
    headers = {"Destination": remote_url, "OC-Total-Length": str(size)}
    r = requests.request("MKCOL", upload_dir, headers=headers, auth=auth, timeout=NETWORK_TIMEOUT)
    if r.status_code not in (200, 201):
        return r
    try:
        with open(file_path, "rb") as f:
            n = 0
            while True:
                piece = f.read(chunk_size)
                if not piece:
                    break
                n += 1
                chunk_url = "{0}/{1:05d}".format(upload_dir, n)
                for attempt in range(1, CHUNK_RETRIES + 1):
                    try:
                        r = requests.put(chunk_url, data=piece, headers=headers, auth=auth,
                                         timeout=(NETWORK_TIMEOUT, UPLOAD_TIMEOUT))
                        if r.status_code in (200, 201, 204):
                            break
                    except requests.RequestException:
                        if attempt == CHUNK_RETRIES:
                            raise
                    time.sleep(5 * attempt)
                if r.status_code not in (200, 201, 204):
                    return r
        return requests.request("MOVE", upload_dir + "/.file", headers=dict(headers, Overwrite="T"),
                                auth=auth, timeout=(NETWORK_TIMEOUT, UPLOAD_TIMEOUT))
    except Exception:
        requests.delete(upload_dir, auth=auth, timeout=NETWORK_TIMEOUT)
        raise


@frappe.whitelist()
def haversine(lon1, lat1, lon2, lat2):
    # Pure maths, no data access; arguments arrive as text over HTTP
    lon1, lat1, lon2, lat2 = (float(v) for v in (lon1, lat1, lon2, lat2))
    R = 6371000
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)

    a = math.sin(dphi/2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))

    # Distancia en metros entre dos coordenadas
    return R * c

def decode_bytes(content):
    """Decode bytes to string with multi-encoding fallback."""
    if isinstance(content, str):
        return content
    for enc in ('utf-8', 'iso-8859-1', 'windows-1252', 'latin-1'):
        try:
            return content.decode(enc)
        except (UnicodeDecodeError, AttributeError):
            continue
    return content.decode('utf-8', errors='replace')


def save_attachment_dedup(attachment, doctype, docname):
    """Save attachment with content-hash deduplication.
    Returns dict with filename and duplicate flag, or None if no content."""
    content = attachment.get('content')
    if not content:
        return None

    content_hash = hashlib.md5(content).hexdigest()

    existing = frappe.db.get_value("File", {
        "content_hash": content_hash,
        "attached_to_doctype": doctype,
        "attached_to_name": docname
    }, "name")

    if existing:
        return {"filename": attachment['filename'], "duplicate": True}

    file_doc = frappe.get_doc({
        'doctype': 'File',
        'file_name': attachment['filename'],
        'attached_to_doctype': doctype,
        'attached_to_name': docname,
        'is_private': 1,
        'content': content,
        'content_type': attachment.get('content_type', 'application/octet-stream')
    })
    file_doc.insert()
    return {"filename": attachment['filename'], "duplicate": False}


def convert_date(date_str):
    """Convert various date string formats to YYYY-MM-DD."""
    if not date_str:
        return frappe.utils.today()

    date_str = str(date_str).strip()

    # Try ISO format (MSG dates: "2022-10-01 11:47:09.634718+02:00")
    try:
        dt = datetime.datetime.fromisoformat(date_str)
        return dt.strftime('%Y-%m-%d')
    except (ValueError, TypeError):
        pass

    # Try RFC 2822 format (EML dates: "Tue, 20 Jan 2026 07:34:32 +0000")
    try:
        dt = parsedate_to_datetime(date_str)
        return dt.strftime('%Y-%m-%d')
    except (ValueError, TypeError):
        pass

    return frappe.utils.today()


def parse_eml(content):
    """Parse the bytes of an .eml file and return structured email data."""
    msg = BytesParser(policy=policy.default).parsebytes(content)

    subject = msg.get('Subject', '')
    from_ = msg.get('From', '')
    to_ = msg.get('To', '')
    cc = msg.get('CC', '')
    bcc = msg.get('BCC', '')
    date_ = msg.get('Date', '')

    raw_mid = msg.get('Message-ID', '')
    message_id = raw_mid.strip().strip('<>') if raw_mid else ''
    raw_irt = msg.get('In-Reply-To', '')
    in_reply_to = raw_irt.strip().strip('<>') if raw_irt else ''

    # Body extraction
    body = ''
    body_part = msg.get_body(preferencelist=('html', 'plain'))
    if body_part:
        if body_part.get_content_type() == 'text/plain':
            text = body_part.get_content()
            body = '<pre style="white-space: pre-wrap; font-family: inherit;">{}</pre>'.format(
                html_escape(text)
            )
        else:
            body = body_part.get_content()

    # Extract attachments (skip inline images)
    attachments = []
    if msg.is_multipart():
        for part in msg.iter_parts():
            filename = part.get_filename()
            if not filename:
                continue

            content_disposition = str(part.get('Content-Disposition', ''))
            content_type = part.get_content_type()

            # Skip inline images (email signatures, embedded images)
            if 'inline' in content_disposition and content_type.startswith('image/'):
                continue

            payload = part.get_payload(decode=True)
            if payload:
                attachments.append({
                    'filename': filename,
                    'content': payload,
                    'content_type': content_type
                })

    content = html2markdown.convert(body) if body else ''

    # Extract email address from From header
    _, from_email = extract_email_address(from_)

    return {
        'subject': subject,
        'from': from_,
        'from_email': from_email,
        'to': to_,
        'cc': cc,
        'bcc': bcc,
        'date': date_,
        'body': body,
        'content': content,
        'message_id': message_id,
        'in_reply_to': in_reply_to,
        'attachments': attachments
    }


def clean_msg_str(value):
    """Strip null bytes and whitespace from MSG string fields."""
    if not value:
        return ''
    return str(value).replace('\x00', '').strip()


def extract_email_address(raw):
    """Extract email from 'Display Name <email>' format.
    Returns (display_name, email) tuple."""
    if not raw:
        return ('', '')
    raw = clean_msg_str(raw)
    match = re.search(r'<([^>]+)>', raw)
    if match:
        email = match.group(1).strip()
        name = raw[:match.start()].strip().strip('"')
        return (name, email)
    # Check if the raw string itself looks like an email
    if '@' in raw:
        return ('', raw)
    return (raw, '')


def format_sender(raw):
    """Format sender string for Communication.
    Returns 'name <email>' if both present, or just what's available."""
    name, email = extract_email_address(raw)
    if name and email:
        return f'{name} <{email}>'
    if email:
        return email
    return name


def parse_msg(content):
    """Parse the bytes of a Microsoft Outlook .msg file and return structured email data."""
    import extract_msg

    # extract_msg wants a path: the File may live on external storage, so write its bytes
    # to a temporary file that is removed once parsed
    with tempfile.NamedTemporaryFile(suffix=".msg") as tmp:
        tmp.write(content)
        tmp.flush()
        return _parse_msg_file(extract_msg, tmp.name)


def _parse_msg_file(extract_msg, file_path):
    with extract_msg.Message(file_path) as msg:
        subject = clean_msg_str(msg.subject)
        sender = clean_msg_str(msg.sender)
        to = clean_msg_str(msg.to)
        cc = clean_msg_str(msg.cc)
        bcc = clean_msg_str(getattr(msg, 'bcc', ''))
        date_str = clean_msg_str(str(msg.date)) if msg.date else ''
        message_id = clean_msg_str(getattr(msg, 'messageId', '')).strip('<>')
        in_reply_to = clean_msg_str(getattr(msg, 'inReplyTo', '')).strip('<>')

        # Format sender: extract email from angle brackets if present
        sender = format_sender(sender)

        # Body: prefer HTML, fallback to plain text, then RTF
        body = ''
        html_body = getattr(msg, 'htmlBody', None)
        if html_body:
            if isinstance(html_body, bytes):
                html_body = decode_bytes(html_body)
            body = html_body
        elif msg.body:
            body = '<pre style="white-space: pre-wrap; font-family: inherit;">{}</pre>'.format(
                html_escape(msg.body)
            )
        else:
            rtf_body = getattr(msg, 'rtfBody', None)
            if rtf_body:
                if isinstance(rtf_body, bytes):
                    rtf_body = decode_bytes(rtf_body)
                text = re.sub(r'\\[a-z]+\d*\s?', '', rtf_body)
                text = re.sub(r'[{}]', '', text)
                body = '<pre style="white-space: pre-wrap; font-family: inherit;">{}</pre>'.format(
                    html_escape(text)
                )

        # Extract attachments (skip inline images by content ID heuristic)
        attachments = []
        for att in msg.attachments:
            filename = getattr(att, 'longFilename', None) or getattr(att, 'shortFilename', None)
            if not filename:
                continue
            filename = filename.replace('\x00', '').strip()
            if not filename:
                continue

            att_data = getattr(att, 'data', None)
            if not att_data:
                continue

            content_type = getattr(att, 'mimetype', None) or 'application/octet-stream'

            # Skip small embedded images likely from email signatures
            is_inline_image = (
                content_type.startswith('image/')
                and filename.lower().startswith('image')
                and len(att_data) < 50000
            )
            if is_inline_image:
                continue

            attachments.append({
                'filename': filename,
                'content': att_data,
                'content_type': content_type
            })

        content = html2markdown.convert(body) if body else ''

        # Extract email for 'from_email' field (just the address)
        _, from_email = extract_email_address(sender)

        return {
            'subject': subject,
            'from': sender,
            'from_email': from_email,
            'to': to,
            'cc': cc,
            'bcc': bcc,
            'date': date_str,
            'body': body,
            'content': content,
            'message_id': message_id,
            'in_reply_to': in_reply_to,
            'attachments': attachments
        }


@frappe.whitelist()
def import_email_file(doctype, docname, file_name=None, email_file=None):
    """Unified email import supporting .eml and .msg formats.
    Parses headers, body, and attachments with deduplication.

    file_name is the name of the uploaded File. Several Files can share one file_url
    (pibidrive deduplicates content), so the URL (email_file, kept for old callers) is only
    accepted when exactly one File has it."""
    frappe.has_permission(doctype, "write", docname, throw=True)
    if not file_name:
        matches = frappe.get_all("File", filters={"file_url": email_file}, pluck="name", limit=2) if email_file else []
        if len(matches) != 1:
            frappe.throw(_("Upload the email file again: it could not be identified."))
        file_name = matches[0]
    file_doc = frappe.get_doc("File", file_name)
    file_doc.check_permission("read")
    ext = os.path.splitext(file_doc.file_name or file_doc.file_url or "")[1].lower()

    if ext not in (".eml", ".msg"):
        frappe.throw(_("Unsupported format. Please upload .eml or .msg files."))

    # get_content() reads through the File (local disk or external storage); it decodes text
    content = file_doc.get_content()
    if isinstance(content, str):
        content = content.encode()
    parsed = parse_eml(content) if ext == ".eml" else parse_msg(content)

    # Check for duplicate email by Message-ID on this record
    parsed['is_duplicate_email'] = False
    if parsed.get('message_id'):
        existing = frappe.db.get_value("Communication", {
            "message_id": parsed['message_id'],
            "reference_doctype": doctype,
            "reference_name": docname
        }, "name")
        if existing:
            parsed['is_duplicate_email'] = True
            parsed['existing_communication'] = existing

    # Save attachments with hash-based deduplication
    saved = 0
    skipped = 0
    for att in parsed.get('attachments', []):
        result = save_attachment_dedup(att, doctype, docname)
        if result:
            if result.get('duplicate'):
                skipped += 1
            else:
                saved += 1

    parsed['attachments_saved'] = saved
    parsed['attachments_skipped'] = skipped

    # Remove binary content from JSON response
    parsed.pop('attachments', None)

    return parsed


@frappe.whitelist()
def create_communication(args):
    """Create a Communication document from parsed email data."""
    args = frappe.parse_json(args)
    frappe.has_permission(args.get('contact_doctype'), "write", args.get('contact'), throw=True)
    date = convert_date(args.get('date'))

    # Use from_email if available; if no valid email, use current user
    sender_email = args.get('from_email') or ''
    sender_display = args.get('from') or ''
    if not sender_email or '@' not in sender_email:
        sender_email = frappe.session.user
        # Preserve original sender name if available
        if sender_display and '@' not in sender_display:
            sender_full_name = sender_display
        else:
            sender_full_name = ''
    else:
        sender_full_name = sender_display

    comm_data = {
        'doctype': 'Communication',
        'subject': args.get('subject'),
        'sender': sender_email,
        'sender_full_name': sender_full_name,
        'recipients': args.get('to'),
        'cc': args.get('cc'),
        'bcc': args.get('bcc'),
        'communication_date': date,
        'content': args.get('body'),
        'communication_medium': 'Email',
        'reference_doctype': args.get('contact_doctype'),
        'reference_name': args.get('contact'),
        'reference_owner': args.get('contact_owner'),
        'communication_type': 'Communication',
        'status': 'Linked',
        'sent_or_received': 'Received'
    }

    # Email threading support
    if args.get('message_id'):
        comm_data['message_id'] = args.get('message_id')
    if args.get('in_reply_to'):
        comm_data['in_reply_to'] = args.get('in_reply_to')

    communication = get_doc(comm_data)
    # The user can write to the referenced document (checked above); a Communication
    # needs no permission of its own to be linked to it
    communication.insert(ignore_permissions=True)

    return communication.as_dict()

@frappe.whitelist()
def clear_document_cache(doctype):
    # Deletes cache keys named after the argument: System Manager only, and only for real doctypes
    frappe.only_for("System Manager")
    if not doctype or not frappe.db.exists("DocType", doctype):
        frappe.throw(_("DocType {0} not found").format(doctype))
    frappe.clear_document_cache(doctype)
    frappe.cache().delete_value(f"report:{doctype}")
    frappe.cache().delete_value(f"doctype:{doctype}")
    frappe.cache().delete_value(f"{doctype}")

@frappe.whitelist()
def get_coordinates_from_address(address=None, city=None, province=None, country=None, postal_code=None):
  base_url = "https://nominatim.openstreetmap.org/search"
  headers = {
    "User-Agent": "pibifrappe/0.0.1"
  }
  params = {
    "format": "json",
    "limit": 1
  }

  if address:
    params["street"] = address
  if city:
    params["city"] = city
  if province:
    params["state"] = province
  if country:
    params["country"] = country
  if postal_code:
    params["postalcode"] = postal_code

  response = requests.get(base_url, headers=headers, params=params, timeout=NETWORK_TIMEOUT)

  if response.status_code == 200:
    data = response.json()

    if data:
      return data
  else:
    frappe.log_error(f"Failed to fetch geolocation for address: {address}", "Nominatim API Error")
    return None


def backup_and_upload_to_nc_ftp(forced_exec=False, with_files=None):
    """Backup job: a failure is logged and System Managers are notified, never silent.
    ``with_files`` None follows «Include files»; True/False is set by the scheduler."""
    try:
        return _backup_and_upload_to_nc_ftp(forced_exec=forced_exec, with_files=with_files)
    except Exception:
        # The worker (execute_job) rolls the job's transaction back when it raises: start from a
        # clean transaction so report_backup_failure commits the Error Log before re-raising,
        # otherwise the log would vanish and the notification would point at a missing record.
        traceback = frappe.get_traceback()
        frappe.db.rollback()
        report_backup_failure(traceback)
        raise


def ftp_tls_enabled():
    """ftp_tls defaults to on: a site whose Settings predate the field (no stored value) keeps FTPS."""
    stored = frappe.db.get_value(
        "Singles", {"doctype": "pibiFrappe Settings", "field": "ftp_tls"}, "value", order_by=None
    )
    return stored is None or frappe.utils.cint(stored) == 1


def report_backup_failure(message):
    """Error Log plus a notification (bell, and e-mail per the user's settings) to System Managers.

    Commits the current transaction: the Error Log must exist before the notification job that
    links to it is queued, and must survive a later rollback of the backup job.
    """
    from frappe.desk.doctype.notification_log.notification_log import (
        enqueue_create_notification,
    )
    from frappe.utils.user import get_users_with_role

    error_log = frappe.log_error(title="pibiFrappe backup failed", message=message)
    frappe.db.commit()
    # Administrator is not listed by get_users_with_role: it gets the alert when nobody else would.
    # Notification Logs are addressed by e-mail.
    users = get_users_with_role("System Manager") or ["Administrator"]
    emails = frappe.get_all("User", filters={"name": ["in", users], "enabled": 1}, pluck="email")
    enqueue_create_notification(
        [email for email in emails if email],
        {
            "type": "Alert",
            "document_type": "Error Log",
            "document_name": error_log.name,
            "subject": _("pibiFrappe: the off-site backup of {0} failed").format(frappe.local.site),
            "email_content": _("See the Error Log {0} for the details.").format(error_log.name),
        },
    )
    return error_log


def _backup_and_upload_to_nc_ftp(forced_exec=False, with_files=None):
    """
    Perform a backup of a Frappe site and upload it to a NextCloud server via WebDAV
    (big files in pieces, see ``_webdav_put``).
    """
    nextcloud_url = frappe.db.get_single_value("pibiFrappe Settings", "webdav")
    ftp_host = frappe.db.get_single_value("pibiFrappe Settings", "ftp_host")
    if (not nextcloud_url or nextcloud_url == "") and (not ftp_host or ftp_host == ""):
        return "Backup not configured in Nextcloud"

    include_files = frappe.db.get_single_value("pibiFrappe Settings", "include_files")
    ignore_files = (include_files == 0) if with_files is None else not with_files

    backup = scheduled_backup(
        ignore_files=ignore_files,
        backup_path_db=None,
        backup_path_files=None,
        backup_path_private_files=None,
        force=forced_exec
    )

    if not backup:
        raise Exception("No backup files were found.")
    # site_config holds the database password and the encryption key: it is never sent off
    # the server. Keep the encryption key safe separately; restoring needs it.
    backup_files = [backup.backup_path_db]
    if not ignore_files:
        backup_files += [p for p in (backup.backup_path_files, backup.backup_path_private_files) if p]

    remove_versions = frappe.db.get_single_value("pibiFrappe Settings", "remove_versions")
    day_abbr = datetime.datetime.now().strftime("%a")

    if nextcloud_url:
        username  = frappe.db.get_single_value("pibiFrappe Settings", "nc_user")
        password = get_decrypted_password("pibiFrappe Settings", "pibiFrappe Settings","nc_password")

        # Upload each file to NextCloud via WebDAV
        webdav_base = f"{nextcloud_url}/"
        auth = HTTPBasicAuth(username, password)

        for file_path in backup_files:
            # We've uploaded a new name.
            # We'll keep the same name for file backups and use a different one each week for the database.
            file_name = os.path.basename(file_path)
            if "-files" in file_name:
                new_filename = re.sub(r"^[^-]+-", "", file_name)
            else:
                new_filename = re.sub(r"^[^-]+-", f"{day_abbr}-", file_name)
            remote_url = webdav_base + new_filename

            if remove_versions == 1:
                temp_url = remote_url + ".old"
                r_move = requests.request(
                    "MOVE",
                    remote_url,
                    headers={"Destination": temp_url},
                    auth=auth,
                    timeout=NETWORK_TIMEOUT,
                )

            r = _webdav_put(remote_url, file_path, auth)

            if r.status_code not in (200, 201, 204):
                raise Exception(f"Error uploading {file_name}: {r.status_code} {r.text}")
            else:
                if remove_versions == 1 and r_move.status_code in (200, 201, 204):
                    requests.delete(temp_url, auth=auth, timeout=NETWORK_TIMEOUT)

    # Upload each file to host via FTP
    if ftp_host:
        ftp_user  = frappe.db.get_single_value("pibiFrappe Settings", "ftp_user")
        ftp_pass = get_decrypted_password("pibiFrappe Settings", "pibiFrappe Settings","ftp_password")
        ftp_path  = frappe.db.get_single_value("pibiFrappe Settings", "ftp_path")

        # FTPS (explicit TLS) unless the Settings say plain FTP (ftp_tls off): with plain FTP the
        # credentials and backups travel in clear text, so it has to be chosen knowingly
        if ftp_tls_enabled():
            ftp = FTP_TLS(ftp_host, timeout=NETWORK_TIMEOUT)
            ftp.login(user=ftp_user, passwd=ftp_pass)
            ftp.prot_p()
        else:
            ftp = FTP(ftp_host, timeout=NETWORK_TIMEOUT)
            ftp.login(user=ftp_user, passwd=ftp_pass)
        ftp.cwd(ftp_path)
        ftp_errors = []

        for file_path in backup_files:
            # We've uploaded a new name.
            # We'll keep the same name for file backups and use a different one each week for the database.
            file_name = os.path.basename(file_path)
            if "-files" in file_name:
                new_filename = re.sub(r"^[^-]+-", "", file_name)
            else:
                new_filename = re.sub(r"^[^-]+-", f"{day_abbr}-", file_name)

            try:
                    lexists = ftp.nlst()
                    old_name = new_filename  + ".old"
                    if new_filename  in lexists:
                        ftp.rename(new_filename, old_name)

                    with open(file_path, 'rb') as f:
                        ftp.storbinary(f'STOR {new_filename}', f)

                    lexists = ftp.nlst()
                    if  new_filename in lexists and old_name in lexists:
                        ftp.delete(old_name)

            except error_perm as e:
                ftp_errors.append(f"Permission denied for {file_name}: {e}")
            except Exception as e:
                ftp_errors.append(f"Error uploading {file_name}: {e}")

        # Cerrar la conexión al terminar
        ftp.quit()
        if ftp_errors:
            # The other files went up: report without failing the job
            report_backup_failure(f"FTP upload to {ftp_host}:\n" + "\n".join(ftp_errors))

def daily_backup():
    """Scheduler entry: the daily off-site copy (a recent local backup is reused). With
    «Files only in the weekly backup» it carries only the database."""
    include_files = frappe.db.get_single_value("pibiFrappe Settings", "include_files")
    files_weekly = frappe.db.get_single_value("pibiFrappe Settings", "files_weekly")
    queue_backup(forced_exec=False, with_files=bool(include_files) and not files_weekly)


def weekly_backup():
    """Scheduler entry: with «Files only in the weekly backup», the weekly copy with the
    files (a fresh local backup: the recent daily one has no files)."""
    if frappe.db.get_single_value("pibiFrappe Settings", "include_files") and \
            frappe.db.get_single_value("pibiFrappe Settings", "files_weekly"):
        queue_backup(forced_exec=True, with_files=True)


@frappe.whitelist()
def enqueue_backup_nc_ftp(forced_exec=False):
    """Backup button of pibiFrappe Settings."""
    frappe.only_for("System Manager")
    queue_backup(forced_exec=forced_exec)
    return _("Backup queued successfully.")


def queue_backup(forced_exec=False, with_files=None):
    frappe.enqueue(
        "pibifrappe.pibifrappe.utils.backup_and_upload_to_nc_ftp",
        queue="long",
        timeout=2 * 3600,
        job_name="Backup NextCloud FTP",
        job_id=f"pibifrappe-backup-{frappe.local.site}" + ("-files" if with_files else ""),
        deduplicate=True,
        forced_exec=forced_exec,
        with_files=with_files,
    )

def _doc_as_dict(doc):
    """A Document or a dict (or its JSON) as a plain dict; anything else is refused."""
    if isinstance(doc, Document):
        return doc.as_dict()
    if isinstance(doc, str):
        doc = frappe.parse_json(doc)
    if isinstance(doc, dict):
        return dict(doc)
    frappe.throw(_("doc must be a document or a dict"))


def _doc_with_additional_data(doc, additional_data):
    """Merge doc's fields over a copy of additional_data (the caller's dict is left untouched)."""
    if isinstance(additional_data, str):
        additional_data = frappe.parse_json(additional_data)
    data = dict(additional_data or {})
    data.update(_doc_as_dict(doc))
    return data


def _called_over_http():
    # Server Scripts reach these helpers through frappe.call inside safe_exec
    return bool(getattr(frappe.local, "request", None)) and not frappe.flags.in_safe_exec


@frappe.whitelist()
def send_complex_notification(code: str, recipient_email: str, subject: str, message: str, doc=None, user_group="", additional_data=None):
    if not isinstance(doc, Document) and _called_over_http():
        # From outside (not a Server Script, not Python code) it inserts with ignore_permissions:
        # only for users who could create the notification themselves
        frappe.has_permission("pibiFrappe Complex Notification", "create", throw=True)
    additional_data = _doc_with_additional_data(doc, additional_data)
    json_doc = frappe.render_template("{{ data | tojson }}", {"data": additional_data})

    usuarios_str = ""
    if user_group and user_group != "":
        usuarios_grupo = frappe.get_all(
            "User Group Member",
            filters={"parent": user_group},
            fields=["user"]
        )

        if usuarios_grupo:
            lista_usuarios_grupo = [u.user for u in usuarios_grupo]
            usuarios_str = ", ".join(lista_usuarios_grupo)

    doctype = additional_data.get("doctype") or ""
    docname = additional_data.get("name") or ""
    docref = doctype.lower().replace(" ", "-")
    notification = frappe.get_doc({
        "doctype": "pibiFrappe Complex Notification",
        "code": code,
        "subject": subject,
        "recipient_email": recipient_email,
        "other_recipients": usuarios_str,
        "default_message": message,
        "link_document": f"/app/{docref}/{docname}" if docref and docname else "",
        "source_document": json_doc
    })

    notification.insert(ignore_permissions=True)

    return True

@frappe.whitelist()
def get_json_doc(doc=None, additional_data=None):
    additional_data = _doc_with_additional_data(doc, additional_data)
    safe_data = frappe.parse_json(frappe.as_json(additional_data))
    json_doc = frappe.render_template("{{ data | tojson }}", {"data": safe_data})
    return json_doc
