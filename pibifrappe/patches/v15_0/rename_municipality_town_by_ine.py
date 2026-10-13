"""H6: name pibiFrappe Municipality by INE code and pibiFrappe Town by "{INE}-{town}".

Municipality names repeat across Spain (MIERES in Girona and Asturias, CASTEJÓN in
Cuenca and Navarra...). With the old names (municipality name, "{town}-{municipality}")
the second homonym was never loaded and its towns pointed to the wrong municipality.

The patch renames the existing records in place and rewrites every Link and Dynamic
Link that points to them (Address.pfp_town, Town.municipality, any custom field,
comments, files, versions...). It works in set-based SQL through a mapping table,
so it scales to sites with many Addresses, and it is idempotent: a second run finds
nothing to rename. When the new name already exists (data loaded with the new names
before this patch ran), the old record is merged into it: links move to the new
name and the old record is deleted. Then the reference data is synced: missing
municipalities/towns are added and shipped fields (province, ccaa...) corrected.
"""

import logging
import re

import frappe
from frappe.model.dynamic_links import get_dynamic_link_map
from frappe.model.rename_doc import get_link_fields

from pibifrappe.reference_data import load_reference_data

MUNICIPALITY = "pibiFrappe Municipality"
TOWN = "pibiFrappe Town"
INE = re.compile(r"^\d{5}$")
MAP_TABLE = "_pfp_rename_map"
BATCH = 1000


def log(message):
	# sites/<site>/logs/pibifrappe.log: a record of what was renamed on each site
	logger = frappe.logger("pibifrappe", allow_site=True)
	logger.setLevel(logging.INFO)
	logger.info(f"H6 rename: {message}")
	print(f"H6 rename: {message}")


def execute():
	frappe.flags.link_fields = {}
	frappe.local.dynamic_link_map = None

	# 1. Municipalities: old name -> INE code (second token of `code`, or ine_code)
	muni_map = {}
	for row in frappe.db.sql(f"select name, code, ine_code from `tab{MUNICIPALITY}`", as_dict=True):
		ine = row.ine_code or _ine_from_code(row.code)
		if not ine or not INE.match(ine):
			if not INE.match(row.name):
				log(f"municipality {row.name!r} has no INE code, left as is")
			continue
		if row.name != ine:
			muni_map[row.name] = ine
	rename(MUNICIPALITY, muni_map)
	frappe.db.sql(
		f"""update `tab{MUNICIPALITY}` set ine_code = name
		where name regexp '^[0-9]{{5}}$' and ifnull(ine_code, '') != name"""
	)

	# 2. A town's municipality comes from its own code: the old municipality link of a
	#    homonym pointed to the other one (Asturias MIERES towns -> Girona MIERES)
	frappe.db.sql(
		f"""update `tab{TOWN}`
		set municipality = substring_index(substring_index(code, ' ', 2), ' ', -1)
		where code regexp '^[0-9]{{2}} [0-9]{{5}}( |$)'
		and ifnull(municipality, '') != substring_index(substring_index(code, ' ', 2), ' ', -1)"""
	)

	# 3. Towns: old name -> "{INE}-{town}"
	town_map = {}
	for row in frappe.db.sql(f"select name, town, municipality from `tab{TOWN}`", as_dict=True):
		if not row.town or not row.municipality or not INE.match(row.municipality):
			log(f"town {row.name!r} has no INE municipality, left as is")
			continue
		new = f"{row.municipality}-{row.town}"
		if row.name != new:
			town_map[row.name] = new
	rename(TOWN, town_map)

	# 4. Add the missing municipalities/towns and correct shipped fields of existing ones
	load_reference_data(update_existing=True)

	# 5. Display fields for towns outside the shipped data (user-created)
	frappe.db.sql(
		f"""update `tab{TOWN}` t join `tab{MUNICIPALITY}` m on m.name = t.municipality
		set t.municipality_name = m.municipality, t.province = ifnull(t.province, m.province),
			t.ccaa = ifnull(t.ccaa, m.ccaa)
		where ifnull(t.municipality_name, '') = ''"""
	)
	frappe.db.sql(
		f"""update `tab{TOWN}`
		set title = if(ifnull(province, '') = '', concat(town, ' - ', municipality_name),
			concat(town, ' - ', municipality_name, ' (', province, ')'))
		where ifnull(title, '') = '' and ifnull(municipality_name, '') != ''"""
	)
	frappe.db.commit()
	frappe.clear_cache(doctype=MUNICIPALITY)
	frappe.clear_cache(doctype=TOWN)


def _ine_from_code(code):
	parts = (code or "").split()
	return parts[1] if len(parts) > 1 else None


def rename(doctype, mapping):
	"""Rename doctype records old -> new and every Link / Dynamic Link to them."""
	if not mapping:
		log(f"{doctype}: nothing to rename")
		return

	existing = set(frappe.get_all(doctype, pluck="name", limit_page_length=0))
	renamed_away = set(mapping)
	targets = set()
	rows = []
	merges = 0
	for old, new in mapping.items():
		# merge when the new name exists and stays, or another old name already takes it
		merge = (new in existing and new not in renamed_away) or new in targets
		targets.add(new)
		merges += merge
		rows.append((old, new, int(merge)))

	# DDL: sql_ddl commits first (Frappe refuses DDL inside a transaction with writes)
	frappe.db.sql_ddl(f"drop temporary table if exists `{MAP_TABLE}`")
	frappe.db.sql_ddl(
		f"""create temporary table `{MAP_TABLE}` (
			old varchar(140) not null primary key, new varchar(140) not null, merge_into int not null
		) character set utf8mb4 collate utf8mb4_unicode_ci"""
	)
	for i in range(0, len(rows), BATCH):
		chunk = rows[i : i + BATCH]
		frappe.db.sql(
			f"insert into `{MAP_TABLE}` (old, new, merge_into) values "
			+ ", ".join(["(%s, %s, %s)"] * len(chunk)),
			[v for row in chunk for v in row],
		)

	# Static links (DocField, Custom Field, Property Setter options)
	for df in get_link_fields(doctype):
		if df.issingle:
			count = frappe.db.sql(
				f"""update `tabSingles` s join `{MAP_TABLE}` r on s.value = r.old
				set s.value = r.new where s.doctype = %s and s.field = %s""",
				(df.parent, df.fieldname),
			)
		else:
			frappe.db.sql(
				f"""update `tab{df.parent}` t join `{MAP_TABLE}` r on t.`{df.fieldname}` = r.old
				set t.`{df.fieldname}` = r.new"""
			)
		count = frappe.db._cursor.rowcount
		if count:
			log(f"{df.parent}.{df.fieldname}: {count} links updated")

	# Dynamic links (Comment, File, Version, ToDo... and custom Dynamic Link fields)
	for df in get_dynamic_link_map().get(doctype, []):
		if frappe.get_meta(df.parent).issingle:
			continue
		frappe.db.sql(
			f"""update `tab{df.parent}` t join `{MAP_TABLE}` r on t.`{df.fieldname}` = r.old
			set t.`{df.fieldname}` = r.new where t.`{df.options}` = %s""",
			doctype,
		)
		count = frappe.db._cursor.rowcount
		if count:
			log(f"{df.parent}.{df.fieldname} (dynamic): {count} links updated")

	# The records themselves
	frappe.db.sql(
		f"""delete t from `tab{doctype}` t join `{MAP_TABLE}` r on t.name = r.old where r.merge_into = 1"""
	)
	frappe.db.sql(
		f"""update `tab{doctype}` t join `{MAP_TABLE}` r on t.name = r.old
		set t.name = r.new where r.merge_into = 0"""
	)
	frappe.db.commit()
	frappe.db.sql_ddl(f"drop temporary table if exists `{MAP_TABLE}`")
	log(f"{doctype}: {len(rows) - merges} renamed, {merges} merged into an existing record")
