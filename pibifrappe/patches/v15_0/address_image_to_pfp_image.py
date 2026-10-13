import frappe

# The Address image field pibifrappe shipped before dad3659 (custom/address.json in 0e4b181 and
# 7a594bb, Custom Field Address-custom_image, without module).
SHIPPED_IMAGE_FIELD = {
	"label": "image",
	"fieldtype": "Attach Image",
	"options": "",
	"insert_after": "country",
}


def is_shipped_image_field(field):
	return all((field.get(key) or "") == value for key, value in SHIPPED_IMAGE_FIELD.items())


def execute():
	"""dad3659 renamed the Address image field to pfp_image: carry the data over and drop the old field.

	The old field is dropped only when it is pibifrappe's: module pibiFrappe, or no module and the
	exact definition pibifrappe shipped. Another app's or the site's Address.image (module set to
	something else, or a different definition) keeps living: its data is still copied into an empty
	pfp_image, and the case is logged.
	"""
	old = frappe.db.get_value(
		"Custom Field",
		{"dt": "Address", "fieldname": "image"},
		["name", "module", *SHIPPED_IMAGE_FIELD],
		as_dict=True,
	)
	if not old:
		return
	if old.module and old.module != "pibiFrappe":
		return

	if not frappe.db.has_column("Address", "pfp_image"):
		# post_model_sync patches run before the customization sync
		from frappe.modules.utils import sync_customizations

		sync_customizations("pibifrappe")

	if frappe.db.has_column("Address", "image"):
		frappe.db.sql(
			"""update `tabAddress` set pfp_image = image
			where ifnull(image, '') != '' and ifnull(pfp_image, '') = ''"""
		)

	if old.module == "pibiFrappe" or is_shipped_image_field(old):
		frappe.delete_doc("Custom Field", old.name, ignore_permissions=True, force=True)
	else:
		frappe.log_error(
			title="pibiFrappe patch address_image_to_pfp_image",
			message=(
				f"Custom Field {old.name} (Address.image, no module) does not match the field pibiFrappe "
				"shipped, so it was kept; its values were copied into an empty pfp_image."
			),
		)
	frappe.clear_cache(doctype="Address")
