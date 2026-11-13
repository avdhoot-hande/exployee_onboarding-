# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

from frappe.model.document import Document


class employees_doc(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		confidence: DF.Percent
		doc: DF.Attach | None
		doc_id: DF.Data | None
		doc_val: DF.LongText | None
		doc_verify: DF.Literal["verified", "not verified"]
		extracted_data: DF.Code | None
		extraction_status: DF.Literal["Pending", "Processing", "Needs Re-upload", "Extracted", "User Confirmed", "Manually Entered", "Uploaded"]
		failure_reason: DF.SmallText | None
		is_manually_entered: DF.Check
		name: DF.Int | None
		parent: DF.Data
		parentfield: DF.Data
		parenttype: DF.Data
		retry_count: DF.Int
		type: DF.Data
	# end: auto-generated types

	_DOCTYPE_NAME = "employees_doc"
