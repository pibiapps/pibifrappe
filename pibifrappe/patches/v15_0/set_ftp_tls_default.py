import frappe


def execute():
	"""ftp_tls (new, default on) keeps the FTPS behaviour on sites that already have pibiFrappe
	Settings saved: a Single field with no stored value reads as 0."""
	stored = frappe.db.get_value(
		"Singles", {"doctype": "pibiFrappe Settings", "field": "ftp_tls"}, "value", order_by=None
	)
	if stored is None:
		frappe.db.set_single_value("pibiFrappe Settings", "ftp_tls", 1)
