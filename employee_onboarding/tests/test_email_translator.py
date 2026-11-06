# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

import unittest
from employee_onboarding.utils.translator import (
	translate_email,
	translate_field,
	convert_indic_digits,
)


class TestEmailTranslator(unittest.TestCase):
	"""
	Comprehensive automated unit tests for converting voice commands and Indic scripts
	into valid, standard email addresses.
	"""

	def test_english_voice_commands(self):
		self.assertEqual(translate_email("john dot doe at gmail dot com"), "john.doe@gmail.com")
		self.assertEqual(translate_email("rahul dot sharma at the rate gmail dot com"), "rahul.sharma@gmail.com")
		self.assertEqual(translate_email("hande avdhoot zero three at gmail dot com"), "handeavdhoot03@gmail.com")
		self.assertEqual(translate_email("amit underscore patil at yahoo dot com"), "amit_patil@yahoo.com")
		self.assertEqual(translate_email("priya dash verma at outlook dot com"), "priya-verma@outlook.com")
		self.assertEqual(translate_email("user plus test at company dot co dot in"), "user+test@company.co.in")
		self.assertEqual(translate_email("john doe at gmail dot com"), "johndoe@gmail.com")
		self.assertEqual(translate_email("rahul at the rate of gmail.com"), "rahul@gmail.com")
		self.assertEqual(translate_email("test.user@example.com."), "test.user@example.com")
		self.assertEqual(translate_email("already.valid@domain.org"), "already.valid@domain.org")

	def test_spoken_numbers_in_english(self):
		self.assertEqual(translate_email("user double zero seven at gmail dot com"), "user007@gmail.com")
		self.assertEqual(translate_email("coder triple zero one at yahoo dot com"), "coder0001@yahoo.com")
		self.assertEqual(translate_email("sheetal one two three at gmail dot com"), "sheetal123@gmail.com")
		self.assertEqual(translate_email("rahul ten at outlook dot com"), "rahul10@outlook.com")

	def test_marathi_and_hindi_voice_commands(self):
		self.assertEqual(translate_email("अवधूत हंडे ०३ ऍट जीमेल डॉट कॉम"), "avdhoothande03@gmail.com")
		self.assertEqual(translate_email("राहुल डॉट शर्मा ऐट जीमेल डॉट कॉम"), "rahul.sharma@gmail.com")
		self.assertEqual(translate_email("अमित पाटील ऍट द रेट याहू डॉट कॉम"), "amitpatil@yahoo.com")
		self.assertEqual(translate_email("सुनील कुमार ऍट आउटलुक डॉट कॉम"), "sunilkumar@outlook.com")
		self.assertEqual(translate_email("सचिन अंडरस्कोर तेंडुलकर ऍट जीमेल डॉट कॉम"), "sachin_tendulkar@gmail.com")
		self.assertEqual(translate_email("रोहित डॅश शर्मा ऍट हॉटमेल डॉट कॉम"), "rohit-sharma@hotmail.com")
		self.assertEqual(translate_email("अमित प्लस टेस्ट ऍट रेडिफमेल डॉट कॉम"), "amit+test@rediffmail.com")

	def test_spoken_numbers_in_indic(self):
		self.assertEqual(translate_email("अवधूत शून्य तीन ऍट जीमेल डॉट कॉम"), "avdhoot03@gmail.com")
		self.assertEqual(translate_email("अमित एक दोन तीन ऍट याहू डॉट कॉम"), "amit123@yahoo.com")
		self.assertEqual(translate_email("राहुल चार पाच सहा ऍट जीमेल डॉट कॉम"), "rahul456@gmail.com")

	def test_gujarati_voice_commands(self):
		self.assertEqual(translate_email("રાજેશ પટેલ એટ જીમેઇલ ડોટ કોમ"), "rajeshpatel@gmail.com")
		self.assertEqual(translate_email("પટેલ એક બે ત્રણ એટ યાહૂ ડોટ કોમ"), "patel123@yahoo.com")

	def test_bengali_voice_commands(self):
		self.assertEqual(translate_email("স্মৃতি এট জিমেইল ডট কম"), "smriti@gmail.com")
		self.assertEqual(translate_email("রাহুল এক দুই তিন এট জিমেইল ডট কম"), "rahul123@gmail.com")

	def test_stt_phonetic_and_domain_correction(self):
		self.assertEqual(translate_email("handiavdhoot03@jimel.kom"), "handeavdhoot03@gmail.com")
		self.assertEqual(translate_email("हंडी अवधूत ०३@जिमेल.कॉम"), "handeavdhoot03@gmail.com")
		self.assertEqual(translate_email("हंडे अवधूत ०३@जिमेल.कॉम"), "handeavdhoot03@gmail.com")
		self.assertEqual(translate_email("हंडी अवधूत ०३ जिमेल.कॉम"), "handeavdhoot03@gmail.com")
		self.assertEqual(translate_email("हंडी अवधूत ०३ जिमेल डॉट कॉम"), "handeavdhoot03@gmail.com")
		self.assertEqual(translate_email("handi avdhoot 03 at jimel dot com"), "handeavdhoot03@gmail.com")
		self.assertEqual(translate_email("handi.avdhoot03@jimel.com"), "hande.avdhoot03@gmail.com")
		self.assertEqual(translate_email("avdhoot.handi03@jimel.kom"), "avdhoot.hande03@gmail.com")

	def test_translate_field_integration(self):
		self.assertEqual(translate_field("email_id", "john dot doe at gmail dot com"), "john.doe@gmail.com")
		self.assertEqual(translate_field("email", "अवधूत हंडे ०३ ऍट जीमेल डॉट कॉम"), "avdhoothande03@gmail.com")

	def test_empty_and_none(self):
		self.assertEqual(translate_email(""), "")
		self.assertEqual(translate_email(None), "")
		self.assertEqual(translate_field("email_id", None), None)


if __name__ == "__main__":
	unittest.main()
