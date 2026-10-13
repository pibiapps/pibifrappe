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


MAP_CONFIG_CACHE_KEY = "pibifrappe:map_config"
MAP_FIELDS = ["document", "latitude", "longitude", "zoom", "marker_changed", "marker_field", "title_field", "style_sheet"]
MAP_MARKER_FIELDS = ["value", "condition", "color", "class_icon"]
MAP_INFO_FIELDS = ["field", "label", "additional_style", "table_field", "rows"]
MAP_FILTER_OPERATORS = ["=", "!=", ">", "<", ">=", "<=", "in", "not in", "like", "not like"]


@frappe.whitelist()
def get_map_config(doctype):
    """Return the pibiFrappe Map config (markers and info rows) for a DocType.

    pibiFrappe Map is System Manager-only configuration: it is read here without
    permission checks and handed only to users who can read the mapped DocType.
    Returns None otherwise or when there is no config.
    """
    if frappe.session.user == "Guest" or not doctype or not isinstance(doctype, str):
        return None
    if not frappe.db.exists("DocType", doctype) or not frappe.has_permission(doctype, "read"):
        return None

    config = frappe.cache().hget(MAP_CONFIG_CACHE_KEY, doctype)
    if config is None:
        config = {}
        if frappe.db.exists("pibiFrappe Map", doctype):
            doc = frappe.get_doc("pibiFrappe Map", doctype)
            config = {field: doc.get(field) for field in MAP_FIELDS}
            config["markers"] = [{field: row.get(field) for field in MAP_MARKER_FIELDS} for row in doc.markers]
            config["info"] = [
                {
                    **{field: row.get(field) for field in MAP_INFO_FIELDS},
                    "table_filters": _parse_table_filters(row.table_filters),
                }
                for row in doc.info
            ]
        frappe.cache().hset(MAP_CONFIG_CACHE_KEY, doctype, config)
    return config or None


def _parse_table_filters(value):
    """Parse pibiFrappe Map Info.table_filters into [[field, operator, value], ...].

    Accepts JSON in Frappe filter style: a list of [field, operator, value] or
    [doctype, field, operator, value], or a dict {field: value} / {field: [operator, value]}.
    Empty or invalid text returns [] (no filtering).
    """
    if not value or not str(value).strip():
        return []
    try:
        parsed = frappe.parse_json(value)
    except Exception:
        return []
    if isinstance(parsed, dict):
        parsed = [
            [k, *v] if isinstance(v, (list, tuple)) and len(v) == 2 else [k, "=", v] for k, v in parsed.items()
        ]
    if not isinstance(parsed, list):
        return []
    if len(parsed) in (3, 4) and not any(isinstance(f, (list, tuple)) for f in parsed):
        parsed = [parsed]

    filters = []
    for f in parsed:
        if not isinstance(f, (list, tuple)) or len(f) not in (3, 4):
            continue
        field, operator, val = f[-3:]
        operator = str(operator).strip().lower()
        if operator not in MAP_FILTER_OPERATORS:
            continue
        if operator in ("in", "not in") and isinstance(val, str):
            val = [v.strip() for v in val.split(",") if v.strip()]
        filters.append([field, operator, val])
    return filters


def clear_map_config_cache(doctype=None):
    if doctype:
        frappe.cache().hdel(MAP_CONFIG_CACHE_KEY, doctype)
    else:
        frappe.cache().delete_value(MAP_CONFIG_CACHE_KEY)
