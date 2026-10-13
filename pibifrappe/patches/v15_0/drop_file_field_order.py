import json

import frappe

# Every File field_order pibifrappe ever shipped in custom/file.json (git history: 0e4b181,
# 7a594bb without module, dad3659 with module pibiFrappe; dropped in 6ddcec8).
SHIPPED_FIELD_ORDERS = (
	[
		"file_name",
		"is_private",
		"column_break_7jmm",
		"file_type",
		"pfp_description",
		"preview",
		"preview_html",
		"section_break_5",
		"is_home_folder",
		"is_attachments_folder",
		"file_size",
		"column_break_5",
		"file_url",
		"thumbnail_url",
		"folder",
		"is_folder",
		"section_break_8",
		"attached_to_doctype",
		"column_break_10",
		"attached_to_name",
		"attached_to_field",
		"old_parent",
		"content_hash",
		"uploaded_to_dropbox",
		"uploaded_to_google_drive",
	],
)


def is_shipped_field_order(value):
	try:
		parsed = json.loads(value or "")
	except (TypeError, ValueError):
		return False
	return isinstance(parsed, list) and parsed in SHIPPED_FIELD_ORDERS


def execute():
	"""pibifrappe no longer ships a full File field_order (pfp_description uses insert_after).

	Two apps shipping File-main-field_order overwrite each other on every migrate (pibidrive
	lists its dr_* fields, pibifrappe lists pfp_description). Drop pibifrappe's copy: module
	pibiFrappe, or no module (older releases shipped it module-less) with exactly a list
	pibifrappe shipped. A copy owned by another app, or a module-less one with any other value
	(another app's or the site's), is left alone.
	"""
	name = "File-main-field_order"
	row = frappe.db.get_value("Property Setter", name, ["module", "value"], as_dict=True)
	if not row:
		return
	ours = row.module == "pibiFrappe" or (not row.module and is_shipped_field_order(row.value))
	if ours:
		frappe.delete_doc("Property Setter", name, ignore_permissions=True, force=True)
		frappe.clear_cache(doctype="File")
