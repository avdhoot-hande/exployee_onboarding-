# Copyright (c) 2026, Avdhoot Hande  and contributors
# For license information, please see license.txt

# import frappe
from frappe.model.document import Document


class onboarding_questions(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		active: DF.Check
		answer_type: DF.Literal["Data", "Long Text", "Number", "Date", "Select", "Yes/No"]
		document_type: DF.Data | None
		field_name: DF.Data
		input_mode: DF.Literal["Type", "Voice", "Type or Voice", "Document Upload"]
		options: DF.SmallText | None
		question: DF.Data
		question_bn: DF.SmallText | None
		question_gu: DF.SmallText | None
		question_hi: DF.SmallText | None
		question_mr: DF.SmallText | None
		required: DF.Check
		sequence: DF.Int
		skip_if_value_exists: DF.Check
	# end: auto-generated types

	_DOCTYPE_NAME = "onboarding_questions"
