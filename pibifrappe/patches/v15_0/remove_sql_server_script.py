import frappe


def execute():
	"""pfp-sql-exe moved to pibifrappe.pibifrappe.sql_api.execute; drop the old Server Script."""
	name = "pFP SQL EXE"
	if frappe.db.get_value("Server Script", name, "module") == "pibiFrappe":
		frappe.delete_doc("Server Script", name, ignore_permissions=True, force=True)
