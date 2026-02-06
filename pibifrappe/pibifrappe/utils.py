# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe
import math
import requests
import hashlib

from frappe.utils.file_manager import get_file_path, save_file
from frappe import get_doc, _, msgprint, throw, enqueue
from email import policy
from email.parser import BytesParser
from email.utils import parsedate_to_datetime
from html import escape as html_escape
import html2markdown
import os
import re
from pathlib import Path

from requests.auth import HTTPBasicAuth
from frappe.utils.password import get_decrypted_password
from frappe.utils.backups import scheduled_backup
import datetime
import time
from ftplib import FTP


@frappe.whitelist()
def file_to_array(file_name: str):
    """Reads a file in /public/files/ and returns a list with one entry per line."""
    if not file_name:
        frappe.throw("You must specify the file name.")

    site_path = frappe.get_site_path("public", "files")
    file_path = os.path.join(site_path, file_name)

    if not os.path.exists(file_path):
        frappe.throw(f"The file {file_name} does not exist in /public/files/")

    with open(file_path, "r", encoding="utf-8") as f:
        lines = [line.strip() for line in f.readlines()]

    return lines

@frappe.whitelist()
def get_untranslated_literals(app_name: str, lang: str) -> list[str]:
    """
    Devuelve una lista con los literales (msgid) que no tienen traducción
    en el archivo .po de una app Frappe.

    Args:
        app_name (str): Nombre de la app (por ejemplo 'miapp')
        lang (str): Código del idioma (por ejemplo 'es')

    Returns:
        list[str]: Lista de literales no traducidos
    """
    # Obtiene la ruta completa de la app (por ejemplo: /home/frappe/frappe-bench/apps/miapp/miapp)
    app_path = Path(frappe.get_app_path(app_name))

    po_path = app_path / "locale" / f"{lang}.po"
    if not po_path.exists():
        frappe.throw(f"No se encontró el archivo de idioma: {po_path}")

    untranslated = []
    last_msgid = None
    msgid_pattern = re.compile(r'^msgid\s+"(.*)"$')
    msgstr_empty_pattern = re.compile(r'^msgstr\s*""$')

    with po_path.open(encoding="utf-8") as f:
        for line in f:
            line = line.strip()

            # Captura la línea msgid "..."
            m_id = msgid_pattern.match(line)
            if m_id:
                last_msgid = m_id.group(1)
                continue

            # Si la siguiente línea es msgstr "" => no traducido
            if msgstr_empty_pattern.match(line) and last_msgid:
                untranslated.append(last_msgid)
                last_msgid = None

    return untranslated
@frappe.whitelist()
def get_translated_literals(app_name: str, lang: str) -> list[str]:
    """
    Devuelve una lista con los literales (msgid) que SI tienen traducción
    en el archivo .po de una app Frappe.

    Args:
        app_name (str): Nombre de la app (por ejemplo 'miapp')
        lang (str): Código del idioma (por ejemplo 'es')

    Returns:
        list[str]: Lista de literales traducidos
    """
    # Obtiene la ruta completa de la app (por ejemplo: /home/frappe/frappe-bench/apps/miapp/miapp)
    app_path = Path(frappe.get_app_path(app_name))

    po_path = app_path / "locale" / f"{lang}.po"
    if not po_path.exists():
        frappe.throw(f"No se encontró el archivo de idioma: {po_path}")

    translated = []
    last_msgid = None
    msgid_pattern = re.compile(r'^msgid\s+"(.*)"$')
    msgstr_empty_pattern = re.compile(r'^msgstr\s*""$')

    with po_path.open(encoding="utf-8") as f:
        for line in f:
            line = line.strip()

            # Captura la línea msgid "..."
            m_id = msgid_pattern.match(line)
            if m_id:
                last_msgid = m_id.group(1)
                continue

            # Si la siguiente línea no es msgstr "" => traducido
            if not (msgstr_empty_pattern.match(line) and last_msgid):
                translated.append(last_msgid)
                last_msgid = None

    return translated

@frappe.whitelist()
def haversine(lon1, lat1, lon2, lat2):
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
    file_doc.insert(ignore_permissions=True)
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


def parse_eml(file_path):
    """Parse .eml file and return structured email data."""
    with open(file_path, 'rb') as f:
        msg = BytesParser(policy=policy.default).parse(f)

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


def parse_msg(file_path):
    """Parse Microsoft Outlook .msg file and return structured email data."""
    import extract_msg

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
def import_email_file(doctype, docname, email_file):
    """Unified email import supporting .eml and .msg formats.
    Parses headers, body, and attachments with deduplication."""
    filename = email_file.split("/files/")[1]
    file_path = get_file_path(filename)
    ext = os.path.splitext(filename)[1].lower()

    if ext == '.eml':
        parsed = parse_eml(file_path)
    elif ext == '.msg':
        parsed = parse_msg(file_path)
    else:
        frappe.throw(_("Unsupported format. Please upload .eml or .msg files."))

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
def import_eml(doctype, docname, eml_file):
    """Backward-compatible wrapper. Use import_email_file instead."""
    return import_email_file(doctype, docname, eml_file)


@frappe.whitelist()
def create_communication(args):
    """Create a Communication document from parsed email data."""
    args = frappe.parse_json(args)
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
    communication.insert(ignore_permissions=True)

    return communication.as_dict()

@frappe.whitelist()
def clear_document_cache(doctype):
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

  response = requests.get(base_url, headers=headers, params=params)

  if response.status_code == 200:
    data = response.json()

    if data:
      return data
  else:
    frappe.log_error(f"Failed to fetch geolocation for address: {address}", "Nominatim API Error")
    return None


def backup_and_upload_to_nc_ftp(forced_exec=False):
    """
    Perform a backup of a Frappe site and upload it to a NextCloud server via WebDAV.
    For streaming large files, install: 
        bench pip install requests_toolbelt
    """
    nextcloud_url = frappe.db.get_single_value("pibiFrappe Settings", "webdav")
    ftp_host = frappe.db.get_single_value("pibiFrappe Settings", "ftp_host")
    if (not nextcloud_url or nextcloud_url == "") and (not ftp_host or ftp_host == ""):
        return "Backup not configured in Nextcloud"
    
    include_files = frappe.db.get_single_value("pibiFrappe Settings", "include_files")
    ignore_files = (include_files == 0)
    
    backup = scheduled_backup(
        ignore_files=ignore_files,  
        backup_path_db=None,  
        backup_path_files=None,
        backup_path_private_files=None,
        force=forced_exec
    )

    if backup:
        backup_files = [ backup.backup_path_db ]
        if backup.backup_path_files:
            backup_files.append(backup.backup_path_files)
        if backup.backup_path_private_files:
            backup_files.append(backup.backup_path_private_files)
        if backup.backup_path_conf:
            backup_files.append(backup.backup_path_conf)
    else: 
        raise Exception("No backup files were found.")
    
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
                )

            with open(file_path, "rb") as f:
                r = requests.put(
                    remote_url,
                    data=f,
                    auth=auth,
                )

            if r.status_code not in (200, 201, 204):
                raise Exception(f"Error uploading {file_name}: {r.status_code} {r.text}")
            else:
                if remove_versions == 1 and r_move.status_code in (200, 201, 204):
                    r_delete = requests.delete(temp_url, auth=auth)
    
    # Upload each file to host via FTP
    if ftp_host:
        ftp_user  = frappe.db.get_single_value("pibiFrappe Settings", "ftp_user")
        ftp_pass = get_decrypted_password("pibiFrappe Settings", "pibiFrappe Settings","ftp_password")
        ftp_path  = frappe.db.get_single_value("pibiFrappe Settings", "ftp_path")

        # Conectarse 
        ftp = FTP(ftp_host)
        ftp.login(user=ftp_user, passwd=ftp_pass)
        ftp.cwd(ftp_path)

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
                print(f"Permission denied or error in {file_path}: {e}")
            except Exception as e:
                print(f"Error processing {file_path}: {e}")

        # Cerrar la conexión al terminar
        ftp.quit()

@frappe.whitelist()
def enqueue_backup_nc_ftp(forced_exec=False):
    frappe.enqueue(
        "pibifrappe.pibifrappe.utils.backup_and_upload_to_nc_ftp",
        queue="long",
        timeout=3600000,
        job_name=f"Backup NextCloud FTP",
        forced_exec=forced_exec
    )
    return "Backup queued successfully."

@frappe.whitelist()
def send_complex_notification(code: str, recipient_email: str, subject: str, message: str, doc={}, user_group="", additional_data={}):
    for field, value in doc.as_dict().items():
        additional_data[field] = value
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
        
    docref = doc.doctype.lower().replace(" ", "-")
    notification = frappe.get_doc({
        "doctype": "pibiFrappe Complex Notification",
        "code": code,
        "subject": subject,
        "recipient_email": recipient_email,
        "other_recipients": usuarios_str,
        "default_message": message,
        "link_document": f"/app/{docref}/{doc.name}",
        "source_document": json_doc
    })
    
    notification.insert(ignore_permissions=True)

    return True

@frappe.whitelist()
def get_json_doc(doc={}, additional_data={}):
    for field, value in doc.as_dict().items():
        additional_data[field] = value
    safe_data = frappe.parse_json(frappe.as_json(additional_data))
    json_doc = frappe.render_template("{{ data | tojson }}", {"data": safe_data})
    return json_doc
