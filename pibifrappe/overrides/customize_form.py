# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe
import frappe.custom.doctype.customize_form.customize_form as cf

def apply_override():
    # Lee config del sitio
    if frappe.conf.get("allow_customize_form_select_options") != 1 or frappe.conf.get("developer_mode") != 1:
        return

    cf.ALLOWED_OPTIONS_CHANGE = (
        "Read Only",
        "HTML",
        "Data",
        "Select"
    )

apply_override()
