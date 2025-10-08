# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe
import os
from frappe.modules.import_file import import_file_by_path

from frappe.model.document import Document


class pibiFrappeSettings(Document):
	pass
	
@frappe.whitelist()
def is_included(docfield, doctype):
	doc = frappe.get_doc('pibiFrappe Settings')
	if doc and doc.get(docfield):
		for d in doc.get(docfield):
			if d.document == doctype:
				return 1
	return 0

@frappe.whitelist()
def load_fixtures2(doctype: str):
	app_name = "pibifrappe"
	relative_filename = doctype.lower().replace(" ", "_") + ".json"
	fixtures_dir = os.path.join(frappe.get_app_path(app_name), "fixtures2")
	file_path = os.path.join(fixtures_dir, relative_filename)
	
	if not os.path.exists(file_path):
		frappe.throw(f"No file exists: {file_path}")
		
	import_file_by_path(file_path, force=True)
	frappe.show_alert(f"Fixture load: {file_path}")