# Copyright (c) 2015, Frappe Technologies Pvt. Ltd. and Contributors
# License: MIT. See LICENSE


import frappe
from frappe.www.login import get_context as frappe_login_context

def get_context(context):
    # Obtener el contexto estándar de Frappe
    frappe_login_context(context)

    # Modificar o ampliar contexto
    context.imagelogin = "/assets/pibifrappe/images/login.png"
    return context