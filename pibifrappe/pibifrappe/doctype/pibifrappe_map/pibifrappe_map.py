# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

from frappe.model.document import Document

from pibifrappe.api import clear_map_config_cache


class pibiFrappeMap(Document):
	def on_update(self):
		clear_map_config_cache(self.document)
		clear_map_config_cache(self.name)
		before = self.get_doc_before_save()
		if before and before.document != self.document:
			clear_map_config_cache(before.document)

	def on_trash(self):
		clear_map_config_cache(self.document)
		clear_map_config_cache(self.name)

	def after_rename(self, old, new, merge=False):
		clear_map_config_cache(old)
		clear_map_config_cache(new)
		clear_map_config_cache(self.document)
