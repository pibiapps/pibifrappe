import frappe
from datetime import datetime

def pfp_json_loads(strjson):
    return frappe.utils.json.loads(strjson)

def pfp_isodatetime(strdatetime):
    dt = datetime.strptime(strdatetime, "%Y-%m-%d %H:%M:%S.%f")
    resp = dt.strftime("%Y-%m-%dT%H:%M:%S.000Z")
    return resp