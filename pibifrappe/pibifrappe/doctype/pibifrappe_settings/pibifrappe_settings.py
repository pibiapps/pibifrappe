# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document

# Settings tables (with a "document" column) the desk asks about through is_included.
# Any other field is refused: the call would tell whether that setting is filled in.
IS_INCLUDED_DOCFIELDS = frozenset({"ncf_import_eml"})


class pibiFrappeSettings(Document):
	pass

@frappe.whitelist()
def is_included(docfield, doctype):
	if docfield not in IS_INCLUDED_DOCFIELDS:
		frappe.throw(_("Not allowed"), frappe.PermissionError)
	rows = frappe.get_cached_doc("pibiFrappe Settings").get(docfield) or []
	return 1 if any(d.document == doctype for d in rows) else 0
