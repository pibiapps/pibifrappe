import frappe


def execute():
	"""pibifrappe no longer ships a full File field_order (pfp_description uses insert_after).

	Two apps shipping File-main-field_order overwrite each other on every migrate (pibidrive
	lists its dr_* fields, pibifrappe lists pfp_description). Drop pibifrappe's copy; a copy
	owned by another app (or by the site) is left alone.
	"""
	name = "File-main-field_order"
	if frappe.db.get_value("Property Setter", name, "module") == "pibiFrappe":
		frappe.delete_doc("Property Setter", name, ignore_permissions=True, force=True)
		frappe.clear_cache(doctype="File")
