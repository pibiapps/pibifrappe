"""The Address map belongs to pibifrappe (decision of Paco, 16/10/2026). pibitools used to
create latitude/longitude as Address-custom_pb_latitude/longitude (precision 3), so the
definitions in pibifrappe's custom/address.json were silently skipped, and it added its own
map button and position field (pb_fetch_map, pb_position).

The two coordinate records are renamed to pibifrappe's names, keeping their columns and
data; sync_customizations then applies precision 6. pb_position is copied into pfp_position
where that one is empty, and pibitools' button and position fields are removed."""

import frappe

RENAMES = {
    "Address-custom_pb_latitude": "Address-custom_latitude",
    "Address-custom_pb_longitude": "Address-custom_longitude",
}
REMOVED = ("Address-custom_pb_fetch_map", "Address-custom_pb_position")


def execute():
    for old, new in RENAMES.items():
        if frappe.db.exists("Custom Field", old) and not frappe.db.exists("Custom Field", new):
            frappe.db.sql(
                "update `tabCustom Field` set name=%s, module='pibiFrappe', `precision`='6' where name=%s",
                (new, old),
            )

    columns = frappe.db.get_table_columns("Address")
    if "pb_position" in columns and "pfp_position" in columns:
        frappe.db.sql(
            "update `tabAddress` set pfp_position = pb_position "
            "where ifnull(pfp_position, '') = '' and ifnull(pb_position, '') != ''"
        )

    for name in REMOVED:
        if frappe.db.exists("Custom Field", name):
            frappe.delete_doc("Custom Field", name, ignore_permissions=True, force=True)

    frappe.clear_cache(doctype="Address")
