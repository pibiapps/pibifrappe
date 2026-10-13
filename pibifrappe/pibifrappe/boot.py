# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe

# Interface switches, colours and footer read by the desk JS; backup endpoints and logins stay on the server
BOOT_FIELDS = (
	"look_and_feel",
	"ssd_list_view",
	"ssd_list_view_button",
	"ssd_sidebar_menu",
	"ssd_decimal_input",
	"ncf_attach_desc",
	"ncf_multiconnection",
	"csv_report_view",
	"csv_view_link",
	"csv_create_link",
	"csv_view_list_record",
	"csv_view_link_mob",
	"csv_create_link_mob",
	"csv_view_list_record_mob",
	"csv_view_attach",
	"csv_view_attach_mob",
	"csv_main_menu_form",
	"csv_main_menu_list",
	"color_base",
	"color_base_light",
	"color_text",
	"color_menu",
	"color_text_menu",
	"color_icon",
	"color_corporate",
	"color_corporate_light",
	"color_scroll",
	"color_bg_scroll",
	"footer_copyright_entity",
	"footer_powered_by_icon",
	"footer_custom",
	"html_footer_view",
)


def boot_session(bootinfo):
	settings = frappe.get_cached_doc("pibiFrappe Settings")
	bootinfo["pfp_settings"] = {field: settings.get(field) for field in BOOT_FIELDS}
	if settings.ncf_multiconnection:
		# Sent once at login: forms used to query pibiFrappe Multiconnect on every load,
		# which fails for users who cannot read that doctype
		# Rows whose source or target the user cannot read are left out, so the form never
		# shows a link to them nor calls frappe.db.count on them (a permission popup)
		rows = frappe.get_all(
			"pibiFrappe Multiconnect",
			fields=["name", "title", "source_doctype", "target_doctype", "target_field", "equal", "counter", "new_record"],
			ignore_permissions=True,
		)
		readable = {}

		def can_read(doctype):
			if doctype not in readable:
				readable[doctype] = bool(
					doctype and frappe.db.exists("DocType", doctype) and frappe.has_permission(doctype, "read")
				)
			return readable[doctype]

		bootinfo["pfp_multiconnect"] = [
			row for row in rows if can_read(row.source_doctype) and can_read(row.target_doctype)
		]
