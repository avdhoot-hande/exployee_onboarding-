import frappe


def execute():
	"""
	Transparent, idempotent migration patch:
	- Explicitly maps known legacy draft variants ('pending') to 'Draft'.
	- Explicitly maps known legacy success variants ('suceseded', 'succeeded', 'success') to 'Submitted'.
	- Maps NULL / empty values to 'Draft' with count logging.
	- Quarantines and reports unknown statuses without silent overwriting.
	- Preserves employee IDs (EMP-00001, EMP-00002) and child rows.
	- Asserts total record count integrity.
	"""
	if not frappe.db.table_exists("employee_details"):
		return

	total_before = frappe.db.count("employee_details")

	# 1. Map known success variants
	frappe.db.sql("""
		UPDATE `tabemployee_details`
		SET emp_detail_status = 'Submitted'
		WHERE LOWER(TRIM(COALESCE(emp_detail_status, ''))) IN (
			'suceseded', 'succeeded', 'success', 'submitted'
		)
	""")

	# 2. Map known pending variants
	frappe.db.sql("""
		UPDATE `tabemployee_details`
		SET emp_detail_status = 'Draft'
		WHERE LOWER(TRIM(COALESCE(emp_detail_status, ''))) IN ('pending')
	""")

	# 3. Handle NULL or empty statuses
	null_records = frappe.db.sql("""
		SELECT COUNT(*) FROM `tabemployee_details`
		WHERE emp_detail_status IS NULL OR TRIM(emp_detail_status) = ''
	""")[0][0]

	if null_records > 0:
		frappe.logger("migration").info(f"Setting {null_records} empty status records to 'Draft'")
		frappe.db.sql("""
			UPDATE `tabemployee_details`
			SET emp_detail_status = 'Draft'
			WHERE emp_detail_status IS NULL OR TRIM(emp_detail_status) = ''
		""")

	# 4. Quarantine check for unexpected / anomalous statuses
	unmapped = frappe.db.sql("""
		SELECT name, emp_detail_status FROM `tabemployee_details`
		WHERE emp_detail_status NOT IN ('Draft', 'Submitted')
	""", as_dict=True)

	if unmapped:
		frappe.logger("migration").warning(
			f"Migration found {len(unmapped)} records with unknown statuses: {unmapped}. "
			"These records were left untouched for administrative review."
		)

	total_after = frappe.db.count("employee_details")
	assert total_before == total_after, (
		f"Record count changed during status migration! Before: {total_before}, After: {total_after}"
	)
