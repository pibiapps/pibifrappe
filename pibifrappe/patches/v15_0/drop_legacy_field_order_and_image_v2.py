from pibifrappe.patches.v15_0 import address_image_to_pfp_image, drop_file_field_order


def execute():
	"""Re-apply the reviewed drop_file_field_order and address_image_to_pfp_image.

	Both patches were tightened after some sites had already run their first version (which the
	Patch Log will not run again): the first drop_file_field_order missed the module-less File
	field_order older releases shipped, and the first address_image_to_pfp_image dropped any
	module-less Address.image (now only the one pibifrappe shipped; a field it already dropped cannot
	come back, but any Address.image still there is handled by the current rules). Running the
	current logic again is harmless: each one acts only on what is still left and returns when there
	is nothing (a site that never ran them runs both, then this one finds nothing to do).
	"""
	drop_file_field_order.execute()
	address_image_to_pfp_image.execute()
