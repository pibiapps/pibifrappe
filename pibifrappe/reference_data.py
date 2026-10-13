# Copyright (c) 2026, pibiCo and contributors
# For license information, please see license.txt

"""Spanish reference data (route types, regions, provinces, municipalities, towns).

Only inserts the rows that are missing: existing rows are never deleted or
overwritten, so it is safe on install, in a patch and on every re-run.
"""

import json
import os

import frappe
from frappe.utils import now_datetime

REFERENCE = (
	("pibiFrappe Route Type", "pibifrappe_route_type", ("route_type", "abbreviation", "two_char_abbrev")),
	("pibiFrappe CCAA", "pibifrappe_ccaa", ("ccaa", "code")),
	("pibiFrappe Province", "pibifrappe_province", ("province", "ccaa", "code")),
	("pibiFrappe Municipality", "pibifrappe_municipality", ("municipality", "province", "ccaa", "code")),
	("pibiFrappe Town", "pibifrappe_town", ("town", "municipality", "province", "ccaa", "code")),
)


def load_reference_data():
	data_dir = os.path.join(frappe.get_app_path("pibifrappe"), "data")
	now = now_datetime()
	for doctype, filename, fields in REFERENCE:
		with open(os.path.join(data_dir, filename + ".json"), encoding="utf-8") as f:
			rows = json.load(f)
		existing = set(frappe.get_all(doctype, pluck="name"))
		values = [
			(row["name"], *(row.get(field) for field in fields), now, now, "Administrator", "Administrator")
			for row in rows
			if row["name"] not in existing
		]
		if values:
			frappe.db.bulk_insert(
				doctype,
				("name", *fields, "creation", "modified", "owner", "modified_by"),
				values,
				ignore_duplicates=True,
			)
		frappe.logger("pibifrappe").info(f"Reference data {doctype}: {len(values)} rows added")
	frappe.db.commit()
