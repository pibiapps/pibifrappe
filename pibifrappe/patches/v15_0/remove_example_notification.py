""""pibiFrappe Complex Notification Example" was a disabled example shipped as a fixture with
no module. The fixture is gone; delete the record where it is still disabled."""

import frappe

NAME = "pibiFrappe Complex Notification Example"


def execute():
	if frappe.db.exists("Notification", NAME) and not frappe.db.get_value("Notification", NAME, "enabled"):
		frappe.delete_doc("Notification", NAME, ignore_permissions=True, force=True)
