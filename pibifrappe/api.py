# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe

@frappe.whitelist()
def get_doctypes_with_coordinates(doctype, txt, searchfield, start, page_len, filters):
    doctypes = frappe.db.sql("""
        SELECT name
        FROM `tabDocType`
        WHERE issingle = 0
          AND istable = 0
          AND is_virtual = 0
          AND name IN (
            SELECT parent
            FROM (
                SELECT parent, fieldname
                FROM `tabDocField`
                WHERE fieldname IN ('longitude', 'latitude')
                UNION ALL
                SELECT dt AS parent, fieldname
                FROM `tabCustom Field`
                WHERE fieldname IN ('longitude', 'latitude')
            ) AS all_fields
            GROUP BY parent
            HAVING COUNT(DISTINCT fieldname) = 2
          )
          AND name LIKE %(txt)s
        ORDER BY name
        LIMIT %(start)s, %(page_len)s
    """, {
        "txt": f"%{txt}%",
        "start": start,
        "page_len": page_len,
    })
    return doctypes
          