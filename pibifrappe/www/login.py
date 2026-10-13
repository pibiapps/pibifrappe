# Copyright (c) 2015, Frappe Technologies Pvt. Ltd. and Contributors
# License: MIT. See LICENSE


import datetime

import frappe
from frappe import render_template
from frappe.www.login import get_context as frappe_login_context


def hex_to_rgb(hex_color):
    """Convert hex color (#RRGGBB) to (r, g, b) tuple."""
    hex_color = (hex_color or "").lstrip("#")
    if len(hex_color) != 6:
        return (0, 0, 0)
    return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))


def build_disclaimer_html(context):
    """Build disclaimer HTML from structured fields."""
    settings = frappe.get_doc("pibiFrappe Settings")

    # If custom HTML is enabled and provided, use it (with Jinja rendering)
    if settings.login_custom_disclaimer and settings.html_disclaimer:
        return render_template(settings.html_disclaimer, context)

    # Build from structured fields
    title_color = settings.login_title_color or "#4682B4"
    tagline = settings.login_tagline or ""
    entity = settings.login_copyright_entity or ""
    terms_url = settings.login_terms_url or ""
    privacy_url = settings.login_privacy_url or ""
    year = datetime.datetime.now().year

    parts = []

    if tagline:
        parts.append(
            f'<h4 style="color: {title_color};">{frappe._(tagline)}</h4>'
        )

    links = []
    if terms_url:
        links.append(
            f'<a rel="noreferrer" class="cursor-pointer font-normal underline" '
            f'target="_blank" href="{terms_url}">{frappe._("Terms of use")}</a>'
        )
    if privacy_url:
        links.append(
            f'<a rel="noreferrer" class="cursor-pointer font-normal underline" '
            f'target="_blank" href="{privacy_url}">{frappe._("Privacy Policy")}</a>'
        )

    if links:
        parts.append(
            '<div class="disclaimer">' + ' <span>|</span> '.join(links) + '</div>'
        )

    if entity:
        parts.append(f"<br><p>&copy; {entity} {year}</p>")

    return "\n".join(parts)


def get_context(context):
    # Get the standard Frappe context
    frappe_login_context(context)

    context.pfp_custom_login = frappe.db.get_single_value('pibiFrappe Settings', 'login_custom_page')
    if not context.pfp_custom_login:
        return context

    # Modify or expand context
    context.imagelogin = frappe.db.get_single_value('pibiFrappe Settings', 'image_login')
    context.blurimage = frappe.db.get_single_value('pibiFrappe Settings', 'blur_image')
    context.imagedarkening = frappe.db.get_single_value('pibiFrappe Settings', 'image_darkening')
    context.fontfamily = frappe.db.get_single_value('pibiFrappe Settings', 'font_family')

    # Convert hex colors to RGB components for CSS rgb() usage
    bg_hex = frappe.db.get_single_value('pibiFrappe Settings', 'login_bg_color') or "#CCDEEC"
    title_hex = frappe.db.get_single_value('pibiFrappe Settings', 'login_title_color') or "#4682B4"
    access_hex = frappe.db.get_single_value('pibiFrappe Settings', 'login_access_color') or "#182F2D"

    bg_r, bg_g, bg_b = hex_to_rgb(bg_hex)
    tc_r, tc_g, tc_b = hex_to_rgb(title_hex)
    adc_r, adc_g, adc_b = hex_to_rgb(access_hex)

    context.bcred = bg_r
    context.bcgreen = bg_g
    context.bcblue = bg_b
    context.tcred = tc_r
    context.tcgreen = tc_g
    context.tcblue = tc_b
    context.adcred = adc_r
    context.adcgreen = adc_g
    context.adcblue = adc_b

    # Build disclaimer from structured fields or custom HTML
    context.htmldisclaimer = build_disclaimer_html(context)

    return context
