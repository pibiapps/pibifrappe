# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class pibiFrappeSettings(Document):
	pass

@frappe.whitelist()
def is_included(docfield, document):
	doc = frappe.get_doc('pibiFrappe Settings')
	if doc and doc[docfield]:
		for d in doc[docfield]:
			if d.document == document:
				return True
	return False