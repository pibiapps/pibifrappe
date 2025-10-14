# Copyright (c) 2015, Frappe Technologies Pvt. Ltd. and Contributors
# License: MIT. See LICENSE


import frappe
from frappe import render_template
from frappe.www.login import get_context as frappe_login_context

def get_context(context):
    # Get the standard Frappe context
    frappe_login_context(context)

    # Modify or expand context
    context.imagelogin = frappe.db.get_single_value('pibiFrappe Settings', 'image_login')
    context.blurimage = frappe.db.get_single_value('pibiFrappe Settings', 'blur_image')
    context.imagedarkening = frappe.db.get_single_value('pibiFrappe Settings', 'image_darkening')
    context.fontfamily = frappe.db.get_single_value('pibiFrappe Settings', 'font_family')
    context.bcred = frappe.db.get_single_value('pibiFrappe Settings', 'bc_red')
    context.bcgreen = frappe.db.get_single_value('pibiFrappe Settings', 'bc_green')
    context.bcblue = frappe.db.get_single_value('pibiFrappe Settings', 'bc_blue')
    context.tcred = frappe.db.get_single_value('pibiFrappe Settings', 'tc_red')
    context.tcgreen = frappe.db.get_single_value('pibiFrappe Settings', 'tc_green')
    context.tcblue = frappe.db.get_single_value('pibiFrappe Settings', 'tc_blue')
    context.adcred = frappe.db.get_single_value('pibiFrappe Settings', 'adc_red')
    context.adcgreen = frappe.db.get_single_value('pibiFrappe Settings', 'adc_green')
    context.adcblue = frappe.db.get_single_value('pibiFrappe Settings', 'adc_blue')
    html_template = frappe.db.get_single_value('pibiFrappe Settings', 'html_disclaimer')
    context.htmldisclaimer = render_template(html_template, context)
            
    return context