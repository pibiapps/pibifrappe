import frappe
from frappe.utils import get_datetime


def pfp_json_loads(strjson):
    return frappe.utils.json.loads(strjson)


def pfp_isodatetime(value):
    """Format a datetime (or a date/datetime string, with or without microseconds) as YYYY-MM-DDTHH:MM:SS.000Z."""
    if not value:
        return ""
    return get_datetime(value).strftime("%Y-%m-%dT%H:%M:%S.000Z")
