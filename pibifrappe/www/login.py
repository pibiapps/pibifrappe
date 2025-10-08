# Copyright (c) 2015, Frappe Technologies Pvt. Ltd. and Contributors
# License: MIT. See LICENSE


import frappe
from frappe.www.login import get_context as frappe_login_context

def get_context(context):
    # Get the standard Frappe context
    frappe_login_context(context)

    # Modify or expand context
    context.imagelogin = frappe.db.get_single_value('pibiFrappe Settings', 'image_login')
            
    return context