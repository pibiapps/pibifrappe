# Copyright (c) 2026, pibiCo and contributors
# For license information, please see license.txt
"""Sidebar layout of the standard workspaces of frappe, erpnext and hrms.

The ERP workspaces hang from the pibiGestor workspace (of this app). The core JSON files are
not edited: the parent is set in the database after every migrate, so a core update that
reimports a workspace does not undo it."""

import frappe

PARENT = "pibiGestor"

# standard workspaces of frappe, erpnext and hrms grouped under pibiGestor
CHILDREN = (
	"Accounting",
	"Assets",
	"Build",
	"Buying",
	"CRM",
	"ERPNext Integrations",
	"ERPNext Settings",
	"HR",
	"Integrations",
	"Manufacturing",
	"Payroll",
	"Projects",
	"Quality",
	"Selling",
	"Stock",
	"Support",
	"Tools",
	"Users",
	"Website",
)


def apply():
	"""after_migrate: group the core workspaces under pibiGestor (only the ones installed)."""
	if not frappe.db.exists("Workspace", PARENT):
		return
	for name in CHILDREN:
		if frappe.db.get_value("Workspace", name, "parent_page") not in (None, PARENT):
			frappe.db.set_value("Workspace", name, "parent_page", PARENT, update_modified=False)
