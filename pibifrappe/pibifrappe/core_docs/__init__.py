# Copyright (c) 2026, pibiCo and contributors
# For license information, please see license.txt
"""pibiCo versions of standard documents of erpnext (Home workspace, accounting number cards
and the Profit and Loss chart), kept here instead of in the erpnext JSON files.

after_migrate puts them back only when a core update has reimported the standard file: the
document then carries the ``modified`` of the core file. A change made later in the desk has
another ``modified`` and is left alone."""

import json
import os

import frappe
from frappe.modules import get_module_path, scrub
from frappe.modules.import_file import import_doc

HERE = os.path.dirname(__file__)


def _core_file_modified(doctype, name, module):
	path = os.path.join(get_module_path(module), scrub(doctype), scrub(name), scrub(name) + ".json")
	if not os.path.exists(path):
		return None
	with open(path) as f:
		return frappe.utils.get_datetime(json.load(f).get("modified"))


def apply():
	for file_name in sorted(os.listdir(HERE)):
		if not file_name.endswith(".json"):
			continue
		with open(os.path.join(HERE, file_name)) as f:
			doc = json.load(f)
		current = frappe.db.get_value(doc["doctype"], doc["name"], "modified")
		if not current or frappe.utils.get_datetime(current) == frappe.utils.get_datetime(doc["modified"]):
			continue
		if frappe.utils.get_datetime(current) != _core_file_modified(doc["doctype"], doc["name"], doc["module"]):
			continue
		import_doc(docdict=doc)
		# keep the modified of the pibiCo version (import_doc stamps the current time)
		frappe.db.set_value(doc["doctype"], doc["name"], "modified", doc["modified"], update_modified=False)
		frappe.logger("pibifrappe").info(f"core_docs: restored {doc['doctype']} {doc['name']}")
