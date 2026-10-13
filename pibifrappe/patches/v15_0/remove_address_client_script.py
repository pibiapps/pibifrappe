import frappe


def execute():
	"""The Address form script moved to public/js/address.js (doctype_js); drop the old Client Script."""
	name = "pibiFrappe Address Form"
	if frappe.db.get_value("Client Script", name, "module") == "pibiFrappe":
		frappe.delete_doc("Client Script", name, ignore_permissions=True, force=True)
