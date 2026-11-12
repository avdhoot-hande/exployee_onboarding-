# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

import json
import secrets
import numpy as np
import frappe
from frappe.tests import IntegrationTestCase

from employee_onboarding.api.auth import (
	DEV_FIXED_OTP,
	compute_otp_hmac,
	enforce_rate_limit,
	get_authenticated_session,
	is_development_mode,
	normalize_phone_number,
	send_otp,
	verify_otp,
)
from employee_onboarding.api.ocr import (
	candidate_pan_correction,
	confirm_document_fields,
	evaluate_aadhaar_extraction,
	evaluate_pan_extraction,
	is_valid_name_candidate,
	mask_aadhaar_number,
	parse_and_validate_dob,
	redact_aadhaar_sequences,
	run_multi_rotation_ocr,
	upload_and_process_document,
	validate_and_decode_upload,
	validate_verhoeff,
)
from employee_onboarding.api.onboarding import (
	check_discrepancy,
	get_onboarding_context,
	get_questions,
	populate_name_fields,
	submit_application,
	submit_manual_document,
	update_language,
)
from employee_onboarding.patches.v0_1.migrate_emp_detail_status import execute as execute_migration_patch


class TestOnboardingFlow(IntegrationTestCase):
	"""
	Comprehensive automated unit and integration tests for Phase 1 Onboarding.
	"""

	def setUp(self):
		frappe.set_user("Administrator")
		self._orig_dev_mode = frappe.conf.get("developer_mode")
		frappe.cache.delete_value("onb_rl:ip:127.0.0.1")
		for p in ("9876500001", "9876500002", "9876500003", "9876500005", "9822001122"):
			frappe.cache.delete_value(f"onb_rl:phone:{p}")
			frappe.cache.delete_value(f"onb_otp:{p}")
			frappe.cache.delete_value(f"onb_lock:{p}")

	def tearDown(self):
		frappe.conf.developer_mode = self._orig_dev_mode
		frappe.cache.delete_value("onb_rl:ip:127.0.0.1")
		if hasattr(frappe.local, "request"):
			delattr(frappe.local, "request")

	# ============================================================
	# 1. VERHOEFF SYNTHETIC FIXTURE TESTS
	# ============================================================
	def test_verhoeff_synthetic_validation(self):
		# Independently verified synthetic numbers (mathematically valid)
		valid_fixtures = [
			"209845761238",
			"999999990019",
			"123456789010",
			"543210987652",
		]
		for num in valid_fixtures:
			self.assertTrue(validate_verhoeff(num), f"Synthetic fixture {num} should pass Verhoeff check")

		# Tampered numbers (altered check digit)
		tampered_fixtures = [
			"209845761230",  # Was claimed in prior plan, now proven invalid
			"999999990010",
			"123456789011",
			"543210987653",
			"12345",         # Too short
			"abcdef123456",  # Non-digit
		]
		for bad_num in tampered_fixtures:
			self.assertFalse(validate_verhoeff(bad_num), f"Tampered fixture {bad_num} should fail Verhoeff check")

		# Verify masking format
		self.assertEqual(mask_aadhaar_number("209845761238"), "XXXX-XXXX-1238")

	# ============================================================
	# 2. OTP HMAC & ATOMIC RATE LIMITING
	# ============================================================
	def test_phone_normalization(self):
		self.assertEqual(normalize_phone_number("9876543210"), "9876543210")
		self.assertEqual(normalize_phone_number("+91 9876543210"), "9876543210")
		self.assertEqual(normalize_phone_number("09876543210"), "9876543210")
		self.assertEqual(normalize_phone_number("919876543210"), "9876543210")

		with self.assertRaises(frappe.ValidationError):
			normalize_phone_number("1234567890")  # Does not start with 6-9
		with self.assertRaises(frappe.ValidationError):
			normalize_phone_number("98765")       # Too short

	def test_hmac_otp_and_single_use(self):
		test_phone = "9822001122"
		test_key = f"onb_otp:{test_phone}"
		frappe.cache.delete_value(test_key)
		frappe.cache.delete_value(f"onb_lock:{test_phone}")

		# 1. Compute HMAC and store
		otp_code = "654321"
		hmac_val = compute_otp_hmac(test_phone, otp_code)
		frappe.cache.set_value(test_key, {"hmac": hmac_val, "attempts": 0}, expires_in_sec=300)

		# 2. Invalid attempt
		with self.assertRaises(frappe.AuthenticationError):
			verify_otp(test_phone, "000000")

		stored = frappe.cache.get_value(test_key)
		self.assertEqual(stored["attempts"], 1)

		# 3. Successful verification
		res = verify_otp(test_phone, otp_code)
		self.assertTrue(res.get("success"))
		self.assertTrue("session_token" in res)

		# 4. Burned OTP: second verify of same code must fail
		with self.assertRaises(frappe.AuthenticationError):
			verify_otp(test_phone, otp_code)

	def test_atomic_rate_limiting(self):
		test_key = f"test_rl_{secrets.token_hex(4)}"
		frappe.cache.delete_value(test_key)

		# First 3 should succeed
		enforce_rate_limit(test_key, max_limit=3, window_seconds=60)
		enforce_rate_limit(test_key, max_limit=3, window_seconds=60)
		enforce_rate_limit(test_key, max_limit=3, window_seconds=60)

		# 4th must raise TooManyRequestsError
		with self.assertRaises(frappe.TooManyRequestsError):
			enforce_rate_limit(test_key, max_limit=3, window_seconds=60)

		frappe.cache.delete_value(test_key)

	def test_dev_fixed_otp_success_in_development(self):
		frappe.conf.developer_mode = 1
		self.assertTrue(is_development_mode())

		test_phone = "9876500001"
		test_key = f"onb_otp:{test_phone}"
		frappe.cache.delete_value(test_key)
		frappe.cache.delete_value(f"onb_lock:{test_phone}")
		frappe.cache.delete_value(f"onb_rl:phone:{test_phone}")

		# 1. Send OTP in development mode
		res = send_otp(test_phone)
		self.assertTrue(res.get("success"))
		self.assertTrue(res.get("is_dev"))
		self.assertEqual(res.get("dev_otp"), DEV_FIXED_OTP)
		self.assertEqual(res.get("message"), "Development mode: use test OTP 123456. No SMS will be sent.")

		# Stored data must reflect dev mode and HMAC of 123456
		stored = frappe.cache.get_value(test_key)
		self.assertIsNotNone(stored)
		self.assertTrue(stored.get("is_dev"))
		self.assertEqual(stored.get("hmac"), compute_otp_hmac(test_phone, DEV_FIXED_OTP))

		# 2. Verify with fixed OTP 123456
		verify_res = verify_otp(test_phone, DEV_FIXED_OTP)
		self.assertTrue(verify_res.get("success"))
		self.assertIn("session_token", verify_res)
		self.assertIn("draft_name", verify_res)

		# 3. Single-use: OTP must be burned after verification
		with self.assertRaises(frappe.AuthenticationError):
			verify_otp(test_phone, DEV_FIXED_OTP)

	def test_dev_fixed_otp_incorrect_code_fails(self):
		frappe.conf.developer_mode = 1
		test_phone = "9876500002"
		test_key = f"onb_otp:{test_phone}"
		frappe.cache.delete_value(test_key)
		frappe.cache.delete_value(f"onb_lock:{test_phone}")
		frappe.cache.delete_value(f"onb_rl:phone:{test_phone}")

		send_otp(test_phone)

		# Incorrect codes must be rejected
		with self.assertRaises(frappe.AuthenticationError):
			verify_otp(test_phone, "999999")

		stored = frappe.cache.get_value(test_key)
		self.assertEqual(stored["attempts"], 1)

		with self.assertRaises(frappe.AuthenticationError):
			verify_otp(test_phone, "000000")

		stored = frappe.cache.get_value(test_key)
		self.assertEqual(stored["attempts"], 2)

		# 3rd incorrect attempt triggers lockout
		with self.assertRaises(frappe.AuthenticationError):
			verify_otp(test_phone, "111111")

		self.assertTrue(frappe.cache.get_value(f"onb_lock:{test_phone}"))

	def test_fixed_otp_rejected_in_production_mode(self):
		frappe.conf.developer_mode = 0
		self.assertFalse(is_development_mode())

		test_phone = "9876500003"
		test_key = f"onb_otp:{test_phone}"
		frappe.cache.delete_value(test_key)
		frappe.cache.delete_value(f"onb_lock:{test_phone}")
		frappe.cache.delete_value(f"onb_rl:phone:{test_phone}")

		# 1. Send OTP in production
		res = send_otp(test_phone)
		self.assertTrue(res.get("success"))
		self.assertFalse(res.get("is_dev"))
		self.assertEqual(res.get("message"), "OTP has been sent to your mobile number.")
		self.assertNotIn("dev_otp", res)

		# Stored data must NOT have is_dev=True
		stored = frappe.cache.get_value(test_key)
		self.assertFalse(stored.get("is_dev"))

		# Submitting 123456 must fail
		with self.assertRaises(frappe.AuthenticationError):
			verify_otp(test_phone, "123456")

		# 2. Cross-environment transition safety:
		# If a dev-tagged OTP was previously in cache and developer_mode is disabled,
		# verify_otp must fail-closed and reject it
		frappe.cache.set_value(
			test_key,
			{"hmac": compute_otp_hmac(test_phone, "123456"), "attempts": 0, "is_dev": True},
			expires_in_sec=300,
		)
		with self.assertRaises(frappe.AuthenticationError):
			verify_otp(test_phone, "123456")

	def test_dev_fixed_otp_rate_limiting_enforced(self):
		frappe.conf.developer_mode = 1
		test_phone = "9876500005"
		frappe.cache.delete_value(f"onb_otp:{test_phone}")
		frappe.cache.delete_value(f"onb_lock:{test_phone}")
		frappe.cache.delete_value(f"onb_rl:phone:{test_phone}")

		# First 3 send_otp calls succeed
		send_otp(test_phone)
		send_otp(test_phone)
		send_otp(test_phone)

		# 4th call within rate limit window must be rejected
		with self.assertRaises(frappe.TooManyRequestsError):
			send_otp(test_phone)

	# ============================================================
	# 3. NAME MAPPING & VIRTUAL PROPERTY RESOLUTION
	# ============================================================
	def test_name_mapping_and_full_name_getter(self):
		doc = frappe.new_doc("employee_details")

		# Single name
		populate_name_fields(doc, "Anurag")
		self.assertEqual(doc.candidate_name, "Anurag")
		self.assertEqual(doc.first_name, "Anurag")
		self.assertIsNone(doc.last_name)
		self.assertEqual(doc.full_name, "Anurag")

		# Compound / multi-part name
		populate_name_fields(doc, "Mary Jane Watson Parker")
		self.assertEqual(doc.candidate_name, "Mary Jane Watson Parker")
		self.assertEqual(doc.first_name, "Mary Jane")
		self.assertEqual(doc.last_name, "Watson Parker")
		self.assertEqual(doc.full_name, "Mary Jane Watson Parker")

		# Legacy fallback (when candidate_name is None)
		doc.candidate_name = None
		doc.first_name = "Avdhoot"
		doc.last_name = "Hande"
		self.assertEqual(doc.full_name, "Avdhoot Hande")

	# ============================================================
	# 4. MIGRATION PATCH SAFETY & IDEMPOTENCE
	# ============================================================
	def test_migration_patch_transparency(self):
		# Create test records with legacy statuses
		doc_p = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "TestDraft",
			"emp_detail_status": "Pending",
			"phone_no": "9811111111",
			"address": "Test",
			"zip_code": 110001,
		}).insert(ignore_permissions=True)

		# Force legacy statuses via raw SQL
		frappe.db.set_value("employee_details", doc_p.name, "emp_detail_status", "pending")

		doc_s = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "TestSuccess",
			"emp_detail_status": "Pending",
			"phone_no": "9822222222",
			"address": "Test",
			"zip_code": 110002,
		}).insert(ignore_permissions=True)
		frappe.db.set_value("employee_details", doc_s.name, "emp_detail_status", "Suceseded")

		# Execute migration patch
		execute_migration_patch()

		# Assert exact target mapping
		self.assertEqual(frappe.db.get_value("employee_details", doc_p.name, "emp_detail_status"), "Draft")
		self.assertEqual(frappe.db.get_value("employee_details", doc_s.name, "emp_detail_status"), "Submitted")

		# Test idempotence: run a second time, assert no changes or errors
		execute_migration_patch()
		self.assertEqual(frappe.db.get_value("employee_details", doc_p.name, "emp_detail_status"), "Draft")
		self.assertEqual(frappe.db.get_value("employee_details", doc_s.name, "emp_detail_status"), "Submitted")

		# Clean up test records
		doc_p.delete(ignore_permissions=True)
		doc_s.delete(ignore_permissions=True)

	# ============================================================
	# 5. AADHAAR REDACTION & PRIVACY
	# ============================================================
	def test_aadhaar_redaction(self):
		sample_text = "Citizen Name: John Doe, Aadhaar: 2098 4576 1238, Phone: 9876543210"
		redacted = redact_aadhaar_sequences(sample_text)
		self.assertNotIn("2098", redacted)
		self.assertNotIn("1238", redacted)
		self.assertIn("[AADHAAR REDACTED]", redacted)

	# ============================================================
	# 6. UNCONFIRMED DOCUMENT INVARIANT
	# ============================================================
	def test_unconfirmed_document_blocks_submission(self):
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Unconfirmed",
			"emp_detail_status": "Pending",
			"phone_no": "9833333333",
			"address": "Test",
			"zip_code": 110003,
		}).insert(ignore_permissions=True)

		# Attach an unconfirmed document in 'Extracted' state
		draft.append("document", {
			"type": "PAN",
			"extraction_status": "Extracted",
			"doc_id": "ABCDE1234F",
		})
		draft.save(ignore_permissions=True)

		# Establish test session
		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(f"onb_session:{session_token}", {"draft_name": draft.name, "phone": draft.phone_no})

		# Mock local request token
		class MockRequest:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockRequest()

		# Submitting with unconfirmed document must be rejected!
		with self.assertRaises(frappe.ValidationError):
			submit_application(json.dumps({"full_name": "Unconfirmed Test"}))

		# Confirm document -> now submission must succeed
		draft.document[0].extraction_status = "User Confirmed"
		draft.save(ignore_permissions=True)

		res = submit_application(json.dumps({"full_name": "Confirmed Test"}))
		self.assertTrue(res.get("success"))
		self.assertEqual(frappe.db.get_value("employee_details", draft.name, "emp_detail_status"), "Pending")

		# Test duplicate submission: session is burned on submit, second submit must raise PermissionError or ValidationError
		with self.assertRaises((frappe.ValidationError, frappe.PermissionError)):
			submit_application(json.dumps({"full_name": "Duplicate Test"}))

		draft.delete(ignore_permissions=True)

	# ============================================================
	# 7. SESSION TOKEN AUTHORIZATION & ISOLATION
	# ============================================================
	def test_session_token_authorization(self):
		# No token -> PermissionError
		class EmptyRequest:
			headers = {}
		frappe.local.request = EmptyRequest()

		with self.assertRaises(frappe.PermissionError):
			get_authenticated_session()

		# Expired or non-existent token -> PermissionError
		fake_token = secrets.token_urlsafe(32)
		with self.assertRaises(frappe.PermissionError):
			get_authenticated_session(fake_token)

	# ============================================================
	# 8. CONTEXT, CONFIRMATION & DISCREPANCY WORKFLOW TESTS
	# ============================================================
	def test_get_onboarding_context_merged_profile(self):
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Ramesh",
			"last_name": "Kumar",
			"candidate_name": "Ramesh Kumar",
			"phone_no": "9844444444",
			"pan_number": "ABCDE1234F",
			"aadhaar_number": "XXXX-XXXX-1238",
			"address": "42 MG Road",
			"city": "Mumbai",
			"state": "Maharashtra",
			"zip_code": 400001,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(f"onb_session:{session_token}", {"draft_name": draft.name, "phone": draft.phone_no})

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		ctx = get_onboarding_context()
		self.assertTrue(ctx.get("success"))
		self.assertEqual(ctx.get("candidate_name"), "Ramesh Kumar")
		self.assertEqual(ctx.get("pan_number"), "ABCDE1234F")
		self.assertEqual(ctx.get("aadhaar_number"), "XXXX-XXXX-1238")
		self.assertEqual(ctx.get("city"), "Mumbai")
		self.assertEqual(ctx.get("phone_no"), "9844444444")

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_confirm_document_fields_updates_parent_draft(self):
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Applicant",
			"phone_no": "9855555555",
			"address": "Temp Address",
			"zip_code": 400002,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		draft.append("document", {
			"type": "PAN",
			"extraction_status": "Extracted",
			"doc_id": "PQRST5678M",
			"extracted_data": json.dumps({"pan_id": "PQRST5678M", "name": "Sunita Patil", "dob": "15/08/1992"}),
		})
		draft.save(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(f"onb_session:{session_token}", {"draft_name": draft.name, "phone": draft.phone_no})

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		res = confirm_document_fields("PAN", json.dumps({"pan_id": "PQRST5678M", "name": "Sunita Patil", "dob": "15/08/1992"}))
		self.assertTrue(res.get("success"))

		# Parent draft must have synced candidate_name, pan_number, and date_of_birth
		reloaded = frappe.get_doc("employee_details", draft.name)
		self.assertEqual(reloaded.pan_number, "PQRST5678M")
		self.assertEqual(reloaded.candidate_name, "Sunita Patil")
		self.assertEqual(str(reloaded.date_of_birth), "1992-08-15")
		self.assertEqual(reloaded.document[0].extraction_status, "User Confirmed")

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_check_discrepancy_detection(self):
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Applicant",
			"phone_no": "9866666666",
			"address": "Temp Address",
			"zip_code": 400003,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		draft.append("document", {
			"type": "PAN",
			"extraction_status": "User Confirmed",
			"doc_id": "XYZAB9999K",
			"extracted_data": json.dumps({"name": "Amit Sharma"}),
		})
		draft.save(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(f"onb_session:{session_token}", {"draft_name": draft.name, "phone": draft.phone_no})

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		# Matching value -> no discrepancy
		res_match = check_discrepancy("full_name", "Amit Sharma")
		self.assertFalse(res_match.get("has_discrepancy"))

		# Differing value -> discrepancy flagged
		res_diff = check_discrepancy("full_name", "Amit Verma")
		self.assertTrue(res_diff.get("has_discrepancy"))
		self.assertEqual(res_diff.get("document_value"), "Amit Sharma")
		self.assertEqual(res_diff.get("candidate_value"), "Amit Verma")

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_upload_and_process_requires_auth(self):
		class EmptyReq:
			headers = {}
			files = {}
		frappe.local.request = EmptyReq()

		with self.assertRaises(frappe.PermissionError):
			upload_and_process_document()

	# ============================================================
	# 9. OCR REGRESSION TESTS
	# ============================================================
	def test_ocr_pan_candidate_character_substitutions(self):
		corr, was_corr = candidate_pan_correction("ABCDEI234F")
		self.assertEqual(corr, "ABCDE1234F")
		self.assertTrue(was_corr)

		corr, was_corr = candidate_pan_correction("ABCDE12348")
		self.assertEqual(corr, "ABCDE1234B")
		self.assertTrue(was_corr)

		corr, was_corr = candidate_pan_correction("0BCDE1234F")
		self.assertEqual(corr, "OBCDE1234F")
		self.assertTrue(was_corr)

		sample_text = "INCOME TAX DEPARTMENT\nABCDEI234F\nName: VIKRAM MALHOTRA\nFather: RAJESH MALHOTRA"
		ok, ext, reason = evaluate_pan_extraction(sample_text)
		self.assertTrue(ok)
		self.assertEqual(ext["pan_id"], "ABCDE1234F")
		self.assertEqual(ext["fields_meta"]["pan_id"]["status"], "uncertain")
		self.assertIn("pan_id", ext["uncertain_fields"])

	def test_ocr_valid_pan_candidate_without_expected_card_label(self):
		sample_text = "Permanent Account Number Card\nABCDE1234F\nROHIT SHARMA\nFather's Name\nRAMESH SHARMA"
		ok, ext, reason = evaluate_pan_extraction(sample_text)
		self.assertTrue(ok, "PAN should be extracted even if top agency header is missing")
		self.assertEqual(ext["pan_id"], "ABCDE1234F")
		self.assertEqual(ext["name"], "ROHIT SHARMA")

	def test_ocr_unrelated_image_rejection(self):
		unrelated_text = "STAR COFFEE SHOP\nOrder #421\n1x Cappuccino $4.50\nTotal: $4.50\nThank you for visiting!"
		ok_pan, ext_pan, reason_pan = evaluate_pan_extraction(unrelated_text)
		self.assertFalse(ok_pan)
		self.assertIn("not appear to be an Income Tax PAN Card", reason_pan)

		ok_aadhaar, ext_aadhaar, reason_aadhaar = evaluate_aadhaar_extraction(unrelated_text)
		self.assertFalse(ok_aadhaar)
		self.assertIn("not appear to be a Government of India Aadhaar Card", reason_aadhaar)

	def test_ocr_pan_recognized_but_partial_fields(self):
		sample_text = "INCOME TAX DEPARTMENT\nGOVT OF INDIA\nName: SUNIL GUPTA\nDate of Birth: 12/04/1988"
		ok, ext, reason = evaluate_pan_extraction(sample_text)
		self.assertFalse(ok)
		self.assertIn("PAN card detected, but the PAN number could not be read clearly", reason)
		self.assertNotIn("Image does not appear to be an Income Tax PAN Card", reason)
		self.assertEqual(ext["name"], "SUNIL GUPTA")
		self.assertEqual(ext["dob"], "12/04/1988")

	def test_ocr_garbled_aadhaar_name_flagged(self):
		sample_text = "GOVERNMENT OF INDIA\npre ATIOUSFND eal\nDOB: 01/01/1995\nMALE\nXXXX-XXXX-4168"
		ok, ext, reason = evaluate_aadhaar_extraction(sample_text)
		self.assertTrue(ok)
		self.assertEqual(ext["fields_meta"]["name"]["status"], "uncertain")
		self.assertIn("name", ext["uncertain_fields"])
		self.assertTrue(ext["is_uncertain"])

	def test_ocr_masked_aadhaar_privacy_invariants(self):
		unmasked_synthetic = "209845761238"
		sample_text = f"GOVERNMENT OF INDIA\nAnita Desai\nDOB: 10/10/1990\nFEMALE\n{unmasked_synthetic}"
		ok, ext, reason = evaluate_aadhaar_extraction(sample_text)
		self.assertTrue(ok)
		self.assertEqual(ext["aadhaar_full"], unmasked_synthetic)
		self.assertEqual(ext["aadhaar_masked"], "XXXX-XXXX-1238")

		redacted = redact_aadhaar_sequences(sample_text)
		self.assertNotIn(unmasked_synthetic, redacted)
		self.assertIn("[AADHAAR REDACTED]", redacted)

	def test_ocr_missing_and_invalid_dob(self):
		dob, status = parse_and_validate_dob("Text with no date of birth")
		self.assertIsNone(dob)
		self.assertEqual(status, "missing")

		dob, status = parse_and_validate_dob("DOB: 35/15/2020")
		self.assertIsNone(dob)
		self.assertEqual(status, "invalid")

		dob, status = parse_and_validate_dob("DOB: 15/08/1995")
		self.assertEqual(dob, "15/08/1995")
		self.assertEqual(status, "extracted")

	def test_ocr_user_correction_and_confirmation(self):
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Applicant",
			"phone_no": "9877777777",
			"address": "Sample Address",
			"zip_code": 400004,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		extracted_payload = {
			"pan_id": "ABCDE1234F",
			"name": "NEHA SHAH",
			"dob": None,
			"is_uncertain": True,
			"uncertain_fields": ["dob"],
			"raw_extracted": {"pan_id": "ABCDE1234F", "name": "NEHA SHAH", "dob": None}
		}
		draft.append("document", {
			"type": "PAN",
			"extraction_status": "Extracted",
			"doc_id": "ABCDE1234F",
			"extracted_data": json.dumps(extracted_payload)
		})
		draft.save(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(f"onb_session:{session_token}", {"draft_name": draft.name, "phone": draft.phone_no})

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		corrected_payload = {
			"pan_id": "ABCDE1234F",
			"name": "NEHA SHAH",
			"dob": "12/06/1993"
		}
		res = confirm_document_fields("PAN", json.dumps(corrected_payload))
		self.assertTrue(res.get("success"))

		reloaded = frappe.get_doc("employee_details", draft.name)
		self.assertEqual(reloaded.document[0].extraction_status, "User Confirmed")
		doc_data = json.loads(reloaded.document[0].extracted_data)
		self.assertEqual(doc_data["dob"], "12/06/1993")
		self.assertIn("raw_extracted", doc_data)
		self.assertIsNone(doc_data["raw_extracted"]["dob"])

		self.assertEqual(str(reloaded.date_of_birth), "1993-06-12")
		self.assertEqual(reloaded.pan_number, "ABCDE1234F")

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_ocr_image_preprocessing_and_rotation(self):
		import io
		from PIL import Image, ImageDraw

		small_img = Image.new("RGB", (300, 300), color="white")
		buf = io.BytesIO()
		small_img.save(buf, format="JPEG")
		small_bytes = buf.getvalue()

		with self.assertRaises(frappe.ValidationError):
			validate_and_decode_upload(small_bytes, "small.jpg")

		large_img = Image.new("RGB", (800, 600), color="white")
		draw = ImageDraw.Draw(large_img)
		draw.text((50, 50), "INCOME TAX DEPARTMENT", fill="black")
		draw.text((50, 100), "PERMANENT ACCOUNT NUMBER CARD", fill="black")
		draw.text((50, 150), "ABCDE1234F", fill="black")
		draw.text((50, 200), "FATHERS NAME", fill="black")

		rotated = large_img.rotate(90, expand=True)
		arr = np.array(rotated)

		text, conf = run_multi_rotation_ocr(arr, doc_type="PAN")
		self.assertTrue("INCOME" in text.upper() or "ABCDE1234F" in text.upper())

	# ============================================================
	# 10. SESSION AUTHORIZATION & CONFIRMATION REGRESSION TESTS
	# ============================================================
	def test_valid_session_can_retrieve_onboarding_context(self):
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Rohan",
			"last_name": "Mehta",
			"phone_no": "9876599991",
			"address": "404 Ocean View, Bandra",
			"zip_code": 400050,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(
			f"onb_session:{session_token}",
			{"draft_name": draft.name, "phone": draft.phone_no},
			expires_in_sec=7200
		)

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		ctx = get_onboarding_context()
		self.assertTrue(ctx.get("success"))
		self.assertEqual(ctx.get("draft_name"), draft.name)
		self.assertEqual(ctx.get("first_name"), "Rohan")
		self.assertEqual(ctx.get("phone_no"), "9876599991")

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_missing_expired_and_invalid_session_rejected(self):
		class EmptyReq:
			headers = {}
		frappe.local.request = EmptyReq()

		# 1. Missing token -> 403 / PermissionError
		with self.assertRaises(frappe.PermissionError):
			get_onboarding_context()

		# 2. Expired / non-existent token in Redis
		class ExpiredReq:
			headers = {"X-Onboarding-Token": "non_existent_token_12345"}
		frappe.local.request = ExpiredReq()

		with self.assertRaises(frappe.PermissionError):
			get_onboarding_context()

		# 3. Valid token format but underlying draft was deleted
		orphan_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(
			f"onb_session:{orphan_token}",
			{"draft_name": "EMP-NONEXISTENT-9999", "phone": "9876599992"},
			expires_in_sec=7200
		)
		class OrphanReq:
			headers = {"X-Onboarding-Token": orphan_token}
		frappe.local.request = OrphanReq()

		with self.assertRaises(frappe.PermissionError):
			get_onboarding_context()

		frappe.cache.delete_value(f"onb_session:{orphan_token}")

	def test_valid_extracted_document_can_be_confirmed_with_dict_and_str(self):
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Candidate",
			"phone_no": "9876599993",
			"address": "Sample Address",
			"zip_code": 400001,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		draft.append("document", {
			"type": "PAN",
			"extraction_status": "Extracted",
			"doc_id": "ABCDE1234F",
			"extracted_data": json.dumps({"pan_id": "ABCDE1234F", "name": "PRIYA NAIR", "dob": "15/07/1992"})
		})
		draft.save(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(
			f"onb_session:{session_token}",
			{"draft_name": draft.name, "phone": draft.phone_no},
			expires_in_sec=7200
		)

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		# Confirm using dict payload
		dict_payload = {
			"pan_id": "ABCDE1234F",
			"name": "PRIYA NAIR",
			"dob": "15/07/1992"
		}
		res_dict = confirm_document_fields("PAN", dict_payload)
		self.assertTrue(res_dict.get("success"))

		reloaded = frappe.get_doc("employee_details", draft.name)
		self.assertEqual(reloaded.document[0].extraction_status, "User Confirmed")
		self.assertEqual(reloaded.pan_number, "ABCDE1234F")
		self.assertEqual(str(reloaded.date_of_birth), "1992-07-15")

		# Confirm using string (JSON) payload
		str_payload = json.dumps({
			"pan_id": "ABCDE1234F",
			"name": "PRIYA NAIR",
			"dob": "15/07/1992"
		})
		res_str = confirm_document_fields("PAN", str_payload)
		self.assertTrue(res_str.get("success"))

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_unauthorized_session_cannot_confirm_other_document(self):
		# Draft A (belonging to Candidate A)
		draft_a = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Candidate A",
			"phone_no": "9876599994",
			"address": "Street A",
			"zip_code": 400001,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		draft_a.append("document", {
			"type": "PAN",
			"extraction_status": "Extracted",
			"doc_id": "ABCDE1234F",
			"extracted_data": json.dumps({"pan_id": "ABCDE1234F", "name": "CANDIDATE A"})
		})
		draft_a.save(ignore_permissions=True)

		# Draft B (belonging to Candidate B)
		draft_b = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Candidate B",
			"phone_no": "9876599995",
			"address": "Street B",
			"zip_code": 400002,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		# Session B is authenticated only for Draft B
		session_b = secrets.token_urlsafe(32)
		frappe.cache.set_value(
			f"onb_session:{session_b}",
			{"draft_name": draft_b.name, "phone": draft_b.phone_no},
			expires_in_sec=7200
		)

		class MockReqB:
			headers = {"X-Onboarding-Token": session_b}
		frappe.local.request = MockReqB()

		# Candidate B attempting to confirm PAN when Draft B has no PAN document uploaded
		with self.assertRaises(frappe.DoesNotExistError):
			confirm_document_fields("PAN", {"pan_id": "ABCDE1234F", "name": "CANDIDATE A"})

		# Verify Draft A's PAN was not altered
		reloaded_a = frappe.get_doc("employee_details", draft_a.name)
		self.assertEqual(reloaded_a.document[0].extraction_status, "Extracted")

		draft_a.delete(ignore_permissions=True)
		draft_b.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_b}")

	def test_invalid_document_states_and_fields_rejected(self):
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Candidate",
			"phone_no": "9876599996",
			"address": "Street C",
			"zip_code": 400003,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		# Document in Pending status
		draft.append("document", {
			"type": "PAN",
			"extraction_status": "Pending",
		})
		# Document in Needs Re-upload status
		draft.append("document", {
			"type": "Aadhaar",
			"extraction_status": "Needs Re-upload",
			"failure_reason": "Blurry image",
		})
		draft.save(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(
			f"onb_session:{session_token}",
			{"draft_name": draft.name, "phone": draft.phone_no},
			expires_in_sec=7200
		)

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		# 1. Pending document cannot be confirmed
		with self.assertRaises(frappe.ValidationError):
			confirm_document_fields("PAN", {"pan_id": "ABCDE1234F"})

		# 2. Needs Re-upload document cannot be confirmed
		with self.assertRaises(frappe.ValidationError):
			confirm_document_fields("Aadhaar", {"aadhaar_masked": "XXXX-XXXX-1234"})

		# Update PAN to Extracted to test field validation
		draft.document[0].extraction_status = "Extracted"
		draft.document[0].extracted_data = json.dumps({"pan_id": "ABCDE1234F", "name": "TEST"})
		draft.save(ignore_permissions=True)

		# 3. Invalid PAN syntax (e.g. 12345ABCDE) rejected
		with self.assertRaises(frappe.ValidationError):
			confirm_document_fields("PAN", {"pan_id": "12345ABCDE"})

		# 4. Invalid DOB format (e.g. 99/99/9999) rejected
		with self.assertRaises(frappe.ValidationError):
			confirm_document_fields("PAN", {"pan_id": "ABCDE1234F", "dob": "99/99/9999"})

		# Update Aadhaar to Extracted
		draft.document[1].extraction_status = "Extracted"
		draft.document[1].extracted_data = json.dumps({"aadhaar_masked": "XXXX-XXXX-1234"})
		draft.save(ignore_permissions=True)

		# 5. Invalid Aadhaar format (e.g. 123) rejected
		with self.assertRaises(frappe.ValidationError):
			confirm_document_fields("Aadhaar", {"aadhaar_masked": "123"})

		# 6. Invalid Gender value rejected
		with self.assertRaises(frappe.ValidationError):
			confirm_document_fields("Aadhaar", {"aadhaar_masked": "XXXX-XXXX-1234", "gender": "Alien"})

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_duplicate_confirmation_requests_handled_safely(self):
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Candidate",
			"phone_no": "9876599997",
			"address": "Street D",
			"zip_code": 400004,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		draft.append("document", {
			"type": "PAN",
			"extraction_status": "Extracted",
			"doc_id": "ABCDE1234F",
			"extracted_data": json.dumps({"pan_id": "ABCDE1234F", "name": "MANISH JOSHI"})
		})
		draft.save(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(
			f"onb_session:{session_token}",
			{"draft_name": draft.name, "phone": draft.phone_no},
			expires_in_sec=7200
		)

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		# First confirmation succeeds
		res1 = confirm_document_fields("PAN", {"pan_id": "ABCDE1234F", "name": "MANISH JOSHI"})
		self.assertTrue(res1.get("success"))

		# Second (duplicate) confirmation call succeeds idempotently without error
		res2 = confirm_document_fields("PAN", {"pan_id": "ABCDE1234F", "name": "MANISH JOSHI"})
		self.assertTrue(res2.get("success"))

		reloaded = frappe.get_doc("employee_details", draft.name)
		self.assertEqual(reloaded.document[0].extraction_status, "User Confirmed")

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_confirm_document_with_iso_dob_and_placeholder_handling(self):
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Candidate",
			"phone_no": "9876599996",
			"address": "Street E",
			"zip_code": 400005,
			"emp_detail_status": "Pending",
		}).insert(ignore_permissions=True)

		draft.append("document", {
			"type": "PAN",
			"extraction_status": "Extracted",
			"doc_id": "ABCDE1234F",
			"extracted_data": json.dumps({"pan_id": "ABCDE1234F", "name": "[Not Detected]", "dob": "[Not Detected]"})
		})
		draft.save(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(
			f"onb_session:{session_token}",
			{"draft_name": draft.name, "phone": draft.phone_no},
			expires_in_sec=7200
		)

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		# Confirm with ISO date format YYYY-MM-DD and ignore [Not Detected] placeholder name
		res = confirm_document_fields("PAN", {
			"pan_id": "ABCDE1234F",
			"name": "[Not Detected]",
			"dob": "1992-08-25"
		})
		self.assertTrue(res.get("success"))

		reloaded = frappe.get_doc("employee_details", draft.name)
		self.assertEqual(str(reloaded.date_of_birth), "1992-08-25")
		self.assertEqual(reloaded.pan_number, "ABCDE1234F")
		self.assertEqual(reloaded.first_name, "Candidate")

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_complete_otp_upload_ocr_confirm_context_flow(self):
		import io
		from PIL import Image, ImageDraw

		frappe.conf.developer_mode = 1
		test_phone = "9876599998"
		frappe.cache.delete_value(f"onb_otp:{test_phone}")
		frappe.cache.delete_value(f"onb_lock:{test_phone}")
		frappe.cache.delete_value(f"onb_rl:phone:{test_phone}")
		frappe.cache.delete_value("onb_rl:ip:127.0.0.1")

		# 1. Send OTP
		res_send = send_otp(test_phone)
		self.assertTrue(res_send.get("success"))

		# 2. Verify OTP -> get session_token & draft_name
		res_verify = verify_otp(test_phone, DEV_FIXED_OTP)
		self.assertTrue(res_verify.get("success"))
		session_token = res_verify["session_token"]
		draft_name = res_verify["draft_name"]

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
			files = {}
			host = "localhost:8001"
		frappe.local.request = MockReq()

		# 3. Retrieve onboarding context before documents
		ctx_pre = get_onboarding_context()
		self.assertTrue(ctx_pre.get("success"))
		self.assertEqual(ctx_pre.get("draft_name"), draft_name)

		# 4. Synthesize valid PAN image
		pan_img = Image.new("RGB", (800, 500), color="white")
		draw = ImageDraw.Draw(pan_img)
		draw.text((40, 40), "INCOME TAX DEPARTMENT", fill="black")
		draw.text((40, 80), "PERMANENT ACCOUNT NUMBER CARD", fill="black")
		draw.text((40, 140), "KAPIL DEV", fill="black")
		draw.text((40, 180), "FATHER'S NAME", fill="black")
		draw.text((40, 240), "ABCDE1234F", fill="black")
		draw.text((40, 300), "06/01/1959", fill="black")

		buf = io.BytesIO()
		pan_img.save(buf, format="JPEG")
		raw_bytes = buf.getvalue()

		class MockFile:
			filename = "pan.jpg"
			def read(self):
				return raw_bytes

		frappe.local.request.files = {"file": MockFile()}
		frappe.local.form_dict = frappe._dict({"doc_type": "PAN"})

		# Upload & OCR
		res_upload = upload_and_process_document()
		self.assertTrue(res_upload.get("success"))
		self.assertEqual(res_upload.get("extraction_status"), "Extracted")
		self.assertEqual(res_upload.get("extracted_data", {}).get("pan_id"), "ABCDE1234F")

		# 5. Confirm document fields with dict payload
		confirmed_payload = {
			"pan_id": "ABCDE1234F",
			"name": "KAPIL DEV",
			"dob": "06/01/1959"
		}
		res_confirm = confirm_document_fields("PAN", confirmed_payload)
		self.assertTrue(res_confirm.get("success"))
		self.assertEqual(res_confirm.get("status"), "User Confirmed")

		# 6. Final context retrieval verifies confirmed state & synced profile
		ctx_post = get_onboarding_context()
		self.assertTrue(ctx_post.get("success"))
		self.assertEqual(ctx_post.get("pan_number"), "ABCDE1234F")
		self.assertEqual(ctx_post.get("date_of_birth"), "1959-01-06")
		pan_doc_row = next(d for d in ctx_post["documents"] if d["type"] == "PAN")
		self.assertEqual(pan_doc_row["extraction_status"], "User Confirmed")

		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_submit_application_prunes_phantom_rows_and_succeeds(self):
		"""
		Verifies that submit_application safely prunes phantom child rows
		(unattached rows without file or doc_id) and transitions status to 'Submitted'.
		"""
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"first_name": "Applicant",
			"emp_detail_status": "Pending",
			"phone_no": "9877777777",
			"address": "42 Test Lane",
			"zip_code": 400001,
		}).insert(ignore_permissions=True)

		# Row 1: Phantom unattached row (e.g. from an abandoned attempt)
		draft.append("document", {
			"type": "Aadhaar card ",
			"extraction_status": "Pending",
			"doc": None,
			"doc_id": None,
			"extracted_data": None,
		})
		# Row 2: Valid confirmed Aadhaar
		draft.append("document", {
			"type": "Aadhaar",
			"extraction_status": "User Confirmed",
			"doc": "/private/files/test_aadhaar.jpg",
			"doc_id": "XXXX-XXXX-9999",
			"extracted_data": json.dumps({"aadhaar_masked": "XXXX-XXXX-9999", "name": "TEST CANDIDATE"}),
		})
		# Row 3: Valid confirmed PAN
		draft.append("document", {
			"type": "PAN",
			"extraction_status": "User Confirmed",
			"doc": "/private/files/test_pan.jpg",
			"doc_id": "ABCDE9999F",
			"extracted_data": json.dumps({"pan_id": "ABCDE9999F", "name": "TEST CANDIDATE"}),
		})
		draft.save(ignore_permissions=True)

		# Session token
		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(f"onb_session:{session_token}", {"draft_name": draft.name, "phone": draft.phone_no})

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		# Submission must succeed without 417
		payload = json.dumps({
			"full_name": "Test Candidate",
			"date_of_birth": "15/08/1990",
			"gender": "male",
			"selected_language": "mr",
		})
		res = submit_application(payload)
		self.assertTrue(res.get("success"))
		self.assertEqual(res.get("employee_id"), draft.name)

		# Reload and verify persistence
		updated = frappe.get_doc("employee_details", draft.name)
		self.assertEqual(updated.emp_detail_status, "Pending")
		self.assertEqual(updated.candidate_name, "Test Candidate")
		self.assertEqual(str(updated.date_of_birth), "1990-08-15")
		self.assertEqual(updated.selected_language, "mr")

		# Phantom row was pruned, only 2 valid documents remain
		self.assertEqual(len(updated.document), 2)
		doc_types = [d.type for d in updated.document]
		self.assertIn("Aadhaar", doc_types)
		self.assertIn("PAN", doc_types)

		frappe.delete_doc("employee_details", draft.name, ignore_permissions=True, force=True)

	def test_submit_application_with_dict_payload_and_typing_validations(self):
		"""
		Verifies submit_application handles dict payload directly (as sent by frontend JSON.stringify({ payload: ... }))
		without raising FrappeTypeError or HTTP 417 in Frappe v17 typing validations.
		"""
		from frappe.utils.typing_validations import transform_parameter_types

		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"candidate_name": "Avdhoot Sudhir Hande",
			"first_name": "Avdhoot",
			"emp_detail_status": "Pending",
			"phone_no": "9888888888",
			"address": "Pune, Maharashtra",
			"zip_code": 411001,
		}).insert(ignore_permissions=True)

		draft.append("document", {
			"type": "Aadhaar",
			"extraction_status": "User Confirmed",
			"doc": "/private/files/test_aadhaar.jpg",
			"doc_id": "XXXX-XXXX-4168",
			"extracted_data": json.dumps({"aadhaar_masked": "XXXX-XXXX-4168", "name": "Avdhoot Sudhir Hande"}),
		})
		draft.append("document", {
			"type": "PAN",
			"extraction_status": "User Confirmed",
			"doc": "/private/files/test_pan.jpg",
			"doc_id": "BSYPH2043H",
			"extracted_data": json.dumps({"pan_id": "BSYPH2043H", "name": "Avdhoot Sudhir Hande"}),
		})
		draft.save(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(f"onb_session:{session_token}", {"draft_name": draft.name, "phone": draft.phone_no})

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		# Dictionary payload matching exact frontend JSON payload
		dict_payload = {
			"emergency_contact": "8879191906",
			"discrepancies": [],
			"selected_language": "mr"
		}

		# Verify typing_validations does not raise FrappeTypeError
		args, kwargs = transform_parameter_types(submit_application, (), {"payload": dict_payload}, True)
		res = submit_application(*args, **kwargs)

		self.assertTrue(res.get("success"))
		self.assertEqual(res.get("employee_id"), draft.name)

		updated = frappe.get_doc("employee_details", draft.name)
		self.assertEqual(updated.emp_detail_status, "Pending")
		self.assertEqual(updated.emergency_contact, "8879191906")
		self.assertEqual(updated.selected_language, "mr")

		# Token should be burned
		self.assertIsNone(frappe.cache.get_value(f"onb_session:{session_token}"))

		frappe.delete_doc("employee_details", draft.name, ignore_permissions=True, force=True)

	def test_full_aadhaar_retained_in_db_and_masked_in_client_response(self):
		"""
		Verifies that unmasked 12-digit Aadhaar number is retained in database (parent and child records),
		while client-facing responses and candidate portal views receive masked representations.
		"""
		phone = "9811122233"
		otp = "123456"
		frappe.cache.set_value(f"onb_otp:{phone}", {
			"hmac": compute_otp_hmac(phone, otp),
			"is_dev": True,
			"attempts": 0,
		}, expires_in_sec=300)

		res_auth = verify_otp(phone=phone, otp=otp, language="en")
		draft_name = res_auth["draft_name"]
		session_token = res_auth["session_token"]

		# Synthesize image with 12-digit valid Aadhaar number
		from PIL import Image, ImageDraw
		import io
		aadhaar_img = Image.new("RGB", (800, 600), color="white")
		draw = ImageDraw.Draw(aadhaar_img)
		draw.text((40, 40), "GOVERNMENT OF INDIA", fill="black")
		draw.text((40, 80), "Avdhoot Sudhir Hande", fill="black")
		draw.text((40, 120), "DOB : 03/03/2005", fill="black")
		draw.text((40, 160), "Male", fill="black")
		draw.text((40, 220), "6856 9636 4168", fill="black")

		buf = io.BytesIO()
		aadhaar_img.save(buf, format="JPEG")
		raw_bytes = buf.getvalue()

		class MockFile:
			filename = "aadhaar.jpg"
			def read(self):
				return raw_bytes

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
			files = {"file": MockFile()}
			host = "localhost:8001"
		frappe.local.request = MockReq()
		frappe.local.form_dict = frappe._dict({"doc_type": "Aadhaar"})

		res_upload = upload_and_process_document()
		self.assertTrue(res_upload.get("success"))
		self.assertEqual(res_upload.get("extraction_status"), "Extracted")

		# Client response must be masked for privacy
		self.assertEqual(res_upload.get("doc_id"), "XXXX-XXXX-4168")

		# MariaDB parent and child doc must store complete 12-digit number
		draft_db = frappe.get_doc("employee_details", draft_name)
		self.assertEqual(draft_db.aadhaar_number, "685696364168")
		child_aadhaar = next(d for d in draft_db.document if d.type == "Aadhaar")
		self.assertEqual(child_aadhaar.doc_id, "685696364168")

		# Context retrieval by candidate must return masked representation
		ctx = get_onboarding_context()
		self.assertEqual(ctx.get("aadhaar_number"), "XXXX-XXXX-4168")
		ctx_doc = next(d for d in ctx["documents"] if d["type"] == "Aadhaar")
		self.assertEqual(ctx_doc["doc_id"], "XXXX-XXXX-4168")

		# Confirmation with masked payload preserves the 12-digit number in MariaDB
		res_confirm = confirm_document_fields("Aadhaar", {
			"aadhaar_masked": "XXXX-XXXX-4168",
			"name": "Avdhoot Sudhir Hande",
			"dob": "03/03/2005",
			"gender": "male"
		})
		self.assertTrue(res_confirm.get("success"))
		self.assertEqual(res_confirm.get("doc_id"), "XXXX-XXXX-4168")

		draft_reloaded = frappe.get_doc("employee_details", draft_name)
		self.assertEqual(draft_reloaded.aadhaar_number, "685696364168")

		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_onboarding_questionnaire_ocr_first_logic(self):
		"""
		Verifies OCR-first questionnaire logic:
		- Confirmed OCR fields (name, DOB, gender, Aadhaar) are dynamically skipped.
		- Missing employee details (address, city, state, zip_code, emergency_contact, email_id)
		  are requested in candidate's selected language.
		"""
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"candidate_name": "Rohan Deshmukh",
			"first_name": "Rohan",
			"last_name": "Deshmukh",
			"date_of_birth": "1995-05-12",
			"gender": "male",
			"emp_detail_status": "Pending",
			"phone_no": "9812345678",
			"selected_language": "mr",
		})
		draft.flags.ignore_mandatory = True
		draft.insert(ignore_permissions=True)

		draft.append("document", {
			"type": "Aadhaar",
			"extraction_status": "User Confirmed",
			"doc": "/private/files/test_aadhaar.jpg",
			"doc_id": "685696364168",
		})
		draft.flags.ignore_mandatory = True
		draft.save(ignore_permissions=True)

		session_token = secrets.token_urlsafe(32)
		frappe.cache.set_value(f"onb_session:{session_token}", {"draft_name": draft.name, "phone": draft.phone_no})

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		res_q = get_questions(language="mr")
		self.assertTrue(res_q.get("success"))
		questions = res_q.get("questions", [])

		field_names = [q["field_name"] for q in questions]

		# OCR confirmed fields MUST be skipped
		self.assertNotIn("full_name", field_names)
		self.assertNotIn("date_of_birth", field_names)
		self.assertNotIn("gender", field_names)
		self.assertNotIn("aadhaar_document", field_names)

		# Missing fields MUST be asked
		self.assertIn("address", field_names)
		self.assertIn("city", field_names)
		self.assertIn("state", field_names)
		self.assertIn("zip_code", field_names)
		self.assertIn("emergency_contact", field_names)
		self.assertIn("email_id", field_names)

		# Prompts must be in Marathi
		addr_q = next(q for q in questions if q["field_name"] == "address")
		self.assertIn("पत्ता", addr_q["prompt"])

		# Submit application with answers
		submit_payload = {
			"address": "Shivaji Nagar",
			"city": "Pune",
			"state": "Maharashtra",
			"zip_code": 411005,
			"emergency_contact": "9899998888",
			"email_id": "rohan@example.com",
			"selected_language": "mr",
			"discrepancies": []
		}
		res_submit = submit_application(submit_payload)
		self.assertTrue(res_submit.get("success"))

		updated = frappe.get_doc("employee_details", draft.name)
		self.assertEqual(updated.emp_detail_status, "Pending")
		self.assertEqual(updated.address, "Shivaji Nagar")
		self.assertEqual(updated.city, "Pune")
		self.assertEqual(updated.state, "Maharashtra")
		self.assertEqual(updated.zip_code, 411005)
		self.assertEqual(updated.emergency_contact, "9899998888")
		self.assertEqual(updated.email_id, "rohan@example.com")
		self.assertEqual(updated.aadhaar_number, "685696364168")

		frappe.delete_doc("employee_details", draft.name, ignore_permissions=True, force=True)

	def test_pan_extraction_includes_father_name(self):
		"""
		Verifies evaluate_pan_extraction successfully extracts Father's Name from PAN card OCR text.
		"""
		sample_pan_text = """
		INCOME TAX DEPARTMENT
		GOVT. OF INDIA
		Permanent Account Number Card
		BSYPH2043H
		AVDHOOT SUDHIR HANDE
		Father's Name
		SUDHIR VASANT HANDE
		03/03/2005
		Signature
		"""
		ok, extracted, msg = evaluate_pan_extraction(sample_pan_text)
		self.assertTrue(ok)
		self.assertEqual(extracted.get("pan_id"), "BSYPH2043H")
		self.assertEqual(extracted.get("name"), "AVDHOOT SUDHIR HANDE")
		self.assertEqual(extracted.get("father_name"), "SUDHIR VASANT HANDE")
		self.assertEqual(extracted["fields_meta"]["father_name"]["status"], "extracted")

	def test_language_persistence_and_update(self):
		"""
		Verifies language is passed during OTP verification and updated via update_language API.
		"""
		phone = "9822222222"
		otp = "123456"

		# Seed dev OTP
		frappe.cache.set_value(f"onb_otp:{phone}", {
			"hmac": compute_otp_hmac(phone, otp),
			"is_dev": True,
			"attempts": 0,
		}, expires_in_sec=300)

		# Verify OTP with Marathi
		res_auth = verify_otp(phone=phone, otp=otp, language="mr")
		self.assertTrue(res_auth.get("success"))
		draft_name = res_auth["draft_name"]
		session_token = res_auth["session_token"]

		self.assertEqual(frappe.db.get_value("employee_details", draft_name, "selected_language"), "mr")

		# Update language to Gujarati
		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		res_lang = update_language(language="gu")
		self.assertTrue(res_lang.get("success"))
		self.assertEqual(frappe.db.get_value("employee_details", draft_name, "selected_language"), "gu")

		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_pan_extraction_with_noisy_devanagari_and_symbols(self):
		"""
		Verifies evaluate_pan_extraction extracts exact PAN card name, father's name,
		and DOB when interspersed with Marathi/Devanagari OCR misread artifacts.
		"""
		noisy_ocr = """
		INCOME TAX DEPARTMENT
		GOVT. OF INDIA
		Permanent Account Number Card
		P= Gl rn,
		BSYPH2043H
		ei
		ne
		Vy
		e
		s?
		“WA / Name
		sete
		Ba!
		AVDHOOT SUDHIR HANDE
		So Eon fe
		f
		AG
		RL
		ay
		far er ara) Father's Name
		es
		ie
		SUDHIR VASANT HANDE |
		any
		be,
		Date of Birth
		ene
		Ae —
		03/03/2005
		ERIE ! Signature
		"""
		ok, extracted, msg = evaluate_pan_extraction(noisy_ocr)
		self.assertTrue(ok)
		self.assertEqual(extracted.get("pan_id"), "BSYPH2043H")
		self.assertEqual(extracted.get("name"), "AVDHOOT SUDHIR HANDE")
		self.assertEqual(extracted.get("father_name"), "SUDHIR VASANT HANDE")
		self.assertEqual(extracted.get("dob"), "03/03/2005")
		self.assertFalse(extracted.get("is_uncertain"))
		self.assertEqual(len(extracted.get("uncertain_fields")), 0)

	def test_pan_extraction_rejects_header_noise_and_cleans_trailing_artifacts(self):
		"""
		Verifies evaluate_pan_extraction rejects header noise like ': DERG AL ETS' and
		cleans trailing hologram/stamp artifacts like 'it eee ey,' or 'tt \\'' on name lines.
		Regression test based on real EMP-00041 mobile scan.
		"""
		emp_41_raw = """
		A \\ er »
		INCOME TAX DEPARTMENT. G&S GOVT. OF INDIA
		: DERG AL ETS
		ec Rue Rat Be STS Care 3
		Permanent AccountNumberCard = s2rsrun soy ei
		ees eet eat”? he
		=. BSVPH2043H oe el
		ava / Name a petey 28 “That: nk
		AVDHOOT SUDHIR HANDE it eee ey,
		Soe ORS eS
		ftrat @T ATA / Father's Name DP o Pe rAS 8 Sack
		SUDHIR VASANT HANDE tt ‘
		— a 23062023
		Date of Birth
		03/03/2005 : a RNA / Signature
		Se Pere
		WS INCOME TAX DEPARTMENT "i GC RRS
		"""
		ok, extracted, msg = evaluate_pan_extraction(emp_41_raw)
		self.assertTrue(ok)
		self.assertEqual(extracted.get("pan_id"), "BSVPH2043H")
		self.assertEqual(extracted.get("name"), "AVDHOOT SUDHIR HANDE")
		self.assertNotEqual(extracted.get("name"), "DERG AL ETS")
		self.assertEqual(extracted.get("father_name"), "SUDHIR VASANT HANDE")
		self.assertEqual(extracted.get("dob"), "03/03/2005")
		self.assertEqual(extracted["fields_meta"]["name"]["status"], "extracted")
		self.assertEqual(extracted["fields_meta"]["dob"]["status"], "extracted")

	def test_concurrent_uploads_do_not_fail_or_overwrite(self):
		"""
		Verifies that when PAN and Aadhaar are uploaded in close succession or concurrently,
		both child records are persisted cleanly without TimestampMismatchError or overwriting.
		"""
		phone = "9844444444"
		otp = "123456"
		frappe.cache.set_value(f"onb_otp:{phone}", {
			"hmac": compute_otp_hmac(phone, otp),
			"is_dev": True,
			"attempts": 0,
		}, expires_in_sec=300)

		res_auth = verify_otp(phone=phone, otp=otp, language="en")
		draft_name = res_auth["draft_name"]
		session_token = res_auth["session_token"]

		# Generate synthetic document image bytes
		import cv2
		import numpy as np
		img_arr = np.full((600, 800, 3), 255, dtype=np.uint8)
		_, enc = cv2.imencode(".jpg", img_arr)
		fake_bytes = enc.tobytes()

		class DummyUploadedFile:
			def __init__(self, filename, content):
				self.filename = filename
				self.content = content
			def read(self):
				return self.content

		# Upload Aadhaar
		class MockReq1:
			headers = {"X-Onboarding-Token": session_token}
			files = {"file": DummyUploadedFile("aadhaar_test.jpg", fake_bytes)}
			host = "localhost:8001"
		frappe.local.request = MockReq1()
		frappe.local.form_dict = frappe._dict({"doc_type": "Aadhaar"})

		res1 = upload_and_process_document()
		self.assertTrue(res1.get("success"))

		# Upload PAN
		class MockReq2:
			headers = {"X-Onboarding-Token": session_token}
			files = {"file": DummyUploadedFile("pan_test.jpg", fake_bytes)}
			host = "localhost:8001"
		frappe.local.request = MockReq2()
		frappe.local.form_dict = frappe._dict({"doc_type": "PAN"})

		res2 = upload_and_process_document()
		self.assertTrue(res2.get("success"))

		# Verify both child rows exist
		parent = frappe.get_doc("employee_details", draft_name)
		doc_types = [d.type for d in parent.document]
		self.assertIn("Aadhaar", doc_types)
		self.assertIn("PAN", doc_types)

		# Clean up
		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_onboarding_web_page_exists_and_renders(self):
		from werkzeug.test import EnvironBuilder
		from werkzeug.wrappers import Request
		from frappe.website.path_resolver import PathResolver

		frappe.local.request = Request(EnvironBuilder(path="/onboarding", method="GET").get_environ())
		self.assertTrue(frappe.db.exists("Web Page", "onboarding"), "Web Page 'onboarding' must exist in Desk")
		page = frappe.get_doc("Web Page", "onboarding")
		self.assertEqual(page.route, "onboarding")
		self.assertEqual(page.published, 1)

		endpoint, renderer = PathResolver("onboarding").resolve()
		self.assertEqual(endpoint, "onboarding")
		self.assertEqual(renderer.__class__.__name__, "DocumentPage")
		resp = renderer.render()
		html = resp.get_data(as_text=True) if hasattr(resp, "get_data") else resp.data.decode("utf-8")
		self.assertIn("portal-brand", html)
		self.assertIn("stageLanguage", html)
		self.assertIn("stageDocuments", html)

	def test_indic_translation_and_transliteration_to_english(self):
		"""
		Verifies Indic inputs across Marathi, Hindi, and Gujarati are accurately
		translated / transliterated into English Latin script.
		"""
		from employee_onboarding.utils.translator import (
			translate_name,
			translate_gender,
			translate_city,
			translate_state,
			translate_address,
			translate_email,
			convert_indic_digits,
		)

		# Name transliterations
		self.assertEqual(translate_name("अवधूत हंडे"), "Avdhoot Hande")
		self.assertEqual(translate_name("सुनील शर्मा"), "Sunil Sharma")
		self.assertEqual(translate_name("રાજેશ પટેલ"), "Rajesh Patel")

		# Gender translations
		self.assertEqual(translate_gender("पुरुष"), "male")
		self.assertEqual(translate_gender("महिला"), "female")
		self.assertEqual(translate_gender("स्त्री"), "female")
		self.assertEqual(translate_gender("इतर"), "other")
		self.assertEqual(translate_gender("પુરૂષ"), "male")

		# City translations
		self.assertEqual(translate_city("मुंबई"), "Mumbai")
		self.assertEqual(translate_city("पुणे"), "Pune")
		self.assertEqual(translate_city("नागपूर"), "Nagpur")
		self.assertEqual(translate_city("अहमदाबाद"), "Ahmedabad")

		# State translations
		self.assertEqual(translate_state("महाराष्ट्र"), "Maharashtra")
		self.assertEqual(translate_state("गुजरात"), "Gujarat")

		# Digits conversion
		self.assertEqual(convert_indic_digits("४११०३८"), "411038")
		self.assertEqual(convert_indic_digits("९८२२००११२२"), "9822001122")

		# Address translation
		addr = "४२, एम जी रोड, पुणे, महाराष्ट्र - ४११०३८"
		translated_addr = translate_address(addr)
		self.assertIn("42", translated_addr)
		self.assertIn("Road", translated_addr)
		self.assertIn("Pune", translated_addr)
		self.assertIn("Maharashtra", translated_addr)
		self.assertIn("411038", translated_addr)

		# Email voice command translations
		self.assertEqual(translate_email("john dot doe at gmail dot com"), "john.doe@gmail.com")
		self.assertEqual(translate_email("rahul dot sharma at the rate gmail dot com"), "rahul.sharma@gmail.com")
		self.assertEqual(translate_email("hande avdhoot zero three at gmail dot com"), "handeavdhoot03@gmail.com")
		self.assertEqual(translate_email("amit underscore patil at yahoo dot com"), "amit_patil@yahoo.com")
		self.assertEqual(translate_email("priya dash verma at outlook dot com"), "priya-verma@outlook.com")
		self.assertEqual(translate_email("user plus test at company dot co dot in"), "user+test@company.co.in")
		self.assertEqual(translate_email("अवधूत हंडे ०३ ऍट जीमेल डॉट कॉम"), "avdhoothande03@gmail.com")
		self.assertEqual(translate_email("राहुल डॉट शर्मा ऐट जीमेल डॉट कॉम"), "rahul.sharma@gmail.com")
		self.assertEqual(translate_email("अमित पाटील ऍट द रेट याहू डॉट कॉम"), "amitpatil@yahoo.com")
		self.assertEqual(translate_email("રાજેશ પટેલ એટ જીમેઇલ ડોટ કોમ"), "rajeshpatel@gmail.com")
		self.assertEqual(translate_email("স্মৃতি এট জিমেইল ডট কম"), "smriti@gmail.com")
		self.assertEqual(translate_email("test.user@example.com."), "test.user@example.com")
		self.assertEqual(translate_email("handiavdhoot03@jimel.kom"), "handeavdhoot03@gmail.com")
		self.assertEqual(translate_email("हंडी अवधूत ०३@जिमेल.कॉम"), "handeavdhoot03@gmail.com")

	def test_submit_application_with_marathi_inputs_saved_in_english(self):
		"""
		Verifies when candidate submits responses in Marathi, the record is stored
		in the employee_details DocType in English.
		"""
		phone = "9876543219"
		otp = "123456"

		# Seed OTP
		frappe.cache.set_value(f"onb_otp:{phone}", {
			"hmac": compute_otp_hmac(phone, otp),
			"is_dev": True,
			"attempts": 0,
		}, expires_in_sec=300)

		res_auth = verify_otp(phone=phone, otp=otp, language="mr")
		self.assertTrue(res_auth.get("success"))
		draft_name = res_auth["draft_name"]
		session_token = res_auth["session_token"]

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockReq()

		# Add confirmed dummy documents so unconfirmed invariant passes
		draft_doc = frappe.get_doc("employee_details", draft_name)
		draft_doc.append("document", {
			"type": "Aadhaar",
			"extraction_status": "User Confirmed",
			"doc_id": "999999990019",
			"extracted_data": json.dumps({"name": "Avdhoot Hande", "aadhaar_full": "999999990019"})
		})
		draft_doc.append("document", {
			"type": "PAN",
			"extraction_status": "User Confirmed",
			"doc_id": "ABCDE1234F",
			"extracted_data": json.dumps({"name": "Avdhoot Hande", "pan_id": "ABCDE1234F"})
		})
		draft_doc.save(ignore_permissions=True)

		# Submit application with Marathi text answers
		payload = {
			"full_name": "अवधूत हंडे",
			"gender": "पुरुष",
			"city": "पुणे",
			"state": "महाराष्ट्र",
			"address": "४२, एम जी रोड, कोथरूड",
			"zip_code": "४११०३८",
			"emergency_contact": "९८२२००११२२",
			"email_id": "अवधूत हंडे ०३ ऍट जीमेल डॉट कॉम",
			"date_of_birth": "१५/०८/१९९५"
		}

		res_sub = submit_application(payload)
		self.assertTrue(res_sub.get("success"))

		# Reload document from database: status is Pending awaiting HR review
		saved = frappe.get_doc("employee_details", draft_name)
		self.assertEqual(saved.emp_detail_status, "Pending")
		self.assertEqual(saved.candidate_name, "Avdhoot Hande")
		self.assertEqual(saved.first_name, "Avdhoot")
		self.assertEqual(saved.last_name, "Hande")
		self.assertEqual(saved.gender, "male")
		self.assertEqual(saved.city, "Pune")
		self.assertEqual(saved.state, "Maharashtra")
		self.assertEqual(saved.zip_code, 411038)
		self.assertEqual(saved.emergency_contact, "9822001122")
		self.assertEqual(saved.email_id, "avdhoothande03@gmail.com")
		self.assertEqual(str(saved.date_of_birth), "1995-08-15")
		self.assertIn("Road", saved.address)
		self.assertIn("42", saved.address)

		# Simulate HR Review: HR verifies details, can update fields, and marks as Submitted
		saved.first_name = "Avdhoot (Verified)"
		saved.emp_detail_status = "Submitted"
		saved.save(ignore_permissions=True)
		hr_verified = frappe.get_doc("employee_details", draft_name)
		self.assertEqual(hr_verified.emp_detail_status, "Submitted")
		self.assertEqual(hr_verified.first_name, "Avdhoot (Verified)")

		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)



def run_all_tests():
	import unittest
	suite = unittest.defaultTestLoader.loadTestsFromTestCase(TestOnboardingFlow)
	runner = unittest.TextTestRunner(verbosity=2)
	result = runner.run(suite)
	return {
		"total_tests": result.testsRun,
		"failures": len(result.failures),
		"errors": len(result.errors),
		"was_successful": result.wasSuccessful(),
	}
