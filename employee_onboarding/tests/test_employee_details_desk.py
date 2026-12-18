import json
import os
import frappe
from frappe.tests import IntegrationTestCase
from employee_onboarding.patches.v0_1.backfill_employee_photo import execute as backfill_photo_patch


class TestEmployeeDetailsDesk(IntegrationTestCase):
	def _make_employee(self, **overrides):
		payload = {
			"doctype": "employee_details",
			"first_name": "Rohan",
			"last_name": "Deshmukh",
			"candidate_name": "Rohan Deshmukh",
			"phone_no": "9876543210",
			"email_id": "rohan.deshmukh@example.com",
			"address": "12 MG Road",
			"city": "Pune",
			"state": "Maharashtra",
			"zip_code": 411001,
			"emp_detail_status": "Pending",
		}
		payload.update(overrides)
		doc = frappe.get_doc(payload).insert(ignore_permissions=True)
		return doc

	def test_doctype_has_tabs_and_image_field(self):
		app_path = frappe.get_app_path("employee_onboarding")
		json_path = os.path.join(
			app_path, "onboarding", "doctype", "employee_details", "employee_details.json"
		)
		with open(json_path, "r", encoding="utf-8") as f:
			meta_json = json.load(f)

		self.assertEqual(meta_json.get("image_field"), "employee_photo")
		tabs = [f["fieldname"] for f in meta_json["fields"] if f["fieldtype"] == "Tab Break"]
		self.assertEqual(
			tabs,
			[
				"tab_basic_identity",
				"tab_personal_contact",
				"tab_professional",
				"tab_documents",
				"tab_other_review",
			],
		)
		fieldnames = {f["fieldname"] for f in meta_json["fields"]}
		for required_fn in (
			"employee_photo",
			"employee_photo_preview_html",
			"documents_gallery_html",
			"professional_summary_html",
			"hr_checklist_html",
			"discrepancy_summary_html",
			"hr_verification_status",
			"verified_by",
			"verified_on",
			"hr_remarks",
		):
			self.assertIn(required_fn, fieldnames)

	def test_photo_sync_and_priority(self):
		doc = self._make_employee(
			document=[
				{
					"type": "PassportPhoto2",
					"extraction_status": "Uploaded",
					"doc": "/private/files/photo2.jpg",
				},
				{
					"type": "PassportPhoto1",
					"extraction_status": "Uploaded",
					"doc": "/private/files/photo1.jpg",
				},
			]
		)
		try:
			self.assertEqual(doc.employee_photo, "/private/files/photo1.jpg")
			# Manual override should be preserved
			doc.employee_photo = "/private/files/custom_hr_photo.jpg"
			doc.save(ignore_permissions=True)
			doc.reload()
			self.assertEqual(doc.employee_photo, "/private/files/custom_hr_photo.jpg")
		finally:
			frappe.delete_doc("employee_details", doc.name, ignore_permissions=True, force=True)

	def test_hr_verification_and_finalize_actions(self):
		doc = self._make_employee(
			document=[
				{
					"type": "PAN",
					"extraction_status": "User Confirmed",
					"doc_id": "ABCDE1234F",
					"doc": "/private/files/pan_test.jpg",
				},
				{
					"type": "PassportPhoto1",
					"extraction_status": "Uploaded",
					"doc": "/private/files/photo_test.jpg",
				},
			]
		)
		try:
			row_name = doc.document[0].name
			res = doc.toggle_document_verification(row_name=row_name, verify_state="verified")
			self.assertTrue(res["success"])
			self.assertEqual(res["doc_verify"], "verified")
			self.assertEqual(res["hr_verification_status"], "In Review")

			res_all = doc.verify_all_documents()
			self.assertTrue(res_all["success"])
			doc.reload()
			self.assertEqual(doc.hr_verification_status, "Verified")
			self.assertTrue(all(r.doc_verify == "verified" for r in doc.document))
			self.assertTrue(bool(doc.verified_by))
			self.assertTrue(bool(doc.verified_on))

			res_fin = doc.finalize_onboarding()
			self.assertTrue(res_fin["success"])
			doc.reload()
			self.assertEqual(doc.emp_detail_status, "Submitted")
		finally:
			frappe.delete_doc("employee_details", doc.name, ignore_permissions=True, force=True)

	def test_backfill_employee_photo_patch_is_idempotent(self):
		doc = self._make_employee(
			document=[
				{
					"type": "PassportPhoto1",
					"extraction_status": "Uploaded",
					"doc": "/private/files/backfill_photo.jpg",
				}
			]
		)
		try:
			frappe.db.set_value("employee_details", doc.name, "employee_photo", "")
			backfill_photo_patch()
			self.assertEqual(
				frappe.db.get_value("employee_details", doc.name, "employee_photo"),
				"/private/files/backfill_photo.jpg",
			)
			# Running a second time stays unchanged and safe
			backfill_photo_patch()
			self.assertEqual(
				frappe.db.get_value("employee_details", doc.name, "employee_photo"),
				"/private/files/backfill_photo.jpg",
			)
		finally:
			frappe.delete_doc("employee_details", doc.name, ignore_permissions=True, force=True)

	def test_onload_masks_aadhaar_for_non_hr_user(self):
		doc = self._make_employee(
			aadhaar_number="685696364168",
			document=[
				{
					"type": "Aadhaar",
					"extraction_status": "User Confirmed",
					"doc_id": "685696364168",
					"extracted_data": json.dumps({"aadhaar_full": "685696364168", "name": "Rohan"}),
				}
			],
		)
		prev_user = frappe.session.user
		try:
			frappe.set_user("Guest")
			loaded = frappe.get_doc("employee_details", doc.name)
			loaded.run_method("onload")
			self.assertEqual(loaded.aadhaar_number, "XXXX-XXXX-4168")
			self.assertEqual(loaded.document[0].doc_id, "XXXX-XXXX-4168")
			parsed = json.loads(loaded.document[0].extracted_data)
			self.assertEqual(parsed["aadhaar_full"], "XXXX-XXXX-4168")
		finally:
			frappe.set_user(prev_user)
			frappe.delete_doc("employee_details", doc.name, ignore_permissions=True, force=True)
