# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe
import math
import requests

from frappe.utils.file_manager import get_file_path, save_file
from frappe import get_doc, _, msgprint, throw, enqueue
from email import policy
from email.parser import BytesParser
from email.utils import parsedate_to_datetime
import html2markdown
import os
import re
from pathlib import Path

from requests.auth import HTTPBasicAuth
from frappe.utils.backups import scheduled_backup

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

def save_attachment(attachment, doctype, docname):
    file_doc = frappe.get_doc({
        'doctype': 'File',
        'file_name': attachment['filename'],
        'attached_to_doctype': doctype,
        'attached_to_name': docname,
        'is_private': 1,
        'content': attachment['content'],
        'content_type': attachment['content_type']
    })
    file_doc.insert(ignore_permissions=True)

def convert_date(date_str):
    # Convert the date string into a datetime object
    dt = parsedate_to_datetime(date_str)

    # Format the datetime object into the desired format
    return dt.strftime('%Y-%m-%d')

@frappe.whitelist()
def import_eml(doctype, docname, eml_file):
    # Extract filename from the eml_file url
    filename = eml_file.split("/files/")[1]
    # Get absolute file path
    file_path = get_file_path(filename)

    with open(file_path, 'rb') as f:
        msg = BytesParser(policy=policy.default).parse(f)

    # Extract headers
    subject = msg.get('Subject', '')
    from_ = msg.get('From', '')
    to_ = msg.get('To', '')
    cc = msg.get('CC', '')
    bcc = msg.get('BCC', '')
    date_ = msg.get('Date', '')

    # Body and attachments
    attachments = []
    # Use get_body method to get the most appropriate part of the message
    body_part = msg.get_body(preferencelist=('html', 'plain'))

    if body_part.get_content_type() == 'text/plain':
        # Convert plain text to HTML
        body = '<p>{}</p>'.format(escape(body_part.get_content()))
    else:
        body = body_part.get_content()

    for part in msg.iter_parts():
        if part.get_filename():
            # This part is an attachment
            attachment = {
                'filename': part.get_filename(),
                'content': part.get_payload(decode=True),
                'content_type': part.get_content_type()
            }
            attachments.append(attachment)
            # Save the attachment as a File document
            save_attachment(attachment, doctype, docname)

    content = html2markdown.convert(body)
    return {
        'subject': subject,
        'from': from_,
        'to': to_,
        'cc': cc,
        'bcc': bcc,
        'date': date_,
        'attachments': attachments,
        'body': body,  # Now always HTML
        'content': content
    }

@frappe.whitelist()
def create_communication(args):
    args = frappe.parse_json(args)
    # Create a new Communication document instance
    # You may need to adjust the format depending on how the date is formatted in your data.
    date = convert_date(args.get('date'))
    
    communication = get_doc({
        'doctype': 'Communication',
        'subject': args.get('subject'),
        'sender': args.get('from'),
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
    })

    # Save the communication document
    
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


def backup_and_upload_to_nextcloud():
    """
    Perform a backup of a Frappe site and upload it to a NextCloud server via WebDAV.
    For streaming large files, install: 
        bench pip install requests_toolbelt
    """
    nextcloud_url = frappe.db.get_single_value("pibiFrappe Settings", "webdav")
    username  = frappe.db.get_single_value("pibiFrappe Settings", "nc_user")
    password = frappe.db.get_single_value("pibiFrappe Settings", "nc_password")
    include_files = frappe.db.get_single_value("pibiFrappe Settings", "include_files")

    #site_name = frappe.local.site
    #site_path = frappe.get_site_path()
    # Ruta del sitio
    # site_path = os.path.join("sites", site_name)
    #backup_path = os.path.join(site_path, "private", "backups")

    # Ejecutar el comando de backup
    #print(f"Ejecutando backup de {site_name} ...")
    #cmd = ["bench", "--site", site_name, "backup", "--with-files"]
    #result = subprocess.run(cmd, capture_output=True, text=True)

    #if result.returncode != 0:
    #    raise Exception(f"Error en backup:\n{result.stderr}")

    #print("Backup completado.")

    # Obtener los archivos generados más recientes
    #backup_files = sorted(
    #    glob.glob(os.path.join(backup_path, "*")),
    #    key=os.path.getmtime,
    #    reverse=True
    #)[:4]  # los últimos 3 suelen ser: db, files, private-files
    
    backup = scheduled_backup(
        ignore_files= not (include_files == 1),  
        backup_path_db=None,  
        backup_path_files=None,
        backup_path_private_files=None,
    )
    if backup:
        backup_files = [ backup.backup_path_db ]
        if backup.backup_path_files:
            backup_files.append(backup.backup_path_files)
        if backup.backup_path_private_files:
            backup_files.append(backup.backup_path_private_files)

    else: 
        raise Exception("No backup files were found.")

    # Upload each file to NextCloud via WebDAV
    webdav_base = f"{nextcloud_url}/"

    for file_path in backup_files:
        file_name = os.path.basename(file_path)
        remote_url = webdav_base + file_name

        with open(file_path, "rb") as f:
            print(f"Subiendo {file_name} a {remote_url} ...")
            r = requests.put(
                remote_url,
                data=f,
                auth=HTTPBasicAuth(username, password)
            )

        if r.status_code not in (200, 201, 204):
            raise Exception(f"Error uploading {file_name}: {r.status_code} {r.text}")

@frappe.whitelist()
def enqueue_backup_nextcloud():
    """Encola la tarea en background."""
    frappe.enqueue(
        "pibifrappe.pibifrappe.utils.backup_and_upload_to_nextcloud",
        queue="long",
        job_name=f"Backup NextCloud"
    )
    return "Backup queued successfully."