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
  transaction is rolled back afterwards. Locking reads (FOR UPDATE, LOCK IN
  SHARE MODE), SELECT ... INTO OUTFILE/DUMPFILE, SLEEP, BENCHMARK, the named
  lock functions, the replication waits (MASTER_POS_WAIT, MASTER_GTID_WAIT...),
  LOAD_FILE and executable comments (/*! ... */) are refused, also when the
  function name is quoted (`SLEEP`(1)) or schema-qualified,
  and on MariaDB the query is cut after SQL_API_MAX_SECONDS
  (SET STATEMENT max_statement_time=... FOR ...).
- pibiFrappe Query is readable by System Manager only, so in practice only
  System Managers can call it; an integration user needs a role with read on
  pibiFrappe Query given explicitly.
- Every call is logged as an Info comment on the query (escaped), also a run
  that fails (time limit, SQL error), with the reason.
"""

import json

import frappe
import sqlparse
from frappe.utils import escape_html

SQL_API_MAX_SECONDS = 30

# Functions that stall the server or touch locks/files/replication waits: refused as identifiers
# anywhere, also backtick-quoted (`SLEEP`(1)) or schema-qualified (`db`.`sleep`), case-insensitive
BLOCKED_FUNCTIONS = frozenset(
	{
		"SLEEP",
		"BENCHMARK",
		"GET_LOCK",
		"RELEASE_LOCK",
		"RELEASE_ALL_LOCKS",
		"IS_FREE_LOCK",
		"IS_USED_LOCK",
		"LOAD_FILE",
		"MASTER_POS_WAIT",
		"MASTER_GTID_WAIT",
		"SOURCE_POS_WAIT",
		"WAIT_FOR_EXECUTED_GTID_SET",
		"WAIT_UNTIL_SQL_THREAD_AFTER_GTIDS",
	}
)
# Keyword sequences (locking reads, writing files)
BLOCKED_PHRASES = ("FOR UPDATE", "LOCK IN SHARE MODE", "INTO OUTFILE", "INTO DUMPFILE")


def _identifier(value):
	"""A token's identifier, unquoted and upper-cased: `Sleep` -> SLEEP, "sleep" -> SLEEP."""
	value = value.strip()
	if len(value) >= 2 and value[0] == value[-1] and value[0] in '`"':
		value = value[1:-1].replace(value[0] * 2, value[0])
	return " ".join(value.upper().split())


def _blocked_reason(query):
	"""Why the query is refused, or None. String literals and comments are ignored, except
	MariaDB executable comments (/*! ... */, /*M! ... */), which are refused outright, and a
	double-quoted name called as a function ("SLEEP"(1), an identifier under ANSI_QUOTES)."""
	if "/*!" in query or "/*M!" in query.upper():
		return "/*! */"
	tokens = [
		token
		for token in (sqlparse.parse(query)[0].flatten() if query.strip() else [])
		if not token.is_whitespace and token.ttype not in sqlparse.tokens.Comment
	]
	words = []
	for i, token in enumerate(tokens):
		if token.ttype in sqlparse.tokens.Literal:
			called = i + 1 < len(tokens) and tokens[i + 1].value == "("
			if token.ttype in sqlparse.tokens.String.Symbol and called:
				name = _identifier(token.value)
				if name in BLOCKED_FUNCTIONS:
					return name
			continue
		name = _identifier(token.value)
		if name in BLOCKED_FUNCTIONS:
			return name
		# phrases are matched on the raw keywords: a quoted alias `for update` is not one
		words.append(" ".join(token.value.upper().split()))
	text = f" {' '.join(words)} "
	for phrase in BLOCKED_PHRASES:
		if f" {phrase} " in text:
			return phrase
	return None


def _with_time_limit(query):
	if frappe.db.db_type == "mariadb":
		return f"SET STATEMENT max_statement_time={SQL_API_MAX_SECONDS} FOR {query.strip().rstrip(';')}"
	return query


def _is_single_select(query):
	statements = [s for s in sqlparse.parse(query) if str(s).strip().strip(";").strip()]
	return len(statements) == 1 and statements[0].get_type() == "SELECT"


def _log(code, params, error=False, message=None):
	"""Info comment on the query, committed at once (also when the request then fails)."""
	content = escape_html(f"{params or ''} {frappe.local.request_ip or ''}")
	if error:
		content += " <b>(ERROR)</b>"
	if message:
		content += " " + escape_html(message[:300])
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


def _failure_message(exc):
	cause = exc.__cause__ or exc
	if frappe.db.db_type == "mariadb" and frappe.db.is_statement_timeout(cause):
		return f"timed out after {SQL_API_MAX_SECONDS} s"
	return f"{type(exc).__name__}: {exc}"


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
	blocked = _blocked_reason(query)
	if blocked:
		_log(code, params, error=True)
		frappe.throw(frappe._("{0} is not allowed in the SQL API").format(blocked))

	try:
		data = frappe.db.sql(_with_time_limit(query), values=values, as_dict=True)
	except Exception as e:
		# A failed run (time limit, SQL error...) is audited too: the transaction is rolled back
		# first and the log committed on its own, before the error reaches the caller
		frappe.db.rollback()
		_log(code, params, error=True, message=_failure_message(e))
		raise
	frappe.db.rollback()

	_log(code, params, error=not data)
	frappe.response["data"] = data or []
