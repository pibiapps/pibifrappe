# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

from frappe.model.document import Document


class pibiFrappeMunicipality(Document):
	# Named by the 5-digit INE code: municipality names repeat (MIERES, CASTEJÓN...) (H6)
	def before_naming(self):
		self.set_ine_code()

	def validate(self):
		self.set_ine_code()

	def set_ine_code(self):
		if not self.ine_code and self.code and len(self.code.split()) > 1:
			self.ine_code = self.code.split()[1]
