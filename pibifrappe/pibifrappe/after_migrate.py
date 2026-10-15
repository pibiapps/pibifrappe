# Copyright (c) 2026, pibiCo and contributors
# For license information, please see license.txt

from pibifrappe.pibifrappe import core_docs, workspace_layout


def after_migrate():
	core_docs.apply()
	workspace_layout.apply()
