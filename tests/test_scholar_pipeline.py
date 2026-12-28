import pathlib
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "python"))

import scholar_pipeline as sp  # noqa: E402


class ScholarPipelineTests(unittest.TestCase):
    def test_extract_scholar_user_id_accepts_id_and_url(self) -> None:
        self.assertEqual(sp.extract_scholar_user_id("AbCdEfGhIj12"), "AbCdEfGhIj12")
        self.assertEqual(
            sp.extract_scholar_user_id("https://scholar.google.com/citations?user=AbCdEfGhIj12&hl=en"),
            "AbCdEfGhIj12",
        )
        with self.assertRaises(ValueError):
            sp.extract_scholar_user_id("https://example.com/citations?user=AbCdEfGhIj12")
        with self.assertRaises(ValueError):
            sp.extract_scholar_user_id("https://scholar.google.com/citations?hl=en")

    def test_clean_emails_filters_noise_and_prioritizes_name_and_domain(self) -> None:
        emails = [
            "noreply@mit.edu",
            "logo@site.png",
            "contact@example.com",
            "coauthor@mit.edu",
            "alice.smith@mit.edu",
            "alice.smith@gmail.com",
        ]
        cleaned = sp._clean_emails(emails, preferred_domain="mit.edu", preferred_name="Alice Smith")
        self.assertEqual(cleaned[0], "alice.smith@mit.edu")
        self.assertNotIn("noreply@mit.edu", cleaned)
        self.assertNotIn("logo@site.png", cleaned)
        self.assertNotIn("contact@example.com", cleaned)

    def test_tag_similarity_handles_exact_synonym_and_unrelated(self) -> None:
        exact_ok, exact_w = sp._tag_similarity("Machine Learning", "machine learning")
        self.assertTrue(exact_ok)
        self.assertEqual(exact_w, 1.0)

        syn_ok, syn_w = sp._tag_similarity("NLP", "large language models")
        self.assertTrue(syn_ok)
        self.assertGreaterEqual(syn_w, 0.8)

        unrel_ok, unrel_w = sp._tag_similarity("Quantum Optics", "Macroeconomics")
        self.assertFalse(unrel_ok)
        self.assertEqual(unrel_w, 0.0)

    def test_filter_and_rank_enforces_domain_country_and_sorting(self) -> None:
        user = {"interests": ["NLP", "Machine Learning"], "h_index": 10}
        candidates = [
            {
                "id": "no-domain",
                "name": "No Domain",
                "institution": "Test Univ",
                "country": "DE",
                "topics": ["NLP", "Machine Learning"],
                "verified_domain": "",
                "h_index": 50,
            },
            {
                "id": "wrong-country",
                "name": "Wrong Country",
                "institution": "Tokyo Tech",
                "country": "JP",
                "topics": ["NLP", "Machine Learning"],
                "verified_domain": "titech.ac.jp",
                "h_index": 40,
            },
            {
                "id": "senior-de",
                "name": "Senior DE",
                "institution": "TU Munich",
                "country": "DE",
                "topics": ["Natural Language Processing", "Machine Learning"],
                "verified_domain": "tum.de",
                "h_index": 45,
            },
            {
                "id": "peer-de",
                "name": "Peer DE",
                "institution": "LMU Munich",
                "country": "DE",
                "topics": ["Natural Language Processing", "Machine Learning"],
                "verified_domain": "lmu.de",
                "h_index": 12,
            },
        ]

        highest = sp.filter_and_rank_candidates(user, candidates, sort_mode="highest", limit=10, target_country="Germany")
        self.assertEqual([c["id"] for c in highest], ["senior-de", "peer-de"])
        self.assertEqual(highest[0]["priority"], "High")

        peer = sp.filter_and_rank_candidates(user, candidates, sort_mode="peer", limit=10, target_country="DE")
        self.assertEqual([c["id"] for c in peer], ["peer-de", "senior-de"])


if __name__ == "__main__":
    unittest.main()
