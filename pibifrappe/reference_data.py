# Copyright (c) 2026, pibiCo and contributors
# For license information, please see license.txt

"""Spanish reference data (route types, regions, provinces, municipalities, towns).

Inserts the rows that are missing; with update_existing=True it also brings
the shipped fields of existing rows in line with the data files. Rows are never
deleted, so it is safe on install, in a patch and on every re-run.

Municipalities are named by their 5-digit INE code and towns by
"{INE code}-{town}" (H6): names repeat across Spain.
"""

import json
import os

import frappe
from frappe.utils import now_datetime

REFERENCE = (
	("pibiFrappe Route Type", "pibifrappe_route_type", ("route_type", "abbreviation", "two_char_abbrev")),
	("pibiFrappe CCAA", "pibifrappe_ccaa", ("ccaa", "code")),
	("pibiFrappe Province", "pibifrappe_province", ("province", "ccaa", "code")),
	("pibiFrappe Municipality", "pibifrappe_municipality", ("ine_code", "municipality", "province", "ccaa", "code")),
	(
		"pibiFrappe Town",
		"pibifrappe_town",
		("town", "municipality", "municipality_name", "province", "ccaa", "code", "title"),
	),
)


def load_reference_data(update_existing=False):
	data_dir = os.path.join(frappe.get_app_path("pibifrappe"), "data")
	now = now_datetime()
	for doctype, filename, fields in REFERENCE:
		with open(os.path.join(data_dir, filename + ".json"), encoding="utf-8") as f:
			rows = json.load(f)
		existing = {
			r.name: r for r in frappe.get_all(doctype, fields=["name", *fields], limit_page_length=0)
		}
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
				chunk_size=5000,
			)
		updates = {}
		if update_existing:
			for row in rows:
				current = existing.get(row["name"])
				if not current:
					continue
				changes = {f: row.get(f) for f in fields if (current.get(f) or None) != (row.get(f) or None)}
				if changes:
					updates[row["name"]] = changes
			if updates:
				frappe.db.bulk_update(doctype, updates, chunk_size=500, update_modified=False)
		frappe.logger("pibifrappe").info(
			f"Reference data {doctype}: {len(values)} rows added, {len(updates)} updated"
		)
	frappe.db.commit()
