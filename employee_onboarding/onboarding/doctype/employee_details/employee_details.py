# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

import json
import re
import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import getdate, now_datetime, nowdate


PHOTO_TYPE_PRIORITY = ("passportphoto1", "passportphoto2", "passportphoto3")


def resolve_employee_photo_from_docs(documents) -> str | None:
	"""Returns the attached photo URL from child document rows, prioritizing PassportPhoto1."""
	if not documents:
		return None
	by_type = {}
	fallback_photo = None
	for row in documents:
		file_url = (getattr(row, "doc", None) or "").strip()
		if not file_url:
			continue
		doc_type = (getattr(row, "type", None) or "").strip().lower()
		by_type.setdefault(doc_type, file_url)
		if not fallback_photo and "photo" in doc_type:
			fallback_photo = file_url

	for key in PHOTO_TYPE_PRIORITY:
		if key in by_type:
			return by_type[key]
	return fallback_photo


class employee_details(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from employee_onboarding.onboarding.doctype.employees_doc.employees_doc import employees_doc
		from employee_onboarding.onboarding.doctype.professional_reference.professional_reference import professional_reference
		from frappe.types import DF

		aadhaar_number: DF.Data | None
		address: DF.SmallText
		candidate_name: DF.Data | None
		city: DF.Data | None
		date_of_birth: DF.Date | None
		discrepancies_json: DF.Code | None
		document: DF.Table[employees_doc]
		email_id: DF.Data | None
		emergency_contact: DF.Data | None
		emp_detail_status: DF.Literal["Pending", "Submitted"]
		employee_photo: DF.AttachImage | None
		first_name: DF.Data
		gender: DF.Literal["male", "female", "other"]
		has_discrepancies: DF.Check
		hr_remarks: DF.SmallText | None
		hr_verification_status: DF.Literal["Pending Review", "In Review", "Verified", "Needs Clarification"]
		last_name: DF.Data | None
		naming_series: DF.Literal["EMP-"]
		pan_number: DF.Data | None
		permanent_address: DF.SmallText | None
		permanent_city: DF.Data | None
		permanent_state: DF.Data | None
		permanent_zip_code: DF.Int
		phone_no: DF.Data
		professional_references: DF.Table[professional_reference]
		references_json: DF.Code | None
		same_as_current_address: DF.Check
		selected_language: DF.Literal["mr", "hi", "en", "gu", "bn"]
		state: DF.Data | None
		verified_by: DF.Link | None
		verified_on: DF.Datetime | None
		zip_code: DF.Int
	# end: auto-generated types

	@property
	def full_name(self) -> str:
		"""
		Returns candidate confirmed full name if available;
		otherwise falls back to first_name and last_name for legacy compatibility.
		Filters out placeholder values like 'Applicant'.
		"""
		cand_name = getattr(self, "candidate_name", None)
		if cand_name and str(cand_name).strip() and str(cand_name).strip().lower() not in ("applicant", "none", "null"):
			return str(cand_name).strip()
		first = self.first_name or ""
		if str(first).strip().lower() in ("applicant", "none", "null"):
			first = ""
		last = self.last_name or ""
		combined = f"{first} {last}".strip()
		return combined

	def validate(self):
		self.translate_fields_to_english()
		self.validate_phone()
		self.validate_pan()
		self.validate_email()
		self.validate_date_of_birth()
		self.validate_aadhaar()
		self.sync_employee_photo()
		self.sync_hr_verification_audit()

	def sync_employee_photo(self):
		"""Populate employee_photo from PassportPhoto child rows if not explicitly set."""
		if not getattr(self, "employee_photo", None):
			photo_url = resolve_employee_photo_from_docs(self.get("document"))
			if photo_url:
				self.employee_photo = photo_url

	def sync_hr_verification_audit(self):
		"""Track verifier and timestamp when HR marks the profile as Verified."""
		status = getattr(self, "hr_verification_status", None)
		if status == "Verified":
			if not getattr(self, "verified_by", None):
				self.verified_by = frappe.session.user
			if not getattr(self, "verified_on", None):
				self.verified_on = now_datetime()
		elif status in ("Pending Review", "Needs Clarification"):
			self.verified_by = None
			self.verified_on = None

	def translate_fields_to_english(self):
		from employee_onboarding.utils.translator import translate_doc_fields
		translate_doc_fields(self)

	def validate_email(self):
		if self.email_id:
			from employee_onboarding.utils.translator import translate_email
			self.email_id = translate_email(self.email_id)
			if not re.match(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$", self.email_id):
				frappe.throw(_("Invalid email address: {0}").format(self.email_id))

	def validate_phone(self):
		if self.phone_no:
			digits = re.sub(r"[^\d]", "", str(self.phone_no))
			if len(digits) > 10 and digits.startswith("91"):
				digits = digits[2:]
			elif len(digits) > 10 and digits.startswith("0"):
				digits = digits[1:]
			if not re.match(r"^[6-9]\d{9}$", digits):
				frappe.throw(_("Invalid Indian phone number: {0}").format(self.phone_no))
			self.phone_no = digits

	def validate_pan(self):
		if self.pan_number:
			pan = str(self.pan_number).strip().upper()
			if not re.match(r"^[A-Z]{5}[0-9]{4}[A-Z]$", pan):
				frappe.throw(_("Invalid PAN number format: {0}").format(self.pan_number))
			self.pan_number = pan

	def validate_date_of_birth(self):
		if self.date_of_birth:
			dob = getdate(self.date_of_birth)
			today = getdate(nowdate())
			if dob >= today:
				frappe.throw(_("Date of birth cannot be in the future."))

	def validate_aadhaar(self):
		if self.aadhaar_number:
			raw = str(self.aadhaar_number).strip()
			digits = re.sub(r"\D", "", raw)
			if len(digits) == 12:
				from employee_onboarding.api.ocr import validate_verhoeff
				if not validate_verhoeff(digits):
					frappe.throw(_("Invalid 12-digit Aadhaar number checksum."))
				self.aadhaar_number = digits
			elif re.match(r"^[X*x]{4}[-\s]?[X*x]{4}[-\s]?\d{4}$", raw) or re.match(r"^XXXX-XXXX-\d{4}$", raw) or len(digits) == 4:
				pass
			else:
				frappe.throw(_("Invalid Aadhaar number format: must be 12 digits."))

	def onload(self):
		user = frappe.session.user
		if user != "Administrator" and not (set(frappe.get_roles(user)) & {"System Manager", "HR Manager"}):
			# Mask full Aadhaar number in desk view for unauthorized personnel
			if self.aadhaar_number and len(re.sub(r"\D", "", str(self.aadhaar_number))) == 12:
				digits = re.sub(r"\D", "", str(self.aadhaar_number))
				self.set_onload("is_aadhaar_masked", True)
				self.aadhaar_number = f"XXXX-XXXX-{digits[-4:]}"
			for row in self.get("document") or []:
				if (row.type or "").strip().lower() == "aadhaar":
					if row.doc_id and len(re.sub(r"\D", "", str(row.doc_id))) == 12:
						row_digits = re.sub(r"\D", "", str(row.doc_id))
						row.doc_id = f"XXXX-XXXX-{row_digits[-4:]}"
					if row.extracted_data:
						try:
							parsed = json.loads(row.extracted_data)
							for key in ("aadhaar_full", "aadhaar_id"):
								if parsed.get(key):
									k_digits = re.sub(r"\D", "", str(parsed[key]))
									if len(k_digits) >= 4:
										parsed[key] = f"XXXX-XXXX-{k_digits[-4:]}"
							raw_ex = parsed.get("raw_extracted")
							if isinstance(raw_ex, dict):
								for key in ("aadhaar_full", "aadhaar_id"):
									if raw_ex.get(key):
										k_digits = re.sub(r"\D", "", str(raw_ex[key]))
										if len(k_digits) >= 4:
											raw_ex[key] = f"XXXX-XXXX-{k_digits[-4:]}"
							row.extracted_data = json.dumps(parsed)
						except Exception:
							pass

	@frappe.whitelist()
	def toggle_document_verification(self, row_name: str | int, verify_state: str = "verified") -> dict:
		"""Toggle HR verification status on a single child document row."""
		self.check_permission("write")
		target_state = "verified" if str(verify_state).strip().lower() == "verified" else "not verified"
		matched = None
		for row in self.get("document") or []:
			if str(row.name) == str(row_name):
				matched = row
				break
		if not matched:
			frappe.throw(_("Document row {0} not found.").format(row_name))
		matched.doc_verify = target_state
		if target_state == "verified" and self.hr_verification_status == "Pending Review":
			self.hr_verification_status = "In Review"
		self.save()
		return {
			"success": True,
			"row_name": matched.name,
			"doc_verify": matched.doc_verify,
			"hr_verification_status": self.hr_verification_status,
		}

	@frappe.whitelist()
	def verify_all_documents(self) -> dict:
		"""Mark all attached/confirmed documents as verified by HR."""
		self.check_permission("write")
		updated_count = 0
		for row in self.get("document") or []:
			if row.doc or row.extraction_status in ("User Confirmed", "Manually Entered", "Uploaded"):
				if row.doc_verify != "verified":
					row.doc_verify = "verified"
					updated_count += 1
		self.hr_verification_status = "Verified"
		self.verified_by = frappe.session.user
		self.verified_on = now_datetime()
		self.save()
		return {
			"success": True,
			"updated_count": updated_count,
			"hr_verification_status": self.hr_verification_status,
		}

	@frappe.whitelist()
	def finalize_onboarding(self) -> dict:
		"""Mark all documents verified, set HR status to Verified, and finalize submission."""
		self.check_permission("write")
		for row in self.get("document") or []:
			if row.doc or row.extraction_status in ("User Confirmed", "Manually Entered", "Uploaded"):
				row.doc_verify = "verified"
		self.hr_verification_status = "Verified"
		self.verified_by = frappe.session.user
		self.verified_on = now_datetime()
		self.emp_detail_status = "Submitted"
		self.save()
		return {
			"success": True,
			"emp_detail_status": self.emp_detail_status,
			"hr_verification_status": self.hr_verification_status,
		}
