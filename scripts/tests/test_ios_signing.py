import copy
import datetime as dt
import hashlib
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("ios_signing", Path(__file__).resolve().parents[1] / "ios_signing.py")
signing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(signing)
TEAM = "Y5C28FM2D3"
BUNDLE = "com.jwillebr.PeaceCall"
GROUP = "group." + BUNDLE
NOW = dt.datetime(2026, 11, 28, tzinfo=dt.timezone.utc)


def profile():
    return {"UUID": "12345678-1234-1234-1234-123456789abc", "TeamIdentifier": [TEAM],
        "ApplicationIdentifierPrefix": [TEAM], "ExpirationDate": dt.datetime(2027, 11, 28),
        "DeveloperCertificates": [b"fixture certificate, not a real signing identity"],
        "Entitlements": {"application-identifier": TEAM + "." + BUNDLE,
            "com.apple.developer.team-identifier": TEAM, "com.apple.security.application-groups": [GROUP],
            "get-task-allow": False, "beta-reports-active": True}}


class SigningTests(unittest.TestCase):
    def validate(self, item):
        return signing.validate_profile(item, TEAM, BUNDLE, GROUP, NOW)

    def test_valid_store_profile(self):
        self.assertEqual(self.validate(profile()), {hashlib.sha1(profile()["DeveloperCertificates"][0]).hexdigest().upper()})

    def test_expired_profile(self):
        item = profile(); item["ExpirationDate"] = dt.datetime(2020, 1, 1)
        with self.assertRaisesRegex(ValueError, "expired"):
            self.validate(item)

    def test_wrong_team(self):
        item = profile(); item["TeamIdentifier"] = ["ZZZZZZZZZZ"]
        with self.assertRaisesRegex(ValueError, "different Apple team"):
            self.validate(item)

    def test_wrong_target_identifier(self):
        item = profile(); item["Entitlements"]["application-identifier"] += ".CallDirectory"
        with self.assertRaisesRegex(ValueError, "explicit bundle"):
            self.validate(item)

    def test_both_targets_need_group(self):
        item = profile(); item["Entitlements"]["com.apple.security.application-groups"] = []
        with self.assertRaisesRegex(ValueError, "App Group"):
            self.validate(item)

    def test_development_adhoc_and_enterprise_rejected(self):
        for key, value in [("ProvisionedDevices", ["test-udid"]), ("ProvisionsAllDevices", True)]:
            item = profile(); item[key] = value
            with self.assertRaisesRegex(ValueError, "distribution profiles"):
                self.validate(item)
        item = profile(); item["Entitlements"]["get-task-allow"] = True
        with self.assertRaisesRegex(ValueError, "distribution profiles"):
            self.validate(item)

    def test_missing_beta_entitlement(self):
        item = profile(); del item["Entitlements"]["beta-reports-active"]
        with self.assertRaisesRegex(ValueError, "beta distribution"):
            self.validate(item)

    def test_missing_certificate(self):
        item = profile(); item["DeveloperCertificates"] = []
        with self.assertRaisesRegex(ValueError, "distribution certificate"):
            self.validate(item)

    def test_legacy_app_identifier_prefix(self):
        item = profile(); item["ApplicationIdentifierPrefix"] = ["OLDPREFIX1"]
        item["Entitlements"]["application-identifier"] = "OLDPREFIX1." + BUNDLE
        self.validate(item)

    def test_inputs_validate_identifiers(self):
        env = {"APPLE_TEAM_ID": TEAM, "PEACE_CALL_BUNDLE_ID": BUNDLE}
        self.assertEqual(signing.configuration(env), (TEAM, BUNDLE, GROUP))
        for key, value in [("APPLE_TEAM_ID", "Account Holder Name"), ("PEACE_CALL_BUNDLE_ID", "com.example.PeaceCall"), ("PEACE_CALL_APP_GROUP", "invalid group")]:
            with self.assertRaises(ValueError):
                signing.configuration(dict(env, **{key: value}))

    def test_build_numbers_are_unique_for_runs_and_retries(self):
        self.assertEqual(signing.build_number(1, 1), "1.1.1")
        self.assertNotEqual(signing.build_number(1, 1), signing.build_number(1, 2))
        self.assertEqual(signing.build_number(100, 1), "2.0.1")
        with self.assertRaises(ValueError):
            signing.build_number(1, 100)

    def test_validation_does_not_modify_profiles(self):
        item = profile(); before = copy.deepcopy(item)
        self.validate(item)
        self.assertEqual(item, before)


if __name__ == "__main__":
    unittest.main()
