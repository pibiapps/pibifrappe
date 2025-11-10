# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe

def boot_session(bootinfo):
    pfp_settings = frappe.get_doc("pibiFrappe Settings")
    if pfp_settings:
        bootinfo["pfp_settings"] = pfp_settings