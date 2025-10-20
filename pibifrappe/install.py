# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

import frappe

def after_install():
    frappe.logger().info("=== Running after_install of pibiFrappe ===")

    doctypes = [
        "pibiFrappe Route Type",
        "pibiFrappe CCAA",
        "pibiFrappe Province",
        "pibiFrappe Municipality",
        "pibiFrappe Town"
    ]

    for doctype in doctypes:
        try:
            frappe.logger().info(f"Calling load_fixtures2 to {doctype}...")
            result = frappe.call_method(
                "pibifrappe.pibifrappe.doctype.pibifrappe_settings.pibifrappe_settings.load_fixtures2",
                doctype=doctype
            )
            frappe.logger().info(f"✔ Result for {doctype}: {result}")
        except Exception as e:
            frappe.logger().error(f"❌ Processing error {doctype}: {e}")

    frappe.logger().info("=== Finished after_install of pibiFrappe ===")
