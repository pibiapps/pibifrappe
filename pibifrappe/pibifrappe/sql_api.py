# Copyright (c) 2026, pibiCo and contributors
# For license information, please see license.txt

"""Read-only SQL API over the pibiFrappe Query catalog (was the Server Script «pFP SQL EXE»).

/api/method/pfp-sql-exe?code=<query code>&params={"module": "Contacts"}
(alias of pibifrappe.pibifrappe.sql_api.execute, see override_whitelisted_methods)

- Off unless pibiFrappe Settings > ncf_sql_api is on.
- The query is fetched with frappe.get_list, so the caller needs read on
  pibiFrappe Query; User Permissions on pibiFrappe Query Type (the query's
  type) narrow which queries each user may run.
- Only a single SELECT (or WITH ... SELECT) statement runs, and the
  transaction is rolled back afterwards.
- Every call is logged as an Info comment on the query (escaped).
"""

import json

import frappe
import sqlparse
from frappe.utils import escape_html


def _is_single_select(query):
	statements = [s for s in sqlparse.parse(query) if str(s).strip().strip(";").strip()]
	return len(statements) == 1 and statements[0].get_type() == "SELECT"


def _log(code, params, error=False):
	content = escape_html(f"{params or ''} {frappe.local.request_ip or ''}")
	if error:
		content += " <b>(ERROR)</b>"
	frappe.get_doc(
		{
			"doctype": "Comment",
			"comment_type": "Info",
			"reference_doctype": "pibiFrappe Query",
			"reference_name": code,
			"comment_email": frappe.session.user,
			"content": f'<div class="ql-editor read-mode"><p>{content}</p></div>',
		}
	).insert(ignore_permissions=True)
	frappe.db.commit()


@frappe.whitelist()
def execute(code=None, params=None):
	frappe.response["data"] = []
	if frappe.session.user == "Guest" or not code:
		return
	if not frappe.db.get_single_value("pibiFrappe Settings", "ncf_sql_api"):
		return

	rows = frappe.get_list("pibiFrappe Query", filters={"name": code, "enabled": 1}, fields=["query"])
	if not rows or not rows[0].query:
		frappe.response["message"] = "ERROR - No code"
		return

	try:
		values = json.loads(params) if params else {}
	except ValueError:
		frappe.throw(frappe._("params must be JSON"))
	if not isinstance(values, (dict, list)):
		frappe.throw(frappe._("params must be a JSON object or list"))

	query = rows[0].query
	if not _is_single_select(query):
		_log(code, params, error=True)
		frappe.throw(frappe._("Only a single SELECT statement can run through the SQL API"))

	try:
		data = frappe.db.sql(query, values=values, as_dict=True)
	finally:
		frappe.db.rollback()

	_log(code, params, error=not data)
	frappe.response["data"] = data or []
