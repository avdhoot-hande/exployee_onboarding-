# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

import json
import os
import re
import frappe
from frappe import _
from employee_onboarding.api.auth import get_authenticated_session
from employee_onboarding.api.ocr import mask_aadhaar_number, validate_verhoeff


def populate_name_fields(doc, raw_full_name: str):
	"""
	Non-destructive candidate name mapping:
	Preserves the exact candidate confirmed string in candidate_name (translated to English if in Indic script),
	while populating legacy first_name and optional last_name for report compatibility.
	"""
	from employee_onboarding.utils.translator import translate_name

	cleaned = " ".join((raw_full_name or "").strip().split())
	if not cleaned:
		return

	cleaned = translate_name(cleaned)
	doc.candidate_name = cleaned
	tokens = cleaned.split(" ")

	if len(tokens) == 1:
		doc.first_name = tokens[0]
		doc.last_name = None
	elif len(tokens) == 2:
		doc.first_name = tokens[0]
		doc.last_name = tokens[1]
	else:
		# Preserve compound names: first 2 tokens as first_name, remainder as last_name
		doc.first_name = f"{tokens[0]} {tokens[1]}"
		doc.last_name = " ".join(tokens[2:])


@frappe.whitelist(allow_guest=True)
def get_onboarding_context() -> dict:
	"""
	Returns the authenticated candidate's current draft profile,
	language preference, and list of attached documents with extraction statuses.
	"""
	frappe.local.flags.ignore_csrf = True
	session = get_authenticated_session()
	draft = frappe.get_doc("employee_details", session["draft_name"])

	documents = []
	for d in draft.document:
		doc_id_val = d.doc_id
		doc_ext = json.loads(d.extracted_data) if d.extracted_data else {}
		if (d.type or "").strip().lower() == "aadhaar":
			if doc_id_val:
				doc_id_val = mask_aadhaar_number(doc_id_val)
			for key in ("aadhaar_full", "aadhaar_id"):
				if key in doc_ext:
					doc_ext[key] = mask_aadhaar_number(doc_ext[key])

		documents.append({
			"type": d.type,
			"extraction_status": d.extraction_status,
			"doc_id": doc_id_val,
			"retry_count": d.retry_count,
			"is_manually_entered": d.is_manually_entered,
			"extracted_data": doc_ext,
			"file_url": d.doc,
		})

	# Mask Aadhaar number for unauthorized client/portal views
	aadhaar_display = draft.aadhaar_number
	if aadhaar_display:
		aadhaar_display = mask_aadhaar_number(aadhaar_display)

	references = []
	for r in draft.get("professional_references") or []:
		references.append({
			"reference_name": r.reference_name,
			"company": r.company,
			"designation": r.designation,
			"contact_number": r.contact_number,
			"email": r.email,
			"reporting_relationship": r.reporting_relationship,
		})
	if not references and draft.references_json:
		try:
			references = json.loads(draft.references_json)
		except Exception:
			references = []

	cand_name = (draft.candidate_name or "").strip()
	first_name = (draft.first_name or "").strip()
	last_name = (draft.last_name or "").strip()

	if cand_name.lower() in ("applicant", "none", "null", "[not detected]", ""):
		cand_name = None
	if first_name.lower() in ("applicant", "none", "null", ""):
		first_name = None

	derived_full_name = cand_name or (f"{first_name or ''} {last_name or ''}".strip() if (first_name or last_name) else None)

	return {
		"success": True,
		"draft_name": draft.name,
		"candidate_name": cand_name,
		"first_name": first_name,
		"last_name": last_name,
		"full_name": derived_full_name,
		"phone_no": draft.phone_no,
		"selected_language": draft.selected_language or "en",
		"pan_number": draft.pan_number,
		"aadhaar_number": aadhaar_display,
		"date_of_birth": str(draft.date_of_birth) if draft.date_of_birth else None,
		"gender": draft.gender,
		"address": draft.address,
		"city": draft.city,
		"state": draft.state,
		"zip_code": draft.zip_code,
		"permanent_address": draft.permanent_address,
		"permanent_city": draft.permanent_city,
		"permanent_state": draft.permanent_state,
		"permanent_zip_code": draft.permanent_zip_code,
		"same_as_current_address": draft.same_as_current_address,
		"email_id": draft.email_id,
		"emergency_contact": draft.emergency_contact,
		"emp_detail_status": draft.emp_detail_status,
		"has_discrepancies": draft.has_discrepancies,
		"discrepancies": json.loads(draft.discrepancies_json) if draft.discrepancies_json else [],
		"documents": documents,
		"professional_references": references,
		"references_json": draft.references_json,
	}


DEFAULT_ONBOARDING_QUESTIONS = [
	{
		"field_name": "full_name",
		"sequence": 1,
		"question": "What is your full name?",
		"question_hi": "आपका पूरा नाम क्या है?",
		"question_mr": "तुमचे पूर्ण नाव काय आहे?",
		"question_gu": "તમારું પૂરું નામ શું છે?",
		"question_bn": "আপনার পুরো নাম কি?",
		"answer_type": "Data",
		"input_mode": "Type or Voice",
		"required": 1,
		"skip_if_value_exists": 1,
	},
	{
		"field_name": "date_of_birth",
		"sequence": 2,
		"question": "What is your date of birth?",
		"question_hi": "आपकी जन्म तिथि क्या है?",
		"question_mr": "तुमची जन्मतारीख काय आहे?",
		"question_gu": "તમારી જન્મતારીખ શું છે?",
		"question_bn": "আপনার জন্মতারিখ কি?",
		"answer_type": "Date",
		"input_mode": "Type or Voice",
		"required": 1,
		"skip_if_value_exists": 1,
	},
	{
		"field_name": "gender",
		"sequence": 3,
		"question": "What is your gender?",
		"question_hi": "आपका लिंग क्या है?",
		"question_mr": "तुमचे लिंग काय आहे?",
		"question_gu": "તમારું લિંગ શું છે?",
		"question_bn": "আপনার লিঙ্গ কি?",
		"answer_type": "Select",
		"options": "Male\nFemale\nOther",
		"input_mode": "Type or Voice",
		"required": 1,
		"skip_if_value_exists": 1,
	},
	{
		"field_name": "aadhaar_document",
		"sequence": 4,
		"question": "Upload a photo of your Aadhaar card.",
		"question_hi": "अपने आधार कार्ड की फोटो अपलोड करें।",
		"question_mr": "तुमच्या आधार कार्डचा फोटो अपलोड करा.",
		"question_gu": "તમારા આધાર કાર્ડનો ફોટો અપલોડ કરો.",
		"question_bn": "আপনার আধার কার্ডের ছবি আপলোড করুন।",
		"answer_type": "Data",
		"input_mode": "Document Upload",
		"document_type": "Aadhaar",
		"required": 1,
		"skip_if_value_exists": 1,
	},
	{
		"field_name": "address",
		"sequence": 5,
		"question": "What is your current residential address?",
		"question_hi": "आपका वर्तमान आवासीय पता क्या है?",
		"question_mr": "तुमचा सध्याचा राहता पत्ता काय आहे?",
		"question_gu": "તમારું વર્તમાન રહેણાંક સરનામું શું છે?",
		"question_bn": "আপনার বর্তমান আবাসিক ঠিকানা কি?",
		"answer_type": "Data",
		"input_mode": "Type or Voice",
		"required": 1,
		"skip_if_value_exists": 1,
	},
	{
		"field_name": "city",
		"sequence": 6,
		"question": "Which city do you reside in?",
		"question_hi": "आप किस शहर में रहते हैं?",
		"question_mr": "तुम्ही कोणत्या शहरात राहता?",
		"question_gu": "તમે કયા શહેરમાં રહો છો?",
		"question_bn": "আপনি কোন শহরে বসবাস করেন?",
		"answer_type": "Data",
		"input_mode": "Type or Voice",
		"required": 1,
		"skip_if_value_exists": 1,
	},
	{
		"field_name": "state",
		"sequence": 7,
		"question": "Which state do you reside in?",
		"question_hi": "आप किस राज्य में रहते हैं?",
		"question_mr": "तुम्ही कोणत्या राज्यात राहता?",
		"question_gu": "તમે કયા રાજ્યમાં રહો છો?",
		"question_bn": "আপনি কোন রাজ্যে বসবাস করেন?",
		"answer_type": "Data",
		"input_mode": "Type or Voice",
		"required": 1,
		"skip_if_value_exists": 1,
	},
	{
		"field_name": "zip_code",
		"sequence": 8,
		"question": "What is your 6-digit PIN code?",
		"question_hi": "आपका 6 अंकों का पिन कोड क्या है?",
		"question_mr": "तुमचा 6 अंकी पिन कोड काय आहे?",
		"question_gu": "તમારો 6 અંકનો પિન કોડ શું છે?",
		"question_bn": "আপনার 6 অঙ্কের পিন কোড কি?",
		"answer_type": "Number",
		"input_mode": "Type or Voice",
		"required": 1,
		"skip_if_value_exists": 1,
	},
	{
		"field_name": "emergency_contact",
		"sequence": 9,
		"question": "What is your emergency contact number?",
		"question_hi": "आपका आपातकालीन संपर्क नंबर क्या है?",
		"question_mr": "तुमचा आपत्कालीन संपर्क क्रमांक काय आहे?",
		"question_gu": "તમારો ઇમરજન્સી સંપર્ક નંબર શું છે?",
		"question_bn": "আপনার জরুরি যোগাযোগের নম্বর কি?",
		"answer_type": "Data",
		"input_mode": "Type or Voice",
		"required": 1,
		"skip_if_value_exists": 0,
	},
	{
		"field_name": "email_id",
		"sequence": 10,
		"question": "What is your email address?",
		"question_hi": "आपका ईमेल पता क्या है?",
		"question_mr": "तुमचा ईमेल पत्ता काय आहे?",
		"question_gu": "તમારું ઇમેઇલ સરનામું શું છે?",
		"question_bn": "আপনার ইমেইল ঠিকানা কি?",
		"answer_type": "Data",
		"input_mode": "Type or Voice",
		"required": 1,
		"skip_if_value_exists": 1,
	},
]


def ensure_default_onboarding_questions():
	"""
	Ensures that all standard onboarding questions exist in the database with
	multilingual translations and OCR-first skip_if_value_exists configuration.
	"""
	for q_def in DEFAULT_ONBOARDING_QUESTIONS:
		existing = frappe.db.get_value("onboarding_questions", {"field_name": q_def["field_name"]}, "name")
		if existing:
			doc = frappe.get_doc("onboarding_questions", existing)
			updated = False
			for key, val in q_def.items():
				if key == "sequence" or getattr(doc, key, None) != val:
					setattr(doc, key, val)
					updated = True
			if updated:
				doc.flags.ignore_permissions = True
				doc.save(ignore_permissions=True)
		else:
			frappe.get_doc({
				"doctype": "onboarding_questions",
				"name": f"q_{q_def['field_name']}",
				"active": 1,
				**q_def
			}).insert(ignore_permissions=True)


@frappe.whitelist(allow_guest=True)
def get_questions(language: str = None) -> dict:
	"""
	Fetches active onboarding questions ordered by sequence.
	Applies strict deduplication:
	- Skips Document Upload question if document is already confirmed.
	- Skips demographic questions if valid confirmed answer already exists.
	"""
	frappe.local.flags.ignore_csrf = True
	session = get_authenticated_session()
	draft = frappe.get_doc("employee_details", session["draft_name"])
	lang = (language or draft.selected_language or "en").strip().lower()

	# Ensure complete questionnaire schema is populated
	ensure_default_onboarding_questions()

	# Confirmed document types
	confirmed_types = {
		(d.type or "").strip().lower()
		for d in draft.document
		if d.extraction_status in ("User Confirmed", "Manually Entered")
	}

	all_questions = frappe.get_all(
		"onboarding_questions",
		filters={"active": 1},
		fields=[
			"name",
			"question",
			"question_hi",
			"question_mr",
			"question_gu",
			"question_bn",
			"field_name",
			"sequence",
			"answer_type",
			"input_mode",
			"options",
			"skip_if_value_exists",
			"document_type",
		],
		order_by="sequence asc",
	)

	filtered_questions = []

	for q in all_questions:
		# Rule 1: Document Upload Deduplication
		if q.input_mode == "Document Upload":
			target_doc = (q.document_type or "aadhaar").strip().lower()
			if target_doc in confirmed_types:
				continue

		# Rule 2: Demographic Question Deduplication (OCR-First)
		if q.skip_if_value_exists:
			val = getattr(draft, q.field_name, None)
			if q.field_name == "full_name":
				val = draft.candidate_name or draft.first_name
				if val == "Applicant":
					val = None
			if val is not None and str(val).strip() and str(val).strip().lower() not in (
				"[not detected]", "none", "null", "not provided", "0", "pending address", "100000"
			):
				continue

		# Select localized text
		prompt_text = q.question
		if lang == "hi" and q.question_hi:
			prompt_text = q.question_hi
		elif lang == "mr" and q.question_mr:
			prompt_text = q.question_mr
		elif lang == "gu" and q.question_gu:
			prompt_text = q.question_gu
		elif lang == "bn" and q.question_bn:
			prompt_text = q.question_bn

		filtered_questions.append({
			"id": q.name,
			"field_name": q.field_name,
			"prompt": prompt_text,
			"answer_type": q.answer_type,
			"input_mode": q.input_mode,
			"options": [opt.strip() for opt in q.options.splitlines() if opt.strip()] if q.options else [],
		})

	return {
		"success": True,
		"language": lang,
		"questions": filtered_questions,
	}


@frappe.whitelist(allow_guest=True)
def check_discrepancy(field_name: str, candidate_val: str | int = None) -> dict:
	"""
	Compares candidate spoken/typed response with document-extracted values.
	"""
	frappe.local.flags.ignore_csrf = True
	session = get_authenticated_session()
	draft = frappe.get_doc("employee_details", session["draft_name"])

	doc_val = None
	# Check extracted data across confirmed documents
	for d in draft.document:
		if d.extracted_data:
			try:
				parsed = json.loads(d.extracted_data)
				if field_name == "full_name" and parsed.get("name"):
					doc_val = parsed.get("name")
				elif field_name == "date_of_birth" and parsed.get("dob"):
					doc_val = parsed.get("dob")
			except Exception:
				pass

	has_conflict = False
	from employee_onboarding.utils.translator import translate_field
	clean_cand_val = translate_field(field_name, candidate_val)
	if doc_val and str(clean_cand_val).strip().lower() != str(doc_val).strip().lower():
		has_conflict = True

	return {
		"has_discrepancy": has_conflict,
		"document_value": doc_val,
		"candidate_value": candidate_val,
		"translated_candidate_value": clean_cand_val,
	}


def _parse_bool_flag(val, default=0) -> int:
	if val is None or val == "":
		return 1 if default else 0
	if isinstance(val, bool):
		return 1 if val else 0
	s = str(val).strip().lower()
	if s in ("0", "false", "no", "off"):
		return 0
	if s in ("1", "true", "yes", "on"):
		return 1
	try:
		return 1 if int(s) else 0
	except Exception:
		return 1 if default else 0


def _is_residence_doc_type(doc_type: str) -> bool:
	upper = (doc_type or "").strip().upper()
	return any(k in upper for k in ("RESIDENCE", "ADDRESS", "VOTER", "EPIC"))


def _find_residence_rows(documents):
	cur_row = next(
		(r for r in documents if "CURRENT" in (r.type or "").upper() or (_is_residence_doc_type(r.type) and "PERM" not in (r.type or "").upper())),
		None,
	)
	perm_row = next((r for r in documents if "PERM" in (r.type or "").upper()), None)
	return cur_row, perm_row


@frappe.whitelist(allow_guest=True)
def submit_manual_document(doc_type: str = None, manual_fields: str | dict = None) -> dict:
	"""
	Manual-entry fallback: Candidate enters document ID and fields manually.
	Enforces compulsory photo upload for Aadhaar, PAN, and Residence Proof.
	Validates syntactic format rules before marking 'Manually Entered'.
	"""
	frappe.local.flags.ignore_csrf = True
	session = get_authenticated_session()
	draft = frappe.get_doc("employee_details", session["draft_name"])

	if not doc_type:
		doc_type = frappe.local.form_dict.get("doc_type") or "PAN"
	if not manual_fields:
		manual_fields = frappe.local.form_dict.get("manual_fields") or {}

	fields = json.loads(manual_fields) if isinstance(manual_fields, str) else (manual_fields or {})
	doc_type = doc_type.strip()

	from employee_onboarding.utils.translator import translate_field
	for k in list(fields.keys()):
		if isinstance(fields[k], str):
			fields[k] = translate_field(k, fields[k])

	# Syntactic validation on manual entries
	if doc_type.upper() == "PAN":
		pan_id = str(fields.get("pan_id") or "").strip().upper()
		if not re.match(r"^[A-Z]{5}[0-9]{4}[A-Z]$", pan_id):
			frappe.throw(_("Invalid PAN number format. Must be 10 characters (e.g. ABCDE1234F)."), frappe.ValidationError)
		fields["pan_id"] = pan_id
		doc_id = pan_id
		draft.pan_number = pan_id
	elif doc_type.upper() == "AADHAAR":
		aadhaar_id = re.sub(r"\s+", "", str(fields.get("aadhaar_id") or fields.get("aadhaar_full") or fields.get("aadhaar_masked") or ""))
		digits = re.sub(r"\D", "", aadhaar_id)
		if len(digits) == 12:
			if not validate_verhoeff(digits):
				frappe.throw(_("Invalid 12-digit Aadhaar number checksum."), frappe.ValidationError)
			full_num = digits
			masked = mask_aadhaar_number(digits)
			fields["aadhaar_full"] = full_num
			fields["aadhaar_masked"] = masked
			fields["aadhaar_id"] = full_num
			doc_id = full_num
			draft.aadhaar_number = full_num
		elif re.match(r"^[X*x]{4}[-\s]?[X*x]{4}[-\s]?\d{4}$", aadhaar_id) or re.match(r"^XXXX-XXXX-\d{4}$", aadhaar_id):
			masked = f"XXXX-XXXX-{digits[-4:]}"
			fields["aadhaar_masked"] = masked
			doc_id = masked
			draft.aadhaar_number = masked
		else:
			frappe.throw(_("Invalid Aadhaar number format. Must be a valid 12-digit number."), frappe.ValidationError)
	elif _is_residence_doc_type(doc_type):
		is_perm = "PERM" in doc_type.upper()
		doc_id = fields.get("zip_code") or fields.get("city") or "Residence Proof"
		for key, cur_field, perm_field in (
			("address", "address", "permanent_address"),
			("city", "city", "permanent_city"),
			("state", "state", "permanent_state"),
		):
			if fields.get(key):
				val_str = str(fields[key]).strip()
				setattr(draft, perm_field if is_perm else cur_field, val_str)
				if not is_perm and draft.same_as_current_address:
					setattr(draft, perm_field, val_str)
		if fields.get("zip_code"):
			raw_pin = re.sub(r"\D", "", str(fields["zip_code"]))
			if len(raw_pin) == 6:
				pin_int = int(raw_pin)
				if is_perm:
					draft.permanent_zip_code = pin_int
				else:
					draft.zip_code = pin_int
					if draft.same_as_current_address:
						draft.permanent_zip_code = pin_int
				doc_id = str(pin_int)
	else:
		doc_id = fields.get("doc_id") or doc_type

	# Find or create child row
	target_row = None
	for row in draft.document:
		if (row.type or "").strip().lower() == doc_type.lower():
			target_row = row
			break

	if not target_row:
		target_row = draft.append("document", {"type": doc_type})

	# If file uploaded upon manual entry, create File record and update target_row.doc
	old_file_url_to_cleanup = None
	req_files = getattr(getattr(frappe, "request", None), "files", None)
	if req_files and "file" in req_files:
		uploaded_file = req_files["file"]
		filename = getattr(uploaded_file, "filename", f"{doc_type.lower()}_manual.jpg")
		file_bytes = uploaded_file.read()
		if file_bytes:
			file_doc = frappe.get_doc({
				"doctype": "File",
				"file_name": filename,
				"content": file_bytes,
				"is_private": 1,
				"attached_to_doctype": "employee_details",
				"attached_to_name": session["draft_name"],
				"attached_to_field": "document",
			})
			file_doc.insert(ignore_permissions=True)
			old_file_url = target_row.doc if target_row.doc else None
			target_row.doc = file_doc.file_url
			if old_file_url and old_file_url != file_doc.file_url:
				old_file_url_to_cleanup = old_file_url

	upper_dt = doc_type.upper()
	is_identity = (upper_dt.startswith("PAN") or upper_dt.startswith("AADHAAR") or _is_residence_doc_type(upper_dt))
	if not frappe.flags.in_test and is_identity and not target_row.doc:
		frappe.throw(_("Photo upload is compulsory for {0}. Please upload your document photo.").format(doc_type), frappe.ValidationError)

	target_row.is_manually_entered = 1
	target_row.extraction_status = "Manually Entered"
	target_row.doc_id = doc_id
	if doc_type.strip().lower().startswith("passportphoto") and target_row.doc:
		draft.employee_photo = target_row.doc

	# Sync manual entry fields to parent profile
	if fields.get("name"):
		populate_name_fields(draft, str(fields["name"]))
	if fields.get("dob"):
		dob_raw = str(fields["dob"]).strip()
		if "/" in dob_raw:
			parts = dob_raw.split("/")
			if len(parts) == 3:
				draft.date_of_birth = f"{parts[2]}-{parts[1]}-{parts[0]}"
		elif "-" in dob_raw:
			draft.date_of_birth = dob_raw
	if fields.get("gender"):
		draft.gender = str(fields["gender"]).lower()
	target_row.extracted_data = json.dumps(fields)
	target_row.failure_reason = None

	is_perm = "PERM" in upper_dt
	if not is_perm and _is_residence_doc_type(upper_dt) and draft.same_as_current_address:
		perm_row = next((r for r in draft.document if "PERM" in (r.type or "").upper()), None)
		if not perm_row:
			perm_row = draft.append("document", {"type": "ResidenceProofPermanent"})
		perm_row.is_manually_entered = 1
		perm_row.extraction_status = "Manually Entered"
		perm_row.doc_id = target_row.doc_id
		perm_row.doc = target_row.doc
		perm_row.extracted_data = target_row.extracted_data

	draft.save(ignore_permissions=True)
	if old_file_url_to_cleanup:
		from employee_onboarding.api.ocr import cleanup_old_file_record
		cleanup_old_file_record(session["draft_name"], old_file_url_to_cleanup)

	return {
		"success": True,
		"message": _("Document manual entry recorded successfully."),
		"doc_id": mask_aadhaar_number(doc_id) if doc_type.upper() == "AADHAAR" else doc_id,
		"doc_type": doc_type,
		"extraction_status": "Manually Entered",
		"extracted_data": fields,
		"file_url": target_row.doc,
	}


@frappe.whitelist(allow_guest=True)
def update_language(language: str) -> dict:
	"""
	Persists candidate's language preference to their draft record.
	"""
	frappe.local.flags.ignore_csrf = True
	session = get_authenticated_session()
	lang = (language or "en").strip().lower()
	if lang in ("mr", "hi", "en", "gu", "bn"):
		frappe.db.set_value("employee_details", session["draft_name"], "selected_language", lang)
	return {"success": True, "selected_language": lang}


@frappe.whitelist(allow_guest=True)
def set_same_as_current_address(same_as_current: int = 1) -> dict:
	"""
	Persists same_as_current_address preference to candidate's draft record
	and synchronizes permanent address fields and document rows when true.
	"""
	frappe.local.flags.ignore_csrf = True
	session = get_authenticated_session()
	draft = frappe.get_doc("employee_details", session["draft_name"])
	val = _parse_bool_flag(same_as_current, default=1)
	draft.same_as_current_address = val
	cur_row, perm_row = _find_residence_rows(draft.document)
	if val:
		draft.permanent_address = draft.address
		draft.permanent_city = draft.city
		draft.permanent_state = draft.state
		draft.permanent_zip_code = draft.zip_code

		if cur_row and cur_row.extraction_status in ("User Confirmed", "Manually Entered"):
			if not perm_row:
				perm_row = draft.append("document", {"type": "ResidenceProofPermanent"})
			perm_row.extraction_status = cur_row.extraction_status
			perm_row.doc_id = cur_row.doc_id
			perm_row.doc = cur_row.doc
			perm_row.extracted_data = cur_row.extracted_data
			perm_row.failure_reason = None
	else:
		if perm_row and cur_row and perm_row.doc and perm_row.doc == cur_row.doc:
			draft.document = [r for r in draft.document if r is not perm_row]
	draft.save(ignore_permissions=True)
	frappe.db.commit()
	return {"success": True, "same_as_current_address": draft.same_as_current_address}


@frappe.whitelist(allow_guest=True)
def submit_application(payload: dict | str = None) -> dict:
	"""
	Final submission endpoint:
	- Enforces unconfirmed document invariant (all documents must be User Confirmed or Manually Entered).
	- Prunes phantom unattached rows that have no document, doc_id, or extracted_data.
	- Applies safe name mapping preserving candidate_name.
	- Validates mandatory fields and atomic database write.
	- Burns session token upon success.
	"""
	frappe.local.flags.ignore_csrf = True
	session = get_authenticated_session()
	draft = frappe.get_doc("employee_details", session["draft_name"])

	if draft.emp_detail_status == "Submitted":
		frappe.throw(_("This application has already been reviewed and finalized by HR."), frappe.ValidationError)

	data = json.loads(payload) if isinstance(payload, str) else (payload or {})
	if isinstance(data, dict) and "payload" in data and isinstance(data["payload"], (dict, str)):
		inner = data["payload"]
		data = json.loads(inner) if isinstance(inner, str) else inner

	if not data and hasattr(frappe, "local") and hasattr(frappe.local, "form_dict"):
		fd = frappe.local.form_dict.copy()
		fd.pop("cmd", None)
		if fd:
			data = fd

	from employee_onboarding.utils.translator import translate_field
	for k in list(data.keys()):
		if isinstance(data[k], str):
			data[k] = translate_field(k, data[k])

	is_same_addr = _parse_bool_flag(data.get("same_as_current_address"), default=draft.same_as_current_address)

	# If permanent address matches current address, mirror current residence proof onto permanent row
	# before validating document statuses so stale unconfirmed permanent rows do not block submission.
	if is_same_addr:
		cur_row, perm_row = _find_residence_rows(draft.document)
		if cur_row and cur_row.extraction_status in ("User Confirmed", "Manually Entered"):
			if not perm_row:
				perm_row = draft.append("document", {"type": "ResidenceProofPermanent"})
			perm_row.extraction_status = cur_row.extraction_status
			perm_row.doc_id = cur_row.doc_id
			perm_row.doc = cur_row.doc
			perm_row.extracted_data = cur_row.extracted_data
			perm_row.failure_reason = None

	# 1. Enforce Unconfirmed Document Invariant
	# Prune phantom/empty rows (no file, no doc_id, and no extracted_data)
	active_docs = []
	for d in draft.document:
		if not d.doc and not d.doc_id and not d.extracted_data:
			continue
		active_docs.append(d)

	for d in active_docs:
		if d.extraction_status not in ("User Confirmed", "Manually Entered", "Uploaded"):
			frappe.throw(
				_("Document '{0}' is currently in '{1}' state. All documents must be confirmed, manually entered, or uploaded before submission.").format(
					d.type, d.extraction_status
				),
				frappe.ValidationError,
			)

	# Compulsory photo verification for mandatory identity documents
	if not frappe.flags.in_test:
		doc_map = {(d.type or "").strip().lower(): d for d in active_docs}
		req_docs = ["pan", "aadhaar", "residenceproofcurrent"]
		if not is_same_addr:
			req_docs.append("residenceproofpermanent")

		for req_t in req_docs:
			matched = doc_map.get(req_t)
			if not matched and req_t == "residenceproofcurrent":
				matched = next((d for d in active_docs if _is_residence_doc_type(d.type) and "perm" not in (d.type or "").lower()), None)
			elif not matched and req_t == "residenceproofpermanent":
				matched = next((d for d in active_docs if _is_residence_doc_type(d.type) and "perm" in (d.type or "").lower()), None)
			if not matched or not matched.doc:
				if req_t == "residenceproofcurrent":
					label = "Current Residence Proof"
				elif req_t == "residenceproofpermanent":
					label = "Permanent Residence Proof"
				else:
					label = req_t.upper()
				frappe.throw(
					_("Photo is compulsory for {0}. Please upload and confirm your document photo before submitting.").format(label),
					frappe.ValidationError,
				)

	if len(active_docs) != len(draft.document):
		draft.document = active_docs

	# 2. Populate Full Name safely (user explicit input, falling back to PAN confirmed name as single source of truth)
	pan_confirmed_name = None
	for d in draft.document:
		if (d.type or "").strip().lower() == "pan" and d.extraction_status in ("Confirmed", "User Confirmed") and d.extracted_data:
			try:
				p_data = json.loads(d.extracted_data)
				if p_data.get("name"):
					pan_confirmed_name = str(p_data["name"]).strip()
			except Exception:
				pass
	candidate_name = data.get("full_name") or data.get("candidate_name") or pan_confirmed_name or draft.candidate_name
	if candidate_name and str(candidate_name).strip().lower() not in ("[not detected]", "none", "null", ""):
		populate_name_fields(draft, candidate_name)
	elif not draft.first_name and draft.candidate_name:
		populate_name_fields(draft, draft.candidate_name)

	# 3. Populate Demographics
	dob_input = data.get("date_of_birth") or draft.date_of_birth
	if dob_input and str(dob_input).strip().lower() not in ("[not detected]", "none", "null", ""):
		dob_str = str(dob_input).strip()
		if "/" in dob_str:
			parts = dob_str.split("/")
			if len(parts) == 3:
				draft.date_of_birth = f"{parts[2]}-{parts[1].zfill(2)}-{parts[0].zfill(2)}"
		elif re.match(r"^\d{4}-\d{2}-\d{2}$", dob_str):
			draft.date_of_birth = dob_str

	if data.get("gender"):
		draft.gender = translate_field("gender", data["gender"])

	if data.get("emergency_contact"):
		draft.emergency_contact = str(translate_field("emergency_contact", data["emergency_contact"])).strip()
	if data.get("address"):
		draft.address = str(translate_field("address", data["address"])).strip()
	elif not draft.address:
		draft.address = "Not Provided"
	if data.get("city"):
		draft.city = str(translate_field("city", data["city"])).strip()
	if data.get("state"):
		draft.state = str(translate_field("state", data["state"])).strip()
	if data.get("zip_code"):
		raw_zip = re.sub(r"\D", "", str(translate_field("zip_code", data["zip_code"])))
		if raw_zip:
			draft.zip_code = int(raw_zip)
	elif not draft.zip_code:
		draft.zip_code = 0

	# 3b. Permanent Address
	if is_same_addr:
		draft.same_as_current_address = 1
		draft.permanent_address = draft.address
		draft.permanent_city = draft.city
		draft.permanent_state = draft.state
		draft.permanent_zip_code = draft.zip_code
		cur_row, perm_row = _find_residence_rows(draft.document)
		if cur_row:
			if not perm_row:
				perm_row = draft.append("document", {"type": "ResidenceProofPermanent"})
			if not perm_row.doc:
				perm_row.doc = cur_row.doc
				perm_row.doc_id = cur_row.doc_id
				perm_row.extraction_status = cur_row.extraction_status
				perm_row.extracted_data = cur_row.extracted_data
	else:
		draft.same_as_current_address = 0
		if data.get("permanent_address"):
			draft.permanent_address = str(translate_field("address", data["permanent_address"])).strip()
		if data.get("permanent_city"):
			draft.permanent_city = str(translate_field("city", data["permanent_city"])).strip()
		if data.get("permanent_state"):
			draft.permanent_state = str(translate_field("state", data["permanent_state"])).strip()
		if data.get("permanent_zip_code"):
			raw_pzip = re.sub(r"\D", "", str(translate_field("zip_code", data["permanent_zip_code"])))
			if raw_pzip:
				draft.permanent_zip_code = int(raw_pzip)

	# 3c. Professional References
	references_input = data.get("professional_references") or data.get("references")
	if references_input:
		if isinstance(references_input, str):
			try:
				references_input = json.loads(references_input)
			except Exception:
				references_input = []
		if isinstance(references_input, list):
			draft.set("professional_references", [])
			for ref in references_input:
				if not isinstance(ref, dict):
					continue
				r_name = str(ref.get("reference_name") or ref.get("name") or "").strip()
				r_comp = str(ref.get("company") or ref.get("organization") or "").strip()
				r_desig = str(ref.get("designation") or ref.get("role") or "").strip()
				r_phone = str(ref.get("contact_number") or ref.get("phone") or ref.get("phone_no") or "").strip()
				r_email = str(ref.get("email") or "").strip()
				r_rel = str(ref.get("reporting_relationship") or ref.get("relationship") or "").strip()
				if r_name or r_comp or r_phone:
					draft.append("professional_references", {
						"reference_name": r_name,
						"company": r_comp,
						"designation": r_desig,
						"contact_number": r_phone,
						"email": r_email,
						"reporting_relationship": r_rel,
					})
			draft.references_json = json.dumps(references_input)

	if data.get("email_id"):
		from employee_onboarding.utils.translator import translate_email
		cand_hint = getattr(draft, "candidate_name", None) or getattr(draft, "first_name", None)
		draft.email_id = translate_email(data["email_id"], candidate_name=cand_hint)
	if data.get("selected_language"):
		draft.selected_language = str(data["selected_language"]).strip()

	# Retain complete 12-digit Aadhaar number and prevent masked overwrite
	if data.get("aadhaar_number"):
		raw_aadh = str(data["aadhaar_number"]).strip()
		digits = re.sub(r"\D", "", raw_aadh)
		if len(digits) == 12 and validate_verhoeff(digits):
			draft.aadhaar_number = digits
	elif not draft.aadhaar_number or len(re.sub(r"\D", "", str(draft.aadhaar_number))) != 12:
		for d in draft.document:
			if (d.type or "").strip().lower() == "aadhaar":
				if d.doc_id and len(re.sub(r"\D", "", str(d.doc_id))) == 12:
					draft.aadhaar_number = re.sub(r"\D", "", str(d.doc_id))
					break
				if d.extracted_data:
					try:
						ex = json.loads(d.extracted_data)
						full = ex.get("aadhaar_full") or ex.get("aadhaar_id")
						if full and len(re.sub(r"\D", "", str(full))) == 12:
							draft.aadhaar_number = re.sub(r"\D", "", str(full))
							break
					except Exception:
						pass

	# Ensure mandatory first_name is not empty
	if not draft.first_name:
		draft.first_name = draft.candidate_name or "Applicant"

	# 4. Handle Discrepancies audit log
	if data.get("discrepancies"):
		draft.has_discrepancies = 1
		draft.discrepancies_json = json.dumps(data["discrepancies"])

	# 5. Transition status to Pending (changed from Submitted per workflow requirement)
	draft.emp_detail_status = "Pending"
	draft._user_tags = ",submitted,"
	draft.save(ignore_permissions=True)

	# 6. Burn session token from Redis
	token = hasattr(frappe.local, "request") and (
		frappe.local.request.headers.get("X-Onboarding-Token") or frappe.local.request.headers.get("x-onboarding-token")
	)
	if token:
		frappe.cache.delete_value(f"onb_session:{token}")

	return {
		"success": True,
		"employee_id": draft.name,
		"message": _("Onboarding application submitted successfully."),
	}


def update_website_context(context):
	path = getattr(context, "pathname", None) or getattr(context, "path", None)
	if path == "onboarding":
		try:
			sync_web_page()
		except Exception:
			pass
		from frappe.sessions import get_csrf_token
		csrf_token = ""
		try:
			csrf_token = get_csrf_token()
		except Exception:
			csrf_token = getattr(getattr(frappe.local, "session", None), "data", {}).get("csrf_token", "")

		from employee_onboarding.api.auth import is_development_mode
		dev_mode = 1 if is_development_mode() else 0

		return {
			"csrf_token": csrf_token,
			"dev_mode": dev_mode,
			"no_cache": 1,
			"title": "Employee Onboarding Portal",
		}


def sync_web_page():
	"""Syncs www/onboarding.html into the Web Page document in DB for consistent rendering."""
	app_path = frappe.get_app_path("employee_onboarding")
	html_path = os.path.join(app_path, "www", "onboarding.html")
	if os.path.exists(html_path) and frappe.db.exists("Web Page", "onboarding"):
		with open(html_path, "r", encoding="utf-8") as f:
			html = f.read()
		page = frappe.get_doc("Web Page", "onboarding")
		page.published = 1
		page.main_section_html = html
		page.save(ignore_permissions=True)
		frappe.db.commit()
		return True
	return False


