import frappe
from employee_onboarding.onboarding.doctype.employee_details.employee_details import (
	resolve_employee_photo_from_docs,
)


def execute():
	"""Backfill employee_photo on existing employee_details records from PassportPhoto rows."""
	if not frappe.db.has_column("employee_details", "employee_photo"):
		return

	records = frappe.get_all(
		"employee_details",
		filters={"employee_photo": ["in", ["", None]]},
		pluck="name",
	)
	for name in records:
		doc_rows = frappe.get_all(
			"employees_doc",
			filters={"parent": name, "parenttype": "employee_details"},
			fields=["type", "doc"],
			order_by="idx asc",
		)
		photo_url = resolve_employee_photo_from_docs(doc_rows)
		if photo_url:
			frappe.db.set_value(
				"employee_details",
				name,
				"employee_photo",
				photo_url,
				update_modified=False,
			)
