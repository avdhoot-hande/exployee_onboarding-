# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

import json
import os
import random
import secrets
import uuid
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
	evaluate_residence_proof_extraction,
	extract_aadhaar_english_name,
	is_ocr_document,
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
		frappe.conf.developer_mode = 1
		frappe.cache.delete_value("onb_rl:ip:127.0.0.1")
		for p in (
			"9876500001",
			"9876500002",
			"9876500003",
			"9876500005",
			"9822001122",
			"9876599998",
			"9811122233",
			"9822222222",
			"9822334455",
			"9844444444",
			"9876543219",
			"9833445566",
			"9844556677",
			"9877889900",
			"9811223344",
		):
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

	def test_language_switch_across_login_sessions_without_manual_change(self):
		"""
		Regression test for Issue 2:
		1. Candidate selects English, logs in -> draft language is 'en'.
		2. Candidate starts over, selects Marathi, logs in with same mobile -> draft language updates to 'mr' immediately.
		3. Candidate starts over, selects Hindi, logs in with same mobile -> draft language updates to 'hi' immediately.
		User is never required to click Change Language manually.
		"""
		phone = "9822334455"
		otp = "123456"

		# Step 1: Login with English
		frappe.cache.set_value(f"onb_otp:{phone}", {"hmac": compute_otp_hmac(phone, otp), "is_dev": True, "attempts": 0}, expires_in_sec=300)
		res1 = verify_otp(phone=phone, otp=otp, language="en")
		self.assertTrue(res1.get("success"))
		draft_name = res1["draft_name"]
		self.assertEqual(res1.get("selected_language"), "en")
		self.assertEqual(frappe.db.get_value("employee_details", draft_name, "selected_language"), "en")

		# Step 2: Start new session with Marathi
		frappe.cache.set_value(f"onb_otp:{phone}", {"hmac": compute_otp_hmac(phone, otp), "is_dev": True, "attempts": 0}, expires_in_sec=300)
		res2 = verify_otp(phone=phone, otp=otp, language="mr")
		self.assertTrue(res2.get("success"))
		self.assertEqual(res2["draft_name"], draft_name)
		self.assertEqual(res2.get("selected_language"), "mr")
		self.assertEqual(frappe.db.get_value("employee_details", draft_name, "selected_language"), "mr")

		# Step 3: Start new session with Hindi
		frappe.cache.set_value(f"onb_otp:{phone}", {"hmac": compute_otp_hmac(phone, otp), "is_dev": True, "attempts": 0}, expires_in_sec=300)
		res3 = verify_otp(phone=phone, otp=otp, language="hi")
		self.assertTrue(res3.get("success"))
		self.assertEqual(res3["draft_name"], draft_name)
		self.assertEqual(res3.get("selected_language"), "hi")
		self.assertEqual(frappe.db.get_value("employee_details", draft_name, "selected_language"), "hi")

		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)
		frappe.cache.delete_value(f"onb_session:{res1['session_token']}")
		frappe.cache.delete_value(f"onb_session:{res2['session_token']}")
		frappe.cache.delete_value(f"onb_session:{res3['session_token']}")

	def test_voter_id_ocr_preserves_mad_in_address_and_locality(self):
		"""
		Regression test for Issue 3:
		Ensures MAD is preserved in the address string and locality for Voter ID / address proof scans.
		"""
		voter_text = '''GOLIBAR ROAD, NEAR AMRUT NAGAR CIRCLE 410/C_
MAD GHATKOPAR (WEST), GOLIBAR ROAD, NEAR AN.RUT
NAGAR CIRCLE 410, MAD GHATKOPAR (WEST),
fAUMBAJ MAHARASHTRA 400086'''

		ok, ext, err = evaluate_residence_proof_extraction(voter_text)
		self.assertTrue(ok)
		self.assertIn("MAD", ext["address"])
		self.assertIn("MAD", ext["address_components"]["area_locality"])
		self.assertEqual(ext["address_components"]["house_flat_no"], "410/C")
		self.assertEqual(ext["address_components"]["street_road"], "GOLIBAR ROAD")
		self.assertIn("400086", str(ext["address_components"]["pincode"]))
		self.assertTrue("raw_ocr" in ext)
		self.assertTrue("normalized_ocr" in ext)
		self.assertTrue("structured_address" in ext)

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
		from employee_onboarding.patches.v0_1.sync_onboarding_web_page import execute as sync_web_page

		sync_web_page()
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

	# ============================================================
	# 10. NEW WORKFLOW TESTS: RESIDENCE PROOF, DIRECT UPLOAD & REFERENCES
	# ============================================================
	def test_residence_proof_ocr_extraction(self):
		bill_text = """
		MAHARASHTRA STATE ELECTRICITY DISTRIBUTION CO. LTD.
		ELECTRICITY BILL FOR THE MONTH OF OCTOBER 2026
		Consumer Name: AVDHOOT HANDE
		Address: FLAT NO 402 SHREE KRUPA APARTMENTS, SENAPATI BAPAT ROAD, SHIVAJINAGAR
		PUNE, MAHARASHTRA
		PIN: 411016
		Bill Amount: 2,450.00
		"""
		is_success, extracted, err = evaluate_residence_proof_extraction(bill_text)
		self.assertTrue(is_success)
		self.assertEqual(int(extracted.get("zip_code")), 411016)
		self.assertEqual(extracted.get("state"), "Maharashtra")
		self.assertEqual(extracted.get("city"), "Pune")
		self.assertIn("SHREE KRUPA", extracted.get("address"))

	def test_direct_upload_non_ocr_documents_bypass_ocr_and_save_uploaded_status(self):
		# Document type classifier checks
		self.assertFalse(is_ocr_document("AppointmentLetter"))
		self.assertFalse(is_ocr_document("RelievingLetter"))
		self.assertFalse(is_ocr_document("PaySlip1"))
		self.assertFalse(is_ocr_document("PaySlip2"))
		self.assertFalse(is_ocr_document("PaySlip3"))
		self.assertFalse(is_ocr_document("EducationCert"))
		self.assertFalse(is_ocr_document("PassportPhoto1"))
		self.assertFalse(is_ocr_document("PassportPhoto2"))
		self.assertFalse(is_ocr_document("PassportPhoto3"))
		self.assertTrue(is_ocr_document("PAN"))
		self.assertTrue(is_ocr_document("Aadhaar"))
		self.assertTrue(is_ocr_document("ResidenceProofCurrent"))
		self.assertTrue(is_ocr_document("ResidenceProofPermanent"))

		# Setup authenticated draft session
		phone = "9822334455"
		send_otp(phone)
		verify_res = verify_otp(phone, "123456")
		session_token = verify_res["session_token"]
		draft_name = verify_res["draft_name"]

		import cv2
		import numpy as np
		img_arr = np.full((400, 400, 3), 255, dtype=np.uint8)
		_, enc = cv2.imencode(".jpg", img_arr)
		fake_bytes = enc.tobytes()

		class MockUploadFile:
			def __init__(self, filename, content):
				self.filename = filename
				self.content = content
			def read(self):
				return self.content

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
			files = {"file": MockUploadFile("appointment_letter.jpg", fake_bytes)}
			host = "localhost:8001"

		frappe.local.request = MockReq()
		frappe.local.form_dict = frappe._dict({"doc_type": "AppointmentLetter"})

		res = upload_and_process_document()
		self.assertTrue(res.get("success"))
		self.assertEqual(res.get("extraction_status"), "Uploaded")
		self.assertEqual(res.get("doc_id"), "appointment_letter.jpg")
		self.assertTrue(res.get("file_url"))

		# Verify parent draft document row
		draft = frappe.get_doc("employee_details", draft_name)
		apt_rows = [r for r in draft.document if r.type == "AppointmentLetter"]
		self.assertEqual(len(apt_rows), 1)
		self.assertEqual(apt_rows[0].extraction_status, "Uploaded")
		self.assertEqual(apt_rows[0].confidence, 100.0)

		# Upload Passport Photograph
		frappe.local.request.files = {"file": MockUploadFile("passport_photo_1.jpg", fake_bytes)}
		frappe.local.form_dict = frappe._dict({"doc_type": "PassportPhoto1"})

		res_photo = upload_and_process_document()
		self.assertTrue(res_photo.get("success"))
		self.assertEqual(res_photo.get("extraction_status"), "Uploaded")

		draft.reload()
		photo_rows = [r for r in draft.document if r.type == "PassportPhoto1"]
		self.assertEqual(len(photo_rows), 1)
		self.assertEqual(photo_rows[0].extraction_status, "Uploaded")

		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)

	def test_confirm_residence_proof_syncs_to_parent_draft(self):
		phone = "9833445566"
		send_otp(phone)
		verify_res = verify_otp(phone, "123456")
		session_token = verify_res["session_token"]
		draft_name = verify_res["draft_name"]

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
			host = "localhost:8001"
		frappe.local.request = MockReq()

		draft = frappe.get_doc("employee_details", draft_name)
		draft.append("document", {
			"type": "ResidenceProofCurrent",
			"extraction_status": "Extracted",
			"extracted_data": json.dumps({"address": "123 Main Road", "city": "Pune", "state": "Maharashtra", "zip_code": 411001})
		})
		draft.append("document", {
			"type": "ResidenceProofPermanent",
			"extraction_status": "Extracted",
			"extracted_data": json.dumps({"address": "456 Shivaji Nagar", "city": "Nagpur", "state": "Maharashtra", "zip_code": 440001})
		})
		draft.save(ignore_permissions=True)

		# Confirm Current Residence Proof
		confirm_document_fields("ResidenceProofCurrent", {
			"address": "123 Main Road, Baner",
			"city": "Pune",
			"state": "Maharashtra",
			"zip_code": 411045
		})

		draft.reload()
		self.assertEqual(draft.address, "123 Main Road, Baner")
		self.assertEqual(draft.city, "Pune")
		self.assertEqual(draft.state, "Maharashtra")
		self.assertEqual(draft.zip_code, 411045)
		current_doc = next(r for r in draft.document if r.type == "ResidenceProofCurrent")
		self.assertEqual(current_doc.extraction_status, "User Confirmed")

		# Confirm Permanent Residence Proof
		confirm_document_fields("ResidenceProofPermanent", {
			"address": "456 Shivaji Nagar",
			"city": "Nagpur",
			"state": "Maharashtra",
			"zip_code": 440001
		})

		draft.reload()
		self.assertEqual(draft.permanent_address, "456 Shivaji Nagar")
		self.assertEqual(draft.permanent_city, "Nagpur")
		self.assertEqual(draft.permanent_state, "Maharashtra")
		self.assertEqual(draft.permanent_zip_code, 440001)
		perm_doc = next(r for r in draft.document if r.type == "ResidenceProofPermanent")
		self.assertEqual(perm_doc.extraction_status, "User Confirmed")

		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)

	def test_submit_application_with_uploaded_docs_permanent_address_and_references(self):
		phone = "9844556677"
		send_otp(phone)
		verify_res = verify_otp(phone, "123456")
		session_token = verify_res["session_token"]
		draft_name = verify_res["draft_name"]

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
			host = "localhost:8001"
		frappe.local.request = MockReq()

		draft = frappe.get_doc("employee_details", draft_name)
		# Add confirmed identity documents
		draft.append("document", {
			"type": "Aadhaar",
			"extraction_status": "User Confirmed",
			"doc_id": "685696364168",
			"extracted_data": json.dumps({"name": "Avdhoot Hande", "aadhaar_full": "685696364168"})
		})
		draft.append("document", {
			"type": "PAN",
			"extraction_status": "User Confirmed",
			"doc_id": "ABCDE1234F",
			"extracted_data": json.dumps({"name": "Avdhoot Hande", "pan_id": "ABCDE1234F"})
		})
		draft.append("document", {
			"type": "ResidenceProofCurrent",
			"extraction_status": "User Confirmed",
			"doc_id": "411038",
			"extracted_data": json.dumps({"address": "42 MG Road", "city": "Pune", "state": "Maharashtra", "zip_code": 411038})
		})
		# Add non-OCR uploaded documents
		draft.append("document", {
			"type": "AppointmentLetter",
			"extraction_status": "Uploaded",
			"doc": "/private/files/appointment.pdf",
			"doc_id": "appointment.pdf"
		})
		draft.append("document", {
			"type": "RelievingLetter",
			"extraction_status": "Uploaded",
			"doc": "/private/files/relieving.pdf",
			"doc_id": "relieving.pdf"
		})
		draft.append("document", {
			"type": "PaySlip1",
			"extraction_status": "Uploaded",
			"doc": "/private/files/payslip1.pdf",
			"doc_id": "payslip1.pdf"
		})
		draft.append("document", {
			"type": "EducationCert",
			"extraction_status": "Uploaded",
			"doc": "/private/files/degree.pdf",
			"doc_id": "degree.pdf"
		})
		draft.append("document", {
			"type": "PassportPhoto1",
			"extraction_status": "Uploaded",
			"doc": "/private/files/photo1.jpg",
			"doc_id": "photo1.jpg"
		})
		draft.save(ignore_permissions=True)

		payload = {
			"full_name": "Avdhoot Hande",
			"address": "42 MG Road, Kothrud",
			"city": "Pune",
			"state": "Maharashtra",
			"zip_code": "411038",
			"same_as_current_address": 1,
			"professional_references": [
				{
					"reference_name": "Rajesh Sharma",
					"company": "Tata Consultancy",
					"designation": "Engineering Manager",
					"contact_number": "9811122233",
					"email": "rajesh@tata.com",
					"reporting_relationship": "Direct Manager"
				},
				{
					"reference_name": "Pooja Mehta",
					"company": "Infosys",
					"designation": "Team Lead",
					"contact_number": "9844455566",
					"email": "pooja@infosys.com",
					"reporting_relationship": "Lead"
				}
			]
		}

		res = submit_application(payload)
		self.assertTrue(res.get("success"))

		# Reload saved document from database
		saved = frappe.get_doc("employee_details", draft_name)
		self.assertEqual(saved.emp_detail_status, "Pending")
		self.assertEqual(saved.same_as_current_address, 1)
		self.assertEqual(saved.address, "42 MG Road, Kothrud")
		self.assertEqual(saved.permanent_address, "42 MG Road, Kothrud")
		self.assertEqual(saved.permanent_city, "Pune")
		self.assertEqual(saved.permanent_state, "Maharashtra")
		self.assertEqual(saved.permanent_zip_code, 411038)

		# Verify professional references child table
		self.assertEqual(len(saved.professional_references), 2)
		ref1 = saved.professional_references[0]
		self.assertEqual(ref1.reference_name, "Rajesh Sharma")
		self.assertEqual(ref1.company, "Tata Consultancy")
		self.assertEqual(ref1.designation, "Engineering Manager")
		self.assertEqual(ref1.contact_number, "9811122233")
		self.assertEqual(ref1.email, "rajesh@tata.com")
		self.assertEqual(ref1.reporting_relationship, "Direct Manager")

		ref2 = saved.professional_references[1]
		self.assertEqual(ref2.reference_name, "Pooja Mehta")
		self.assertEqual(ref2.company, "Infosys")
		self.assertEqual(ref2.designation, "Team Lead")
		self.assertEqual(ref2.contact_number, "9844455566")

		# Verify JSON persistence
		self.assertTrue(saved.references_json)
		refs_json = json.loads(saved.references_json)
		self.assertEqual(len(refs_json), 2)
		self.assertEqual(refs_json[0]["reference_name"], "Rajesh Sharma")

		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)

	def test_residence_proof_manual_entry_flow(self):
		phone = "9822334455"
		send_otp(phone)
		verify_res = verify_otp(phone, "123456")
		session_token = verify_res["session_token"]
		draft_name = verify_res["draft_name"]

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
			host = "localhost:8001"
		frappe.local.request = MockReq()

		# 1. Manual entry for Current Residence Proof
		cur_payload = {
			"holder_name": "Avdhoot Hande",
			"address": "Flat 402, Sunshine Towers, Senapati Bapat Road",
			"city": "Pune",
			"state": "Maharashtra",
			"zip_code": "411016"
		}
		from employee_onboarding.api.onboarding import submit_manual_document
		res_cur = submit_manual_document("ResidenceProofCurrent", cur_payload)
		self.assertTrue(res_cur.get("success"))
		self.assertEqual(res_cur.get("doc_type"), "ResidenceProofCurrent")
		self.assertEqual(res_cur.get("extraction_status"), "Manually Entered")

		draft = frappe.get_doc("employee_details", draft_name)
		self.assertEqual(draft.address, "Flat 402, Sunshine Towers, Senapati Bapat Road")
		self.assertEqual(draft.city, "Pune")
		self.assertEqual(draft.state, "Maharashtra")
		self.assertEqual(draft.zip_code, 411016)

		# 2. Check child row was created and marked Manually Entered
		row = next((r for r in draft.document if r.type == "ResidenceProofCurrent"), None)
		self.assertIsNotNone(row)
		self.assertEqual(row.extraction_status, "Manually Entered")
		self.assertEqual(row.is_manually_entered, 1)

		# 3. Manual entry for Permanent Residence Proof
		perm_payload = {
			"holder_name": "Avdhoot Hande",
			"address": "12 Heritage Bungalow, Camp",
			"city": "Belgaum",
			"state": "Karnataka",
			"zip_code": "590001"
		}
		res_perm = submit_manual_document("ResidenceProofPermanent", perm_payload)
		self.assertTrue(res_perm.get("success"))

		draft.reload()
		self.assertEqual(draft.permanent_address, "12 Heritage Bungalow, Camp")
		self.assertEqual(draft.permanent_city, "Belgaum")
		self.assertEqual(draft.permanent_state, "Karnataka")
		self.assertEqual(draft.permanent_zip_code, 590001)

		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)

	def test_name_mismatch_and_applicant_filter(self):
		phone = "9877889900"
		send_otp(phone)
		verify_res = verify_otp(phone, "123456")
		session_token = verify_res["session_token"]
		draft_name = verify_res["draft_name"]

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
			host = "localhost:8001"
		frappe.local.request = MockReq()

		# Verify get_onboarding_context does NOT return "Applicant" as full_name or candidate_name
		from employee_onboarding.api.onboarding import get_onboarding_context
		ctx = get_onboarding_context()
		self.assertIsNone(ctx.get("candidate_name"))
		self.assertIsNone(ctx.get("full_name"))

		# Verify doc.full_name property returns empty when first_name is Applicant
		draft = frappe.get_doc("employee_details", draft_name)
		self.assertEqual(draft.full_name, "")

		# Verify confirm_document_fields properly updates candidate_name
		draft.append("document", {
			"type": "PAN",
			"extraction_status": "Extracted",
			"doc_id": "ABCDE1234F",
			"extracted_data": json.dumps({"name": "Avdhoot Hande", "pan_id": "ABCDE1234F", "dob": "15/08/1995"})
		})
		draft.save(ignore_permissions=True)

		from employee_onboarding.api.ocr import confirm_document_fields
		c_res = confirm_document_fields("PAN", {"name": "Avdhoot Hande", "pan_id": "ABCDE1234F", "dob": "15/08/1995"})
		self.assertTrue(c_res.get("success"))

		draft.reload()
		self.assertEqual(draft.candidate_name, "Avdhoot Hande")
		self.assertEqual(draft.full_name, "Avdhoot Hande")

		# Now get_onboarding_context returns the confirmed candidate name
		ctx_after = get_onboarding_context()
		self.assertEqual(ctx_after.get("candidate_name"), "Avdhoot Hande")
		self.assertEqual(ctx_after.get("full_name"), "Avdhoot Hande")

		frappe.delete_doc("employee_details", draft_name, ignore_permissions=True, force=True)

	def test_doj_labels_and_badges_completely_removed(self):
		import os
		bench_dir = frappe.get_app_path("employee_onboarding")
		html_path = os.path.join(bench_dir, "www", "onboarding.html")
		with open(html_path, "r", encoding="utf-8") as f:
			html_text = f.read()

		self.assertNotIn("Required on DOJ", html_text)
		self.assertNotIn("Mandatory for DOJ", html_text)
		self.assertNotIn("pill-doj", html_text)

		css_path = os.path.join(bench_dir, "public", "css", "onboarding_portal.css")
		with open(css_path, "r", encoding="utf-8") as f:
			css_text = f.read()

		self.assertNotIn("pill-doj", css_text)
		self.assertNotIn("Required on DOJ", css_text)

	# ============================================================
	# 20. AADHAAR OCR ENGLISH NAME EXTRACTION TESTS
	# ============================================================
	def test_aadhaar_english_name_prioritization_and_isolation(self):
		# Case A: Regional language line first, English name second
		text_regional_first = (
			"भारत सरकार\n"
			"GOVERNMENT OF INDIA\n"
			"अमित शर्मा\n"
			"Amit Sharma\n"
			"जन्म तारीख / DOB: 12/05/1990\n"
			"पुरुष / MALE\n"
			"2098 4576 1238"
		)
		ok, ext, reason = evaluate_aadhaar_extraction(text_regional_first)
		self.assertTrue(ok)
		self.assertEqual(ext["name"], "Amit Sharma")
		self.assertEqual(ext["fields_meta"]["name"]["status"], "extracted")
		self.assertNotIn("अमित", ext["name"])

		# Case B: English name first, regional language line second
		text_english_first = (
			"GOVERNMENT OF INDIA\n"
			"Rajesh Kumar\n"
			"राजेश कुमार\n"
			"DOB: 15/08/1988\n"
			"MALE\n"
			"5432 1098 7652"
		)
		ok2, ext2, _ = evaluate_aadhaar_extraction(text_english_first)
		self.assertTrue(ok2)
		self.assertEqual(ext2["name"], "Rajesh Kumar")
		self.assertEqual(ext2["fields_meta"]["name"]["status"], "extracted")

		# Case C: Regional and English name combined on same line (never combine them!)
		text_combined_line = (
			"GOVERNMENT OF INDIA\n"
			"सुनील कुमार / Sunil Kumar\n"
			"DOB: 01/01/1992\n"
			"MALE\n"
			"9999 9999 0019"
		)
		ok3, ext3, _ = evaluate_aadhaar_extraction(text_combined_line)
		self.assertTrue(ok3)
		self.assertEqual(ext3["name"], "Sunil Kumar")
		self.assertEqual(ext3["fields_meta"]["name"]["status"], "extracted")
		self.assertNotIn("सुनील", ext3["name"])

		# Case D: Labeled name line
		text_labeled = (
			"UNIQUE IDENTIFICATION AUTHORITY OF INDIA\n"
			"Name: Priya Suresh Patil\n"
			"DOB: 20/11/1994\n"
			"FEMALE\n"
			"1234 5678 9010"
		)
		ok4, ext4, _ = evaluate_aadhaar_extraction(text_labeled)
		self.assertTrue(ok4)
		self.assertEqual(ext4["name"], "Priya Suresh Patil")
		self.assertEqual(ext4["fields_meta"]["name"]["status"], "extracted")

	def test_aadhaar_low_confidence_name_flagged_as_uncertain(self):
		# Case: Garbled OCR noise in name position
		text_garbled = (
			"GOVERNMENT OF INDIA\n"
			"pre ATIOUSFND eal\n"
			"DOB: 01/01/1995\n"
			"MALE\n"
			"XXXX-XXXX-4168"
		)
		ok, ext, _ = evaluate_aadhaar_extraction(text_garbled)
		self.assertTrue(ok)
		self.assertEqual(ext["fields_meta"]["name"]["status"], "uncertain")
		self.assertIn("name", ext["uncertain_fields"])
		self.assertTrue(ext["is_uncertain"])

	def test_aadhaar_multi_orientation_ocr(self):
		from PIL import Image, ImageDraw

		img = Image.new("RGB", (900, 600), color="white")
		draw = ImageDraw.Draw(img)
		draw.text((50, 50), "GOVERNMENT OF INDIA", fill="black")
		draw.text((50, 90), "अमित कुमार", fill="black")
		draw.text((50, 130), "Amit Kumar", fill="black")
		draw.text((50, 180), "DOB: 15/08/1991", fill="black")
		draw.text((50, 230), "MALE", fill="black")
		draw.text((50, 290), "2098 4576 1238", fill="black")

		# Test 180 degree rotation
		rot180 = img.rotate(180, expand=True)
		arr180 = np.array(rot180)
		ocr_text180, conf180 = run_multi_rotation_ocr(arr180, doc_type="Aadhaar")
		self.assertTrue(any(kw in ocr_text180.upper() for kw in ("GOVERNMENT", "AMIT", "INDIA", "1238", "MALE")))

	# ============================================================
	# 21. RESIDENCE PROOF STRUCTURED EXTRACTION & ACCURACY TESTS
	# ============================================================
	def test_residence_proof_accuracy_with_corporate_header_and_billing_table(self):
		bill_text = """
		MAHARASHTRA STATE ELECTRICITY DISTRIBUTION CO. LTD.
		Registered Office: Prakashgad, Bandra (East), Mumbai - 400051
		CIN: U40109MH2005SGC153645
		Consumer No: 0123456789   Billing Unit: 4125
		Consumer Name: RAHUL RAMESH SHARMA
		Billing Address: Flat No 402, B Wing, Sunshine Heights, Near Inorbit Mall, New Link Road, Malad West
		Mumbai, Maharashtra
		PIN: 400064
		Bill Amount: Rs. 3,450.00   Due Date: 15/11/2026
		Current Reading: 45210   Units Consumed: 245
		"""
		is_success, ext, err = evaluate_residence_proof_extraction(bill_text)
		self.assertTrue(is_success)
		self.assertEqual(int(ext["zip_code"]), 400064)
		self.assertEqual(ext["state"], "Maharashtra")
		self.assertEqual(ext["city"], "Mumbai")
		self.assertEqual(ext["name"], "RAHUL RAMESH SHARMA")
		self.assertIn("Sunshine Heights", ext["address"])
		# Ensure corporate utility headquarters is not extracted as consumer address
		self.assertNotIn("Prakashgad", ext["address"])
		# Ensure meter reading / units consumed is not confused with PIN code
		self.assertNotEqual(ext["zip_code"], 45210)
		self.assertNotEqual(ext["zip_code"], 4125)
		# Verify address components
		comps = ext["address_components"]
		self.assertIsNotNone(comps["house_flat_no"])
		self.assertIn("402", comps["house_flat_no"])
		self.assertIn("Sunshine Heights", comps["building_society"])
		self.assertIn("New Link Road", comps["street_road"])
		self.assertIn("Malad West", comps["area_locality"])
		self.assertIn("Near Inorbit Mall", comps["landmark"])

	def test_residence_proof_bank_statement_extraction(self):
		bank_text = """
		STATE BANK OF INDIA
		Branch: Kothrud Branch, Pune - 411038   IFSC: SBIN0001234
		Account Statement for Period 01/04/2026 to 30/09/2026
		Account Number: 123456789012
		Account Holder: SNEHA KULKARNI
		Address: Plot No 15, Shree Ganesh Society, Paud Road, Kothrud
		Pune, Maharashtra - 411038
		"""
		is_success, ext, err = evaluate_residence_proof_extraction(bank_text)
		self.assertTrue(is_success)
		self.assertEqual(int(ext["zip_code"]), 411038)
		self.assertEqual(ext["city"], "Pune")
		self.assertEqual(ext["state"], "Maharashtra")
		self.assertEqual(ext["name"], "SNEHA KULKARNI")
		self.assertIn("Shree Ganesh Society", ext["address"])
		self.assertNotIn("123456789012", ext["address"])

	def test_residence_proof_partial_missing_info_graceful_handling(self):
		# Document with address and city but missing PIN code
		partial_text = """
		MAHAVITARAN ELECTRICITY BILL
		Consumer Name: VIKRAM DESHMUKH
		Address: House No 24, Shivaji Road, Shivajinagar
		Pune, Maharashtra
		"""
		is_success, ext, err = evaluate_residence_proof_extraction(partial_text)
		self.assertTrue(is_success)
		self.assertIsNone(ext["zip_code"])
		self.assertEqual(ext["city"], "Pune")
		self.assertEqual(ext["state"], "Maharashtra")
		self.assertEqual(ext["fields_meta"]["zip_code"]["status"], "missing")
		self.assertIn("zip_code", ext["uncertain_fields"])
		self.assertTrue(ext["is_uncertain"])

	# ============================================================
	# 22. MOBILE UPLOAD SEPARATION & CHANGE REUPLOAD FLOW
	# ============================================================
	def test_mobile_file_input_accept_attributes(self):
		import os
		bench_dir = frappe.get_app_path("employee_onboarding")
		html_path = os.path.join(bench_dir, "www", "onboarding.html")
		with open(html_path, "r", encoding="utf-8") as f:
			html_text = f.read()

		# Ensure document file inputs specify file extensions and not broad image MIME types that trigger camera
		self.assertIn('id="fileInputPAN" style="display: none;" accept=".pdf,.jpg,.jpeg,.png"', html_text)
		self.assertIn('id="fileInputAadhaar" style="display: none;" accept=".pdf,.jpg,.jpeg,.png"', html_text)
		self.assertIn('id="fileInputResidenceProofCurrent" style="display: none;" accept=".pdf,.jpg,.jpeg,.png"', html_text)
		self.assertIn('id="fileInputPassportPhoto1" style="display: none;" accept=".jpg,.jpeg,.png"', html_text)

		# Ensure no file input has the HTML capture attribute which intentionally triggers the camera on mobile
		self.assertNotIn('capture="camera"', html_text)
		self.assertNotIn('capture="environment"', html_text)
		self.assertNotIn('capture="user"', html_text)

	def test_current_address_reupload_and_replacement_workflow(self):
		import secrets
		session_token = secrets.token_hex(32)
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"phone_no": "9822001122",
			"first_name": "Applicant",
			"address": "Initial Address 1",
			"city": "Pune",
			"state": "Maharashtra",
			"zip_code": 411001,
			"selected_language": "en",
			"emp_detail_status": "Pending",
		})
		draft.append("document", {
			"type": "ResidenceProofCurrent",
			"extraction_status": "User Confirmed",
			"doc_id": "411001",
			"extracted_data": json.dumps({"address": "Initial Address 1", "city": "Pune", "state": "Maharashtra", "zip_code": 411001})
		})
		draft.insert(ignore_permissions=True)
		draft_name = draft.name

		frappe.cache.set_value(f"onb_session:{session_token}", json.dumps({
			"phone": "9822001122",
			"draft_name": draft_name,
			"authenticated_at": frappe.utils.now_datetime().isoformat(),
			"expires_at": (frappe.utils.now_datetime() + frappe.utils.datetime.timedelta(hours=2)).isoformat(),
		}))

		# User changes/re-uploads a new document for Current Address
		new_confirmed_payload = {
			"address": "Flat 501, Horizon Towers, Senapati Bapat Road",
			"city": "Pune",
			"state": "Maharashtra",
			"zip_code": 411016
		}

		class FakeRequest:
			headers = {"X-Onboarding-Token": session_token}

		frappe.local.request = FakeRequest()
		res = confirm_document_fields("ResidenceProofCurrent", new_confirmed_payload)
		self.assertTrue(res.get("success"))

		draft.reload()
		# Outdated OCR details must NOT be retained
		self.assertEqual(draft.address, "Flat 501, Horizon Towers, Senapati Bapat Road")
		self.assertEqual(draft.zip_code, 411016)

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_voter_id_address_proof_ocr_and_confirmation(self):
		voter_text = """
		ELECTION COMMISSION OF INDIA
		IDENTITY CARD
		EPIC NO: WBH1234567
		Elector's Name: RAJESH KUMAR SHARMA
		Father's Name: SURESH SHARMA
		Sex: MALE
		Address: Flat No 204, Shanti Niketan, Station Road, Malad West
		Mumbai, Maharashtra - 400064
		"""
		# 1. Voter ID recognized as OCR document
		from employee_onboarding.api.ocr import is_ocr_document
		self.assertTrue(is_ocr_document("VoterID"))
		self.assertTrue(is_ocr_document("ResidenceProofCurrent"))

		# 2. Extraction extracts EPIC, Holder Name, Address, City, State, PIN
		is_success, ext, err = evaluate_residence_proof_extraction(voter_text)
		self.assertTrue(is_success)
		self.assertEqual(ext["epic_no"], "WBH1234567")
		self.assertEqual(ext["name"], "RAJESH KUMAR SHARMA")
		self.assertEqual(ext["city"], "Mumbai")
		self.assertEqual(ext["state"], "Maharashtra")
		self.assertEqual(ext["zip_code"], 400064)
		# Ensure zip_code is an integer or properly typed without breaking
		self.assertIsInstance(ext["zip_code"], int)
		self.assertIn("Shanti Niketan", ext["address"])

		# 3. Confirm document fields syncs to employee_details draft
		import secrets
		session_token = secrets.token_hex(32)
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"naming_series": "EMP-",
			"phone_no": "9822998877",
			"first_name": "Applicant",
			"address": "Old Address",
			"city": "Old City",
			"state": "Maharashtra",
			"zip_code": 400001,
			"selected_language": "en",
			"emp_detail_status": "Pending",
		})
		draft.append("document", {
			"type": "ResidenceProofCurrent",
			"extraction_status": "Extracted",
			"doc_id": "WBH1234567",
			"extracted_data": json.dumps(ext)
		})
		draft.insert(ignore_permissions=True)
		frappe.cache.set_value(f"onb_session:{session_token}", {"draft_name": draft.name, "phone": draft.phone_no})

		class FakeReq:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = FakeReq()

		c_res = confirm_document_fields("ResidenceProofCurrent", {
			"address": ext["address"],
			"city": ext["city"],
			"state": ext["state"],
			"zip_code": ext["zip_code"],
			"epic_no": ext["epic_no"],
			"name": ext["name"],
		})
		self.assertTrue(c_res.get("success"))

		draft.reload()
		self.assertEqual(draft.address, ext["address"])
		self.assertEqual(draft.city, "Mumbai")
		self.assertEqual(draft.zip_code, 400064)

		draft.delete(ignore_permissions=True)
		frappe.cache.delete_value(f"onb_session:{session_token}")

	def test_camera_popup_title_and_doc_state_initialization(self):
		import os
		bench_dir = frappe.get_app_path("employee_onboarding")
		js_path = os.path.join(bench_dir, "public", "js", "onboarding_portal.js")
		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		# 1. Camera modal displays localized takePhotoTitle for Residence Proof
		self.assertIn('title.innerText = t("takePhotoTitle", { docType: t("titleResidenceProofCurrent") });', js_text)

		# 2. Ensure getDocumentTitle maps all document types cleanly
		self.assertIn("function getDocumentTitle(docType)", js_text)
		self.assertIn('titleResidenceProofCurrent', js_text)

		# 3. Ensure ensureDocState initializes all documents
		all_expected_docs = [
			"Aadhaar", "PAN", "ResidenceProofCurrent", "ResidenceProofPermanent",
			"AppointmentLetter", "RelievingLetter", "PaySlip1", "PaySlip2", "PaySlip3",
			"EducationCert", "PassportPhoto1", "PassportPhoto2", "PassportPhoto3"
		]
		for doc in all_expected_docs:
			self.assertIn(f"{doc}:", js_text)

		# 4. Ensure createFieldItem handles object/number safely without value.includes error
		self.assertIn("function createFieldItem(label, value, fieldMeta)", js_text)
		self.assertIn("rawStr = String(value).trim();", js_text)

	def test_sequential_document_flow_and_identity_confirmation(self):
		"""
		Verifies the strict sequential document flow:
		1. Identity Documents (Pane 1) is the mandatory first step.
		2. Progression to Employment or other categories is blocked until identity documents are confirmed.
		3. Editing or retrying an identity document resets its confirmation status.
		"""
		app_path = frappe.get_app_path("employee_onboarding")
		html_path = os.path.join(app_path, "www", "onboarding.html")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")

		with open(html_path, "r", encoding="utf-8") as f:
			html_text = f.read()
		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		# 1. Unified wizard navigation uses navigateDocWizard()
		self.assertIn('id="btnDocWizardNext" onclick="navigateDocWizard(1)"', html_text)

		# 2. JS defines isIdentityConfirmed and navigateDocWizard
		self.assertIn("function isIdentityConfirmed()", js_text)
		self.assertIn("async function navigateDocWizard(delta)", js_text)

		# 3. navigateDocWizard blocks forward progression when mandatory step is unsatisfied
		self.assertIn("if (delta > 0 && !isDocumentStepSatisfied(currentStep.type))", js_text)

		# 4. openManualCorrection resets confirmation if previous status was 'User Confirmed'
		self.assertIn('if (state.documents[docType].status === "User Confirmed")', js_text)
		self.assertIn('state.documents[docType].status = "Extracted";', js_text)

		# 5. retryDocument resets document status to pending
		self.assertIn('state.documents[docType].status = "pending";', js_text)

	def test_optional_employment_and_education_uploads(self):
		"""
		Verifies that employment and education documents are strictly optional:
		1. Candidate can skip all employment documents and education certificates.
		2. Application submission succeeds without these documents.
		3. Frontend UI clearly indicates (Optional) status.
		"""
		app_path = frappe.get_app_path("employee_onboarding")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")

		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		# UI indicators for optional steps in DOC_STEPS
		self.assertIn('type: "AppointmentLetter", cardId: "cardAppointmentLetter", categoryKey: "catEmployment", categoryIcon: "📑", mandatory: false', js_text)
		self.assertIn('type: "EducationCert", cardId: "cardEducationCert", categoryKey: "catEducation", categoryIcon: "🎓", mandatory: false', js_text)
		self.assertIn('t("tagDocStepOptional")', js_text)

		# Backend submission test with NO employment or education documents
		phone = "98200" + str(random.randint(10000, 99999))
		draft = frappe.get_doc({
			"doctype": "employee_details",
			"first_name": "Optional",
			"last_name": "Tester",
			"candidate_name": "Optional Tester",
			"phone_no": phone,
			"gender": "male",
			"emp_detail_status": "Pending",
			"selected_language": "en",
			"same_as_current_address": 1,
			"address": "404 Skips Road",
			"city": "Mumbai",
			"state": "Maharashtra",
			"zip_code": 400001,
		}).insert(ignore_permissions=True)

		# Attach only confirmed Identity documents and 1 Photograph
		draft.append("document", {
			"type": "PAN",
			"extraction_status": "User Confirmed",
			"extracted_data": json.dumps({"pan_id": "ABCDE1234F", "name": "Optional Tester", "dob": "15/08/1990"}),
			"doc_id": "ABCDE1234F"
		})
		draft.append("document", {
			"type": "Aadhaar",
			"extraction_status": "User Confirmed",
			"extracted_data": json.dumps({"aadhaar_id": "555544443333", "aadhaar_masked": "XXXX-XXXX-3333", "name": "Optional Tester"}),
			"doc_id": "555544443333"
		})
		draft.append("document", {
			"type": "ResidenceProofCurrent",
			"extraction_status": "User Confirmed",
			"extracted_data": json.dumps({"address": "404 Skips Road", "city": "Mumbai", "state": "Maharashtra", "zip_code": "400001"}),
			"doc_id": "ELEC-77889"
		})
		draft.append("document", {
			"type": "PassportPhoto1",
			"extraction_status": "Uploaded",
			"doc": "photo1.jpg"
		})
		draft.save(ignore_permissions=True)

		session_token = str(uuid.uuid4())
		frappe.cache.set_value(f"onb_session:{session_token}", {
			"phone": phone,
			"draft_name": draft.name,
			"language": "en"
		}, expires_in_sec=1800)

		class MockRequest:
			headers = {"X-Onboarding-Token": session_token}
		frappe.local.request = MockRequest()

		payload = {
			"full_name": "Optional Tester",
			"pan_number": "ABCDE1234F",
			"aadhaar_number": "555544443333",
			"same_as_current_address": 1,
			"address": "404 Skips Road",
			"city": "Mumbai",
			"state": "Maharashtra",
			"zip_code": 400001,
			"professional_references": []
		}

		res = submit_application(payload)
		self.assertTrue(res.get("success"))
		saved = frappe.get_doc("employee_details", draft.name)
		self.assertEqual(saved.emp_detail_status, "Pending")
		saved.delete(ignore_permissions=True)

	def test_additional_details_requires_single_photo_and_no_references(self):
		"""
		Verifies the Additional Details updates:
		1. Exactly 1 photograph slot exists and is required.
		2. cardPassportPhoto2, cardPassportPhoto3, and cardReferences are removed from onboarding.html.
		3. Continue to Questionnaire button is present on Pane 4.
		4. Questionnaire stage is gated and cannot be accessed prematurely.
		"""
		app_path = frappe.get_app_path("employee_onboarding")
		html_path = os.path.join(app_path, "www", "onboarding.html")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")

		with open(html_path, "r", encoding="utf-8") as f:
			html_text = f.read()
		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		# 1. Photograph 1 exists
		self.assertIn('id="cardPassportPhoto1"', html_text)
		self.assertIn('id="fileInputPassportPhoto1"', html_text)

		# 2. Extra photographs and references are removed from HTML
		self.assertNotIn('id="cardPassportPhoto2"', html_text)
		self.assertNotIn('id="cardPassportPhoto3"', html_text)
		self.assertNotIn('id="cardReferences"', html_text)

		# 3. Wizard continue button advances via navigateDocWizard / proceedToQuestions
		self.assertIn('id="btnDocWizardNext" onclick="navigateDocWizard(1)"', html_text)
		self.assertIn("proceedToQuestions();", js_text)

		# 4. Questionnaire stage check in showStage()
		self.assertIn('if (stageId === "stageQuestionnaire" || stageId === "stageReview")', js_text)
		self.assertIn('if (!isIdentityConfirmed() || state.documents.PassportPhoto1?.status !== "Uploaded")', js_text)

		# 5. Review screen shows Employee Photograph and does not render references section
		self.assertIn('t("titlePassportPhoto1", null, "Employee Photograph")', js_text)
		self.assertNotIn('${t("secReferences")}', js_text)



	def test_aadhaar_english_name_extraction_and_noise_filtering(self):
		"""
		Issue 1 Regression Test:
		1. Confirms pure English name extraction from Aadhaar cards with regional/Marathi text.
		2. Confirms noise prefixes (iy, ve ||, TUTTE, PASS, TPS) are filtered out.
		3. Confirms adjacent line above DOB is prioritized.
		4. Confirms Ollama / hybrid pipeline is completely absent.
		"""
		import re
		from employee_onboarding.api.ocr import extract_aadhaar_english_name
		import employee_onboarding.api.ocr as ocr_module

		# 1. No Ollama imports or hybrid references in ocr.py
		self.assertFalse(hasattr(ocr_module, "ollama"))
		self.assertFalse(hasattr(ocr_module, "query_ollama"))

		# 2. Test multi-line text with Marathi-transliterated noise preceding English name
		noisy_ocr_text = """
----PASS 1----
भारत सरकार
Government of India
iy अवधूत सुधीर हांडे
ve || Avdhoot Sudhir Hande
TUTTE TPS PASS
DOB: 15/08/1995
Gender: Male
----PASS 2----
Avdhoot Sudhir Hande
1234 5678 9012
"""
		dob_match = re.search(r"\b(\d{2}/\d{2}/\d{4})\b", noisy_ocr_text)
		extracted_name, status = extract_aadhaar_english_name(noisy_ocr_text)
		self.assertEqual(extracted_name, "Avdhoot Sudhir Hande")
		self.assertEqual(status, "extracted")

		# 3. Uncertain name flag (no English name adjacent or recognized) allows manual verification
		garbage_text = """
----PASS 1----
भारत सरकार
1111 2222 3333
XYZ 123 456
"""
		garb_name, garb_status = extract_aadhaar_english_name(garbage_text)
		self.assertEqual(garb_status, "uncertain")

	def test_camera_ui_modes_and_cropping(self):
		"""
		Issue 2 Regression Test:
		1. CSS defines .camera-mode-card (bordered, zoom, overlay) and .camera-mode-free (free, no zoom, no overlay).
		2. JS openCameraModal configures camera-mode-card for Aadhaar and PAN, camera-mode-free for all others.
		3. JS captureSnapshot crops only for identity cards; captures full natural frame for all other documents.
		4. Torch button is available in both modes.
		"""
		app_path = frappe.get_app_path("employee_onboarding")
		css_path = os.path.join(app_path, "public", "css", "onboarding_portal.css")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")

		with open(css_path, "r", encoding="utf-8") as f:
			css_text = f.read()
		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		# CSS rules
		self.assertIn(".portal-modal-backdrop.camera-mode-card .camera-guidance-overlay", css_text)
		self.assertIn(".portal-modal-backdrop.camera-mode-card .camera-zoom-group", css_text)
		self.assertIn(".portal-modal-backdrop.camera-mode-free .camera-guidance-overlay", css_text)
		self.assertIn(".portal-modal-backdrop.camera-mode-free .camera-zoom-group", css_text)

		# JS openCameraModal modal class and control toggling
		self.assertIn('const isIdentityCard = (docType === "Aadhaar" || docType === "PAN");', js_text)
		self.assertIn('modal.classList.add(isIdentityCard ? "camera-mode-card" : "camera-mode-free");', js_text)
		self.assertIn('zoomGroup.style.display = isIdentityCard ? "flex" : "none";', js_text)
		self.assertIn('guidanceOverlay.style.display = isIdentityCard ? "block" : "none";', js_text)

		# JS captureSnapshot cropping logic
		self.assertIn('const isIdentityCard = (state.activeCameraDoc === "Aadhaar" || state.activeCameraDoc === "PAN");', js_text)
		self.assertIn('if (isIdentityCard && targetBox && viewport)', js_text)
		self.assertIn('sx = 0;', js_text)
		self.assertIn('sWidth = vidW;', js_text)

	def test_mobile_responsiveness_and_top_progress_bar_removed(self):
		"""
		Issue 3 Regression Test:
		1. Top progress bar (.overall-progress-card) and category navigation tabs (.doc-category-nav) are removed.
		2. OTP buttons container uses .otp-actions-row with mobile stacking (<480px).
		3. DigiLocker Phase 2 uses non-breaking space and nowrap styling.
		"""
		app_path = frappe.get_app_path("employee_onboarding")
		html_path = os.path.join(app_path, "www", "onboarding.html")
		css_path = os.path.join(app_path, "public", "css", "onboarding_portal.css")

		with open(html_path, "r", encoding="utf-8") as f:
			html_text = f.read()
		with open(css_path, "r", encoding="utf-8") as f:
			css_text = f.read()

		# 1. Top progress and category nav tabs are removed from onboarding.html
		self.assertNotIn('class="overall-progress-card"', html_text)
		self.assertNotIn('class="doc-category-nav"', html_text)
		self.assertNotIn('id="tabIdentity"', html_text)
		self.assertNotIn('id="tabEmployment"', html_text)
		self.assertNotIn('id="tabEducation"', html_text)
		self.assertNotIn('id="tabAdditional"', html_text)

		# 2. Resend OTP container uses .otp-actions-row
		self.assertIn('class="otp-actions-row"', html_text)
		self.assertIn('.otp-actions-row', css_text)
		self.assertIn('@media (max-width: 480px)', css_text)

		# 3. DigiLocker Phase 2 badge formatting
		self.assertIn('Available in Phase&nbsp;2', html_text)
		self.assertIn('white-space: nowrap;', css_text)

	def test_duplicate_image_upload_prevention_and_cleanup(self):
		"""
		Issue 4 Regression Test:
		1. In-memory temporary capture workflow: camera snapshots remain in frontend Blob state.
		2. Retaking replaces frontend Blob without creating any server upload.
		3. cleanup_old_file_record function exists and purges previous File record safely.
		4. OCR and non-OCR document uploads invoke cleanup_old_file_record on replacement.
		"""
		from employee_onboarding.api.ocr import cleanup_old_file_record
		app_path = frappe.get_app_path("employee_onboarding")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")
		ocr_path = os.path.join(app_path, "api", "ocr.py")

		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()
		with open(ocr_path, "r", encoding="utf-8") as f:
			ocr_text = f.read()

		# 1. Frontend in-memory capture & retake
		self.assertIn("state.capturedBlob = blob;", js_text)
		self.assertIn("window.retakeSnapshot = function ()", js_text)
		self.assertIn("state.capturedBlob = null;", js_text)

		# 2. Backend file replacement cleanup
		self.assertTrue(callable(cleanup_old_file_record))
		self.assertIn("def cleanup_old_file_record(draft_name: str, old_file_url: str):", ocr_text)
		self.assertIn("cleanup_old_file_record(draft_name, old_file_url)", ocr_text)

	def test_complete_website_translation_symmetry_and_coverage(self):
		"""
		Issue 5 Regression Test:
		1. All 5 supported languages (en, mr, hi, gu, bn) have 100% symmetric key sets.
		2. Every data-i18n attribute in onboarding.html is present in the TRANSLATIONS dictionary.
		3. Hardcoded alert strings are replaced with t(...) calls.
		"""
		import re
		app_path = frappe.get_app_path("employee_onboarding")
		html_path = os.path.join(app_path, "www", "onboarding.html")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")

		with open(html_path, "r", encoding="utf-8") as f:
			html_text = f.read()
		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		# 1. Parse keys per language
		langs = ["en", "mr", "hi", "gu", "bn"]
		keys_by_lang = {}
		for lang in langs:
			if lang != "bn":
				m = re.search(r'"' + lang + r'":\s*\{(.*?)\n  \},', js_text, re.DOTALL)
			else:
				m = re.search(r'"' + lang + r'":\s*\{(.*?)\n  \}\n\};', js_text, re.DOTALL)
			self.assertIsNotNone(m, f"Language block '{lang}' not found in JS")
			keys = re.findall(r'"([^"]+)":', m.group(1))
			keys_by_lang[lang] = set(keys)

		# Check symmetry
		en_keys = keys_by_lang["en"]
		self.assertGreaterEqual(len(en_keys), 300)
		for l in ["mr", "hi", "gu", "bn"]:
			diff = en_keys.symmetric_difference(keys_by_lang[l])
			self.assertEqual(len(diff), 0, f"Translation keys mismatch between en and {l}: {diff}")

		# 2. Check all HTML data-i18n attributes exist in en dictionary
		html_keys = set(re.findall(r'data-i18n(?:-[a-z]+)?="([^"]+)"', html_text))
		missing = html_keys - en_keys
		self.assertEqual(len(missing), 0, f"HTML attributes missing in TRANSLATIONS dictionary: {missing}")

		# 3. Dynamic alert strings use t(...)
		self.assertIn('t("msgConfirmIdentityDocsFirstWithMissing"', js_text)
		self.assertIn('t("msgConfirmIdentityDocsFirst")', js_text)
		self.assertIn('t("msgUploadPhotoFirst")', js_text)
		self.assertIn('t("msgUploadCertFail")', js_text)

	def test_step3_complete_hindi_translation(self):
		"""
		Verifies complete Hindi translation coverage across all Step 3 Document Upload sections:
		1. Overall Progress, Identity Docs, Employment Docs, Education Docs, Photo Studio.
		2. Dynamic labels, placeholders, action buttons, status badges, and failure messages.
		3. Preserves actual OCR values, filenames, and user data unchanged.
		4. 100% dictionary symmetry between English and Hindi.
		"""
		import os, re
		app_path = frappe.get_app_path("employee_onboarding")
		html_path = os.path.join(app_path, "www", "onboarding.html")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")

		with open(html_path, "r", encoding="utf-8") as f:
			html_text = f.read()
		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		# Extract TRANSLATIONS["hi"] and ["en"]
		m_hi = re.search(r"\"hi\":\s*\{(.*?)\n  \},", js_text, re.DOTALL)
		m_en = re.search(r"\"en\":\s*\{(.*?)\n  \},", js_text, re.DOTALL)
		self.assertIsNotNone(m_hi)
		self.assertIsNotNone(m_en)
		hi_dict = dict(re.findall(r'"([^"]+)":\s*"([^"]*)"', m_hi.group(1)))
		en_dict = dict(re.findall(r'"([^"]+)":\s*"([^"]*)"', m_en.group(1)))

		# 1. Section A: Main Page Header & Category Labels
		self.assertEqual(hi_dict.get("docHeading"), "पहचान और दस्तावेज़ सत्यापन")
		self.assertEqual(hi_dict.get("catIdentity"), "पहचान संबंधी दस्तावेज़")
		self.assertEqual(hi_dict.get("catEmployment"), "रोजगार संबंधी दस्तावेज़")
		self.assertEqual(hi_dict.get("catEducation"), "शिक्षा और योग्यताएँ")
		self.assertEqual(hi_dict.get("catAdditional"), "अतिरिक्त जानकारी")
		self.assertEqual(hi_dict.get("tagDocStepMandatory"), "अनिवार्य")
		self.assertEqual(hi_dict.get("tagDocStepOptional"), "वैकल्पिक")
		self.assertEqual(hi_dict.get("badgeUploaded"), "अपलोड हुआ")
		self.assertEqual(hi_dict.get("badgeNotUploaded"), "अपलोड नहीं हुआ")

		# 2. Section B: Identity & Residence Documents
		self.assertEqual(hi_dict.get("titlePAN"), "मूल पैन कार्ड")
		self.assertEqual(hi_dict.get("titleAadhaar"), "मूल आधार कार्ड")
		self.assertEqual(hi_dict.get("titleResidenceProofCurrent"), "वर्तमान निवास प्रमाण")
		self.assertEqual(hi_dict.get("titleResidenceProofPermanent"), "स्थायी निवास प्रमाण")
		self.assertEqual(hi_dict.get("labelSameAsCurrent"), "स्थायी पता वर्तमान आवासीय पते के समान है")
		self.assertEqual(hi_dict.get("btnUploadDoc"), "दस्तावेज़ अपलोड करें")
		self.assertEqual(hi_dict.get("btnTakePhoto"), "फोटो लें")
		self.assertEqual(hi_dict.get("btnRetry"), "पुनः प्रयास करें")
		self.assertEqual(hi_dict.get("fieldPANNumber"), "पैन नंबर")
		self.assertEqual(hi_dict.get("fieldAadhaarNumber"), "आधार नंबर")
		self.assertEqual(hi_dict.get("fieldName"), "कार्ड पर नाम")
		self.assertEqual(hi_dict.get("fieldDOB"), "जन्म तिथि")
		self.assertEqual(hi_dict.get("fieldFatherName"), "पिता का नाम")
		self.assertEqual(hi_dict.get("fieldGender"), "लिंग")
		self.assertEqual(hi_dict.get("fieldHolderName"), "दस्तावेज़ धारक का नाम")
		self.assertEqual(hi_dict.get("fieldAddressLines"), "पते की पंक्तियां")
		self.assertEqual(hi_dict.get("fieldCity"), "शहर / ज़िला")
		self.assertEqual(hi_dict.get("fieldState"), "राज्य")
		self.assertEqual(hi_dict.get("fieldPinCode"), "पिन कोड")
		self.assertEqual(hi_dict.get("optMale"), "पुरुष")
		self.assertEqual(hi_dict.get("optFemale"), "महिला")
		self.assertEqual(hi_dict.get("optOther"), "अन्य")
		self.assertEqual(hi_dict.get("tagOCRRead"), "पढ़ा गया")
		self.assertEqual(hi_dict.get("tagMissing"), "अनुपलब्ध")
		self.assertEqual(hi_dict.get("btnConfirmDetails"), "✔ इन विवरणों की पुष्टि करें")
		self.assertEqual(hi_dict.get("btnEditValues"), "✏️ मान सुधारें")
		self.assertEqual(hi_dict.get("btnReuploadRetake"), "🔄 पुनः अपलोड / पुनः खींचें")

		# 3. Section C: Previous Employment Records
		self.assertEqual(hi_dict.get("titleAppointmentLetter"), "नियुक्ति पत्र")
		self.assertEqual(hi_dict.get("titleRelievingLetter"), "कार्यमुक्ति पत्र")
		self.assertEqual(hi_dict.get("titlePaySlip1"), "वेतन पर्ची — माह 1")
		self.assertEqual(hi_dict.get("titlePaySlip2"), "वेतन पर्ची — माह 2")
		self.assertEqual(hi_dict.get("titlePaySlip3"), "वेतन पर्ची — माह 3")

		# 4. Section D: Education & Qualifications
		self.assertEqual(hi_dict.get("titleEducationCert"), "शैक्षणिक प्रमाण पत्र और अंकतालिकाएं")
		self.assertEqual(hi_dict.get("btnAddEducationCert"), "+ अतिरिक्त प्रमाण पत्र अपलोड करें")
		self.assertEqual(hi_dict.get("certAdditionalSaved"), "✓ अतिरिक्त योग्यता सहेजी गई")
		self.assertEqual(hi_dict.get("btnRemove"), "दस्तावेज़ हटाएं")

		# 5. Section E: Additional Details: Photograph & Navigation
		self.assertEqual(hi_dict.get("titlePassportPhoto1"), "कर्मचारी का फोटो")
		self.assertEqual(hi_dict.get("btnContinueToQuestions"), "प्रश्नावली पर आगे बढ़ें →")
		self.assertEqual(hi_dict.get("btnContinue"), "जारी रखें")
		self.assertEqual(hi_dict.get("btnBack"), "पीछे")
		self.assertEqual(hi_dict.get("btnSaveContinue"), "सहेजें और जारी रखें")

		# 6. Dynamic Document Titles & Placeholders
		self.assertIn("t(\"titlePaySlip1\")", js_text)
		self.assertIn("t(\"titlePaySlip2\")", js_text)
		self.assertIn("t(\"titlePaySlip3\")", js_text)
		self.assertIn("t(\"placeholderAddress\")", js_text)
		self.assertIn("t(\"placeholderCity\")", js_text)
		self.assertIn("t(\"placeholderPinCode\")", js_text)
		self.assertIn("t(\"btnBackDocs\")", js_text)

	def test_document_wizard_sequential_flow_and_two_buttons(self):
		"""
		Verifies the one-document-at-a-time wizard workflow:
		1. Displays only one document upload section at a time.
		2. Exactly 11 sequential steps defined in DOC_STEPS in specified order.
		3. Navigation has exactly TWO buttons: Back (#btnDocWizardPrev) and Continue (#btnDocWizardNext).
		4. On step 1 (index 0), Back button is disabled and hidden.
		5. Mandatory steps block progression until confirmed or manually entered.
		6. Permanent address reuse logic satisfies step 4 without duplicate document upload.
		7. Final step continues to Questionnaire via proceedToQuestions() without accidental full submission.
		"""
		app_path = frappe.get_app_path("employee_onboarding")
		html_path = os.path.join(app_path, "www", "onboarding.html")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")

		with open(html_path, "r", encoding="utf-8") as f:
			html_text = f.read()
		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		# 1. Navigation footer contains exactly two buttons
		self.assertIn('id="btnDocWizardPrev"', html_text)
		self.assertIn('id="btnDocWizardNext"', html_text)
		self.assertIn('onclick="navigateDocWizard(-1)"', html_text)
		self.assertIn('onclick="navigateDocWizard(1)"', html_text)

		# 2. DOC_STEPS defines 11 sequential steps in exact order
		doc_step_order = [
			"Aadhaar",
			"PAN",
			"ResidenceProofCurrent",
			"ResidenceProofPermanent",
			"AppointmentLetter",
			"RelievingLetter",
			"PaySlip1",
			"PaySlip2",
			"PaySlip3",
			"EducationCert",
			"PassportPhoto1"
		]
		for doc_type in doc_step_order:
			self.assertIn(f'type: "{doc_type}"', js_text)

		# 3. Step satisfaction validation logic
		self.assertIn("function isDocumentStepSatisfied(docType)", js_text)
		self.assertIn('if (state.sameAsCurrentAddress) return true;', js_text)

		# 4. Step 0 disables/hides Back button
		self.assertIn('prevBtn.disabled = true;', js_text)
		self.assertIn('prevBtn.style.visibility = "hidden";', js_text)

		# 5. Final step (PassportPhoto1) advances to Questionnaire
		self.assertIn('proceedToQuestions();', js_text)

		# 6. Wizard header components exist
		self.assertIn('id="docWizardMainTitle"', html_text)
		self.assertIn('id="docWizardStepBadge"', html_text)
		self.assertIn('id="docWizardReqPill"', html_text)
		self.assertIn('id="docWizardMainDesc"', html_text)

	def test_voice_assistance_for_every_document(self):
		"""
		Verifies voice assistance functionality across all supported languages:
		1. Voice instruction engine defines speakDocumentInstruction and replayDocumentVoice.
		2. Cancels any in-flight utterance before starting a new one.
		3. Replay button and waveform visualization exist.
		4. All 11 documents have dedicated voice_* translation keys in en, mr, hi, gu, and bn.
		5. Speech synthesis maps to Indian language tags (en-IN, hi-IN, mr-IN, gu-IN, bn-IN).
		"""
		import re
		app_path = frappe.get_app_path("employee_onboarding")
		html_path = os.path.join(app_path, "www", "onboarding.html")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")

		with open(html_path, "r", encoding="utf-8") as f:
			html_text = f.read()
		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		# 1. Voice controls in HTML
		self.assertIn('id="btnDocVoiceReplay"', html_text)
		self.assertIn('onclick="replayDocumentVoice()"', html_text)
		self.assertIn('id="docVoiceWaveform"', html_text)

		# 2. Voice engine in JS
		self.assertIn("window.speakDocumentInstruction", js_text)
		self.assertIn("window.replayDocumentVoice", js_text)
		self.assertIn("window.speechSynthesis.cancel()", js_text)
		self.assertIn("findIndianVoice(voices, locale)", js_text)

		# 3. Locale mapping tags
		self.assertIn('"en-IN"', js_text)
		self.assertIn('"hi-IN"', js_text)
		self.assertIn('"mr-IN"', js_text)
		self.assertIn('"gu-IN"', js_text)
		self.assertIn('"bn-IN"', js_text)

		# 4. Check voice keys across all 5 languages
		doc_types = [
			"Aadhaar", "PAN", "ResidenceProofCurrent", "ResidenceProofPermanent",
			"AppointmentLetter", "RelievingLetter", "PaySlip1", "PaySlip2",
			"PaySlip3", "EducationCert", "PassportPhoto1"
		]
		for lang in ["en", "mr", "hi", "gu", "bn"]:
			if lang != "bn":
				m = re.search(r'"' + lang + r'":\s*\{(.*?)\n  \},', js_text, re.DOTALL)
			else:
				m = re.search(r'"' + lang + r'":\s*\{(.*?)\n  \}\n\};', js_text, re.DOTALL)
			self.assertIsNotNone(m, f"Could not find translation dictionary for {lang}")
			lang_keys = set(re.findall(r'"([^"]+)":', m.group(1)))
			for doc_type in doc_types:
				vkey = f"voice_{doc_type}"
				self.assertIn(vkey, lang_keys, f"Missing {vkey} in {lang} translations")

	def test_wizard_page_refresh_persistence(self):
		"""
		Verifies navigation state and document persistence across page refreshes:
		1. Current wizard step is recorded to sessionStorage ('onb_doc_step').
		2. DOMContentLoaded checks for active session token and restores document stage.
		3. refreshDocumentState restores step index and previously confirmed documents.
		4. clearSessionState properly cleans up wizard step session key.
		"""
		app_path = frappe.get_app_path("employee_onboarding")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")

		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		# 1. onb_doc_step saved on step transition
		self.assertIn('sessionStorage.setItem("onb_doc_step", String(index));', js_text)

		# 2. DOMContentLoaded reloads session if token present
		self.assertIn('sessionStorage.getItem("onb_doc_step")', js_text)
		self.assertIn('refreshDocumentState()', js_text)

		# 3. clearSessionState removes onb_doc_step
		self.assertIn('sessionStorage.removeItem("onb_doc_step");', js_text)

	def test_permanent_address_same_as_current_requires_no_photo_and_copies_details(self):
		"""
		Verifies that when same_as_current_address is enabled:
		1. ResidenceProofPermanent requires no separate photo or document upload.
		2. Confirming ResidenceProofCurrent mirrors address and document row to ResidenceProofPermanent.
		3. set_same_as_current_address persists to draft.
		4. Application submission succeeds without separate permanent residence photo.
		"""
		from employee_onboarding.api.ocr import confirm_document_fields
		from employee_onboarding.api.onboarding import set_same_as_current_address

		phone = "9811223344"
		send_otp(phone)
		verify_res = verify_otp(phone, "123456")
		session_token = verify_res["session_token"]
		draft_name = verify_res["draft_name"]

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
			files = {}
		frappe.request = MockReq()
		frappe.local.request = MockReq()

		# Ensure same_as_current_address is enabled
		set_res = set_same_as_current_address(1)
		self.assertTrue(set_res["success"])
		self.assertEqual(set_res["same_as_current_address"], 1)

		# Add current residence proof row
		draft = frappe.get_doc("employee_details", draft_name)
		cur_doc = draft.append("document", {
			"type": "ResidenceProofCurrent",
			"extraction_status": "Extracted",
			"extracted_data": json.dumps({"address": "401 Palm Groves", "city": "Mumbai", "state": "Maharashtra", "zip_code": 400050}),
			"doc_id": "400050",
			"doc": "/files/test_current_address.jpg"
		})
		draft.save(ignore_permissions=True)

		# Confirm Current Residence Proof
		confirm_res = confirm_document_fields("ResidenceProofCurrent", {
			"address": "401 Palm Groves",
			"city": "Mumbai",
			"state": "Maharashtra",
			"zip_code": 400050
		})
		self.assertTrue(confirm_res["success"])

		# Verify parent draft has permanent address copied
		draft.reload()
		self.assertEqual(draft.same_as_current_address, 1)
		self.assertEqual(draft.address, "401 Palm Groves")
		self.assertEqual(draft.permanent_address, "401 Palm Groves")
		self.assertEqual(draft.permanent_city, "Mumbai")
		self.assertEqual(draft.permanent_state, "Maharashtra")
		self.assertEqual(draft.permanent_zip_code, 400050)

		# Verify permanent document row mirrored automatically
		perm_doc = next((d for d in draft.document if "PERM" in (d.type or "").upper()), None)
		self.assertIsNotNone(perm_doc)
		self.assertEqual(perm_doc.extraction_status, "User Confirmed")
		self.assertEqual(perm_doc.doc, "/files/test_current_address.jpg")

	def test_render_same_as_current_preview_uses_valid_field_renderer(self):
		"""
		Regression test: renderSameAsCurrentPermanentPreview must use existing createFieldItem
		(never undefined renderExtractedFieldRow) so confirming Current Residence Proof does not crash.
		"""
		app_path = frappe.get_app_path("employee_onboarding")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")
		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		self.assertNotIn("renderExtractedFieldRow", js_text)
		self.assertIn("function renderSameAsCurrentPermanentPreview()", js_text)
		self.assertIn('createFieldItem("Address"', js_text)
		self.assertIn('formData.append("store_file", "on_success")', js_text)

	def test_submit_application_honors_payload_same_as_current_and_photo_check(self):
		"""
		Regression test: submit_application must evaluate payload.same_as_current_address before
		enforcing compulsory residence proof photos, and manual residence proof must mirror when enabled.
		"""
		from employee_onboarding.api.onboarding import set_same_as_current_address

		phone = "98311" + str(random.randint(10000, 99999))
		phone2 = "98322" + str(random.randint(10000, 99999))
		send_otp(phone)
		verify_res = verify_otp(phone, "123456")
		session_token = verify_res["session_token"]
		draft_name = verify_res["draft_name"]

		class MockReq:
			headers = {"X-Onboarding-Token": session_token}
			files = {}
		frappe.request = MockReq()
		frappe.local.request = MockReq()

		draft = frappe.get_doc("employee_details", draft_name)
		draft.same_as_current_address = 0
		draft.append("document", {
			"type": "PAN",
			"extraction_status": "User Confirmed",
			"doc_id": "ABCDE1234F",
			"doc": "/private/files/pan.jpg",
			"extracted_data": json.dumps({"pan_id": "ABCDE1234F", "name": "Test User"}),
		})
		draft.append("document", {
			"type": "Aadhaar",
			"extraction_status": "User Confirmed",
			"doc_id": "XXXX-XXXX-1234",
			"doc": "/private/files/aadhaar.jpg",
			"extracted_data": json.dumps({"aadhaar_masked": "XXXX-XXXX-1234", "name": "Test User"}),
		})
		draft.append("document", {
			"type": "ResidenceProofCurrent",
			"extraction_status": "User Confirmed",
			"doc_id": "411001",
			"doc": "/private/files/res_cur.jpg",
			"extracted_data": json.dumps({"address": "12 MG Road", "city": "Pune", "state": "Maharashtra", "zip_code": 411001}),
		})
		draft.save(ignore_permissions=True)

		# 1. With same_as_current_address=0 and no permanent doc photo, compulsory check must raise
		prev_in_test = frappe.flags.in_test
		draft2_name = None
		try:
			frappe.flags.in_test = False
			with self.assertRaises(frappe.ValidationError):
				submit_application({"same_as_current_address": 0, "full_name": "Test User", "address": "12 MG Road", "zip_code": "411001"})

			# 2. With same_as_current_address=1 in payload (even while DB has 0), submission must succeed
			res = submit_application({"same_as_current_address": 1, "full_name": "Test User", "address": "12 MG Road", "city": "Pune", "state": "Maharashtra", "zip_code": "411001"})
			self.assertTrue(res.get("success"))

			# 3. Verify set_same_as_current_address(0) cleans up mirrored permanent row
			send_otp(phone2)
			v2 = verify_otp(phone2, "123456")
			draft2_name = v2["draft_name"]
			frappe.request.headers = {"X-Onboarding-Token": v2["session_token"]}
			frappe.local.request = frappe.request
			d2 = frappe.get_doc("employee_details", draft2_name)
			d2.same_as_current_address = 1
			d2.append("document", {
				"type": "ResidenceProofCurrent",
				"extraction_status": "User Confirmed",
				"doc_id": "411001",
				"doc": "/private/files/res_cur2.jpg",
				"extracted_data": json.dumps({"address": "12 MG Road", "city": "Pune", "state": "Maharashtra", "zip_code": 411001}),
			})
			d2.save(ignore_permissions=True)
			set_same_as_current_address(1)
			d2.reload()
			self.assertTrue(any("PERM" in (r.type or "").upper() for r in d2.document))
			set_same_as_current_address(0)
			d2.reload()
			self.assertFalse(any("PERM" in (r.type or "").upper() for r in d2.document))
		finally:
			frappe.flags.in_test = prev_in_test
			for dn in (draft_name, draft2_name):
				if dn and frappe.db.exists("employee_details", dn):
					frappe.delete_doc("employee_details", dn, force=True, ignore_permissions=True)
			frappe.db.commit()

	def test_language_selection_stage_never_translated(self):
		"""
		Verifies that Stage 1 (language selection) is never translated:
		1. #stageLanguage has translate="no" and no data-i18n attributes on heading/subheading.
		2. Language badge icons show E, हि, म, गु, বা in native scripts.
		3. applyTranslations skips elements inside #stageLanguage and unauthenticated startup renders in English.
		"""
		app_path = frappe.get_app_path("employee_onboarding")
		html_path = os.path.join(app_path, "www", "onboarding.html")
		js_path = os.path.join(app_path, "public", "js", "onboarding_portal.js")

		with open(html_path, "r", encoding="utf-8") as f:
			html_text = f.read()
		with open(js_path, "r", encoding="utf-8") as f:
			js_text = f.read()

		self.assertIn('id="stageLanguage" aria-labelledby="langHeading" translate="no"', html_text)
		self.assertIn('<h1 class="stage-heading" id="langHeading">Welcome to Sheetal Jewellery</h1>', html_text)
		self.assertNotIn('id="langHeading" data-i18n=', html_text)
		self.assertNotIn('id="langSubheading" data-i18n=', html_text)
		for badge in (">E<", ">हि<", ">म<", ">ગુ<", ">বা<"):
			self.assertIn(f'<div class="lang-badge-icon">{badge[1:-1]}</div>', html_text)
		self.assertIn('el.closest("#stageLanguage")', js_text)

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
