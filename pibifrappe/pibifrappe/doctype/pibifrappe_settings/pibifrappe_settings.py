# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe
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