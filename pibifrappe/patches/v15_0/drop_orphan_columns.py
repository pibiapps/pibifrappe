"""Columns left behind by removed apps and fields (decision of Paco, 16/10/2026): pibical
(Event, User), pibicard (Contact cr_*), the old Nextcloud part of pibidav (Customer,
Supplier, File, Project, Purchase Invoice, User), pibiaihub (File ah_api_*) and pibitools'
old Address position (copied to pfp_position on 16/10). Deleting a Custom Field does not
drop its column, so they stayed with data nobody shows or uses.

Their non-secret data was archived to CSV before (backups-depuracion/columnas_sin_uso_20261016).
A column is dropped only if no field of the doctype defines it when the patch runs. The old
DAV and Nextcloud passwords of User are also removed from __Auth."""

import frappe

COLUMNS = {
	"Event": ("sync_with_caldav", "caldav_id_calendar", "caldav_id_url", "event_uid", "event_stamp", "location"),
	"User": (
		"caldav_url", "caldav_username", "caldav_token",
		"nextcloud_enable", "nextcloud_url", "nextcloud_username", "nextcloud_token",
	),
	"Contact": ("cr_notes", "cr_web_site", "cr_logo", "cr_qr_code", "cr_vcard_text", "pb_test"),
	"Customer": ("nextcloud", "nc_folder_link"),
	"Supplier": ("nextcloud", "nc_folder_link", "custom_pd_nc_folder_link"),
	"File": (
		"module", "uploaded_to_nextcloud", "folder_path", "share_link", "fileid",
		"ah_api_file_id", "ah_api_tool", "fac_pending_chat_attachment",
	),
	"Address": ("pb_position",),
	"Project": ("custom_nc_parent_folder",),
	"Purchase Invoice": ("nextcloud", "nc_folder_link", "custom_pd_nc_folder_link", "parent_folder", "custom_parent_folder"),
}
OLD_PASSWORDS = ("caldav_token", "nextcloud_token")


def execute():
	for doctype, columns in COLUMNS.items():
		fields = {df.fieldname for df in frappe.get_meta(doctype).fields}
		existing = set(frappe.db.get_table_columns(doctype))
		drop = [c for c in columns if c in existing and c not in fields]
		if drop:
			frappe.db.sql_ddl(
				f"alter table `tab{doctype}` " + ", ".join(f"drop column `{c}`" for c in drop)
			)
			frappe.clear_cache(doctype=doctype)

	frappe.db.delete("__Auth", {"doctype": "User", "fieldname": ["in", OLD_PASSWORDS]})
