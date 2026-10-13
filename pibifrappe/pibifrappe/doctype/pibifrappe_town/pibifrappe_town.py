# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class pibiFrappeTown(Document):
	# Named {INE municipality code}-{town}: town and municipality names repeat across Spain (H6)
	def validate(self):
		if self.municipality:
			muni = frappe.db.get_value(
				"pibiFrappe Municipality", self.municipality, ["municipality", "province", "ccaa"], as_dict=True
			)
			if muni:
				self.municipality_name = muni.municipality
				self.province = muni.province
				self.ccaa = muni.ccaa
		self.title = town_title(self.town, self.municipality_name, self.province)


def town_title(town, municipality_name, province):
	return f"{town} - {municipality_name} ({province})" if province else f"{town} - {municipality_name}"
