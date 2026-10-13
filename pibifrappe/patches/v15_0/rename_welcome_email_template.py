# Copyright (c) 2026, pibiCo and contributors
# For license information, please see license.txt

"""The welcome e-mail template moved from pibisys ("PS Welcome email") to pibifrappe."""

import frappe

OLD = "PS Welcome email"
NEW = "pibiFrappe Welcome email"


def execute():
	if frappe.db.exists("Email Template", OLD) and not frappe.db.exists("Email Template", NEW):
		frappe.rename_doc("Email Template", OLD, NEW, force=True)
