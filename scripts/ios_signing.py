"""Manual TestFlight signing on an ephemeral GitHub-hosted Mac; stdlib only."""
import base64
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import secrets
import shlex
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent.parent


def command(*args, capture=False, env=None):
    result = subprocess.run(list(map(str, args)), check=True, capture_output=capture, env=env)
    return result.stdout if capture else b""


def configuration(env=None):
    env = os.environ if env is None else env
    team = env.get("APPLE_TEAM_ID", "").strip()
    bundle = env.get("PEACE_CALL_BUNDLE_ID", "").strip()
    group = env.get("PEACE_CALL_APP_GROUP", "").strip() or "group." + bundle
    if not re.fullmatch(r"[A-Z0-9]{10}", team):
        raise ValueError("APPLE_TEAM_ID must be the 10-character Apple team code.")
    if not re.fullmatch(r"[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+){2,}", bundle) or bundle.startswith("com.example."):
        raise ValueError("PEACE_CALL_BUNDLE_ID must be your registered explicit app identifier.")
    if not re.fullmatch(r"group\.[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+", group):
        raise ValueError("PEACE_CALL_APP_GROUP must be the registered App Group identifier.")
    return team, bundle, group


def preflight():
    configuration()
    required = ["APPLE_DISTRIBUTION_P12_BASE64", "APPLE_DISTRIBUTION_P12_PASSWORD",
                "APPLE_APP_PROFILE_BASE64", "APPLE_EXTENSION_PROFILE_BASE64"]
    if os.environ.get("UPLOAD_TO_TESTFLIGHT", "false").lower() == "true":
        required += ["ASC_PRIVATE_KEY_BASE64", "ASC_KEY_ID", "ASC_ISSUER_ID"]
    missing = [key for key in required if not os.environ.get(key, "").strip()]
    if missing:
        raise ValueError("Missing encrypted GitHub Actions secrets: " + ", ".join(missing))
    print("Required signing configuration is present. Secret values were not printed.")


def build_number(run, attempt):
    run, attempt = int(run), int(attempt)
    if run < 1 or not 1 <= attempt <= 99 or run // 100 + 1 > 9999:
        raise ValueError("GitHub run number or attempt exceeds the supported build-number range.")
    return f"{run // 100 + 1}.{run % 100}.{attempt}"


def validate_profile(profile, team, bundle, group, now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    expires = profile.get("ExpirationDate")
    if not isinstance(expires, dt.datetime) or expires.replace(tzinfo=dt.timezone.utc) <= now:
        raise ValueError("A provisioning profile has expired or has no expiration date.")
    if team not in profile.get("TeamIdentifier", []):
        raise ValueError("A provisioning profile belongs to a different Apple team.")
    if not re.fullmatch(r"[A-Fa-f0-9-]{36}", profile.get("UUID", "")):
        raise ValueError("Invalid provisioning profile UUID.")
    entitlements = profile.get("Entitlements", {})
    prefixes = profile.get("ApplicationIdentifierPrefix", [])
    if not any(entitlements.get("application-identifier") == prefix + "." + bundle for prefix in prefixes):
        raise ValueError("A profile does not match the explicit bundle identifier " + bundle)
    if entitlements.get("com.apple.developer.team-identifier") != team:
        raise ValueError("The profile's team entitlement is incorrect.")
    if group not in entitlements.get("com.apple.security.application-groups", []):
        raise ValueError("Both app and extension profiles must include the shared App Group.")
    if entitlements.get("get-task-allow", False) or "ProvisionedDevices" in profile or profile.get("ProvisionsAllDevices"):
        raise ValueError("Use App Store Connect distribution profiles, not development, ad hoc, or enterprise profiles.")
    if entitlements.get("beta-reports-active") is not True:
        raise ValueError("The profile is not enabled for App Store Connect beta distribution.")
    certificates = profile.get("DeveloperCertificates", [])
    if not certificates or not all(isinstance(item, bytes) for item in certificates):
        raise ValueError("A provisioning profile has no distribution certificate.")
    return {hashlib.sha1(item).hexdigest().upper() for item in certificates}


def temporary():
    folder = Path(os.environ["RUNNER_TEMP"]).resolve() / "peace-call-signing"
    folder.mkdir(mode=0o700, exist_ok=True)
    return folder


def decode_secret(name, destination):
    try:
        data = base64.b64decode(os.environ[name].strip(), validate=True)
    except (KeyError, ValueError) as exc:
        raise ValueError("Missing or invalid base64 in secret " + name) from exc
    destination.write_bytes(data)
    destination.chmod(0o600)


def check_sdk():
    version = command("xcodebuild", "-version", capture=True).decode()
    sdk = command("xcrun", "--sdk", "iphoneos", "--show-sdk-version", capture=True).decode().strip()
    if int(sdk.split(".")[0]) < 26 or not re.search(r"Xcode (?:2[6-9]|[3-9]\d)\.", version):
        raise ValueError("TestFlight uploads currently require Xcode 26/iOS 26 SDK or later.")
    print("Release SDK check passed: iOS " + sdk)


def prepare():
    os.umask(0o077)
    team, bundle, group = configuration()
    folder = temporary()
    profiles = []
    fingerprints = []
    for secret_name, identifier, filename in [
        ("APPLE_APP_PROFILE_BASE64", bundle, "app.mobileprovision"),
        ("APPLE_EXTENSION_PROFILE_BASE64", bundle + ".CallDirectory", "extension.mobileprovision"),
    ]:
        profile_path = folder / filename
        decode_secret(secret_name, profile_path)
        profile = plistlib.loads(command("security", "cms", "-D", "-i", profile_path, capture=True))
        fingerprints.append(validate_profile(profile, team, identifier, group))
        profiles.append((identifier, profile["UUID"], profile_path))
    if profiles[0][1] == profiles[1][1]:
        raise ValueError("The app and extension require two different explicit provisioning profiles.")
    p12 = folder / "distribution.p12"
    decode_secret("APPLE_DISTRIBUTION_P12_BASE64", p12)
    keychain = folder / "signing.keychain-db"
    existing = shlex.split(command("security", "list-keychains", "-d", "user", capture=True).decode())
    manifest = {"keychain": str(keychain), "existingKeychains": existing, "profiles": []}
    manifest_path = folder / "cleanup.json"
    manifest_path.write_text(json.dumps(manifest))
    password = secrets.token_urlsafe(32)
    command("security", "create-keychain", "-p", password, keychain)
    command("security", "set-keychain-settings", "-lut", "21600", keychain)
    command("security", "unlock-keychain", "-p", password, keychain)
    command("security", "import", p12, "-P", os.environ["APPLE_DISTRIBUTION_P12_PASSWORD"],
            "-T", "/usr/bin/codesign", "-T", "/usr/bin/security", "-k", keychain)
    command("security", "set-key-partition-list", "-S", "apple-tool:,apple:,codesign:", "-s", "-k", password, keychain, capture=True)
    command("security", "list-keychains", "-d", "user", "-s", keychain, *existing)
    identities = command("security", "find-identity", "-v", "-p", "codesigning", keychain, capture=True).decode()
    available = set(re.findall(r'([0-9A-F]{40})\s+"Apple Distribution', identities))
    common = available.intersection(*fingerprints)
    if not common:
        raise ValueError("No valid Apple Distribution private-key identity matches both profiles. Check certificate, private key, and Apple certificate chain.")
    identity = sorted(common)[0]
    for _, uuid, profile_path in profiles:
        for directory in [Path.home() / "Library/MobileDevice/Provisioning Profiles", Path.home() / "Library/Developer/Xcode/UserData/Provisioning Profiles"]:
            directory.mkdir(parents=True, exist_ok=True)
            destination = directory / (uuid + ".mobileprovision")
            shutil.copyfile(profile_path, destination)
            manifest["profiles"].append(str(destination))
            manifest_path.write_text(json.dumps(manifest))
    spec = json.loads((ROOT / "project.json").read_text())
    spec["settings"]["base"].update({"CODE_SIGN_STYLE": "Manual", "DEVELOPMENT_TEAM": team,
        "PEACE_CALL_BUNDLE_ID": bundle, "PEACE_CALL_APP_GROUP": group, "CODE_SIGN_IDENTITY": identity,
        "CURRENT_PROJECT_VERSION": build_number(os.environ["GITHUB_RUN_NUMBER"], os.environ["GITHUB_RUN_ATTEMPT"]),
        "OTHER_CODE_SIGN_FLAGS": "--keychain " + shlex.quote(str(keychain))})
    for target, (_, uuid, _) in zip(["PeaceCall", "CallDirectory"], profiles):
        # XcodeGen's application defaults include a device-specific development
        # identity. Override it at each target, where it otherwise shadows the
        # distribution identity inherited from project settings.
        spec["targets"][target]["settings"]["base"].update({
            "PROVISIONING_PROFILE_SPECIFIER": uuid, "CODE_SIGN_STYLE": "Manual",
            "DEVELOPMENT_TEAM": team, "CODE_SIGN_IDENTITY": identity,
            "CODE_SIGN_IDENTITY[sdk=iphoneos*]": identity})
    (ROOT / "project.signing.generated.json").write_text(json.dumps(spec, indent=2))
    options = {"method": "app-store-connect", "teamID": team, "signingStyle": "manual",
        "signingCertificate": identity, "provisioningProfiles": {identifier: uuid for identifier, uuid, _ in profiles},
        "manageAppVersionAndBuildNumber": False, "stripSwiftSymbols": True, "uploadSymbols": True}
    (folder / "ExportOptions.plist").write_bytes(plistlib.dumps(options))
    (folder / "expected.json").write_text(json.dumps({"team": team, "bundle": bundle, "group": group,
        "identity": identity, "profiles": {identifier: uuid for identifier, uuid, _ in profiles}}))
    print("App and extension signing profiles validated; temporary signing configuration prepared.")


def check_project():
    expected = json.loads((temporary() / "expected.json").read_text())
    for target, bundle in [("PeaceCall", expected["bundle"]), ("CallDirectory", expected["bundle"] + ".CallDirectory")]:
        data = command("xcodebuild", "-project", ROOT / "PeaceCall.xcodeproj", "-target", target,
                       "-configuration", "Release", "-sdk", "iphoneos", "-showBuildSettings", "-json", capture=True)
        entries = json.loads(data)
        settings = next(item["buildSettings"] for item in entries if item["target"] == target)
        required = {"CODE_SIGN_STYLE": "Manual", "CODE_SIGN_IDENTITY": expected["identity"],
                    "DEVELOPMENT_TEAM": expected["team"], "PRODUCT_BUNDLE_IDENTIFIER": bundle,
                    "TARGETED_DEVICE_FAMILY": "1",
                    "PROVISIONING_PROFILE_SPECIFIER": expected["profiles"][bundle]}
        for key, value in required.items():
            if settings.get(key) != value:
                raise ValueError("Resolved " + key + " is incorrect for target " + target)
    print("Resolved Release/device signing settings validated for both targets.")


def ipa_path():
    paths = list((Path(os.environ["RUNNER_TEMP"]) / "PeaceCallExport").glob("*.ipa"))
    if len(paths) != 1:
        raise ValueError("Expected exactly one exported IPA.")
    return paths[0]


def verify():
    expected = json.loads((temporary() / "expected.json").read_text())
    with tempfile.TemporaryDirectory(prefix="peace-call-verify-", dir=os.environ["RUNNER_TEMP"]) as work:
        with zipfile.ZipFile(ipa_path()) as archive:
            archive.extractall(work)
        apps = list((Path(work) / "Payload").glob("*.app"))
        if len(apps) != 1:
            raise ValueError("Exported IPA does not contain exactly one app.")
        app = apps[0]
        extension = app / "PlugIns/CallDirectory.appex"
        for target, identifier in [(app, expected["bundle"]), (extension, expected["bundle"] + ".CallDirectory")]:
            command("codesign", "--verify", "--strict", target)
            info = plistlib.loads((target / "Info.plist").read_bytes())
            if info.get("CFBundleIdentifier") != identifier:
                raise ValueError("Exported target has the wrong bundle identifier.")
            if info.get("UIDeviceFamily") != [1]:
                raise ValueError("Exported app and extension must target iPhone only.")
            entitlements = plistlib.loads(command("codesign", "-d", "--entitlements", ":-", target, capture=True))
            if expected["group"] not in entitlements.get("com.apple.security.application-groups", []) or entitlements.get("com.apple.developer.team-identifier") != expected["team"]:
                raise ValueError("Signed app or extension is missing the expected App Group or team entitlement.")
    print("Verified signatures, identifiers, and App Group entitlements in the exported app and extension.")


def upload():
    folder = temporary() / "private_keys"
    folder.mkdir(mode=0o700, exist_ok=True)
    key_id = os.environ.get("ASC_KEY_ID", "").strip()
    issuer = os.environ.get("ASC_ISSUER_ID", "").strip()
    if not re.fullmatch(r"[A-Z0-9]{10}", key_id) or not re.fullmatch(r"[0-9A-Fa-f-]{36}", issuer):
        raise ValueError("Invalid App Store Connect team API key ID or issuer UUID.")
    key_path = folder / ("AuthKey_" + key_id + ".p8")
    decode_secret("ASC_PRIVATE_KEY_BASE64", key_path)
    env = dict(os.environ, API_PRIVATE_KEYS_DIR=str(folder))
    for operation in ["--validate-app", "--upload-app"]:
        command("xcrun", "altool", operation, "-f", ipa_path(), "-t", "ios", "--apiKey", key_id, "--apiIssuer", issuer, env=env)
    summary = Path(os.environ["GITHUB_STEP_SUMMARY"])
    with summary.open("a") as stream:
        stream.write("## Build uploaded\nApple accepted the upload. Processing and internal TestFlight assignment still need to finish in App Store Connect. No external testers were invited and no App Store release was submitted.\n")


def cleanup():
    folder = temporary()
    manifest_path = folder / "cleanup.json"
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text())
        command("security", "list-keychains", "-d", "user", "-s", *manifest["existingKeychains"])
        if Path(manifest["keychain"]).exists():
            command("security", "delete-keychain", manifest["keychain"])
        for profile in manifest["profiles"]:
            Path(profile).unlink(missing_ok=True)
    generated = ROOT / "project.signing.generated.json"
    generated.unlink(missing_ok=True)
    shutil.rmtree(folder)


if __name__ == "__main__":
    try:
        {"preflight": preflight, "check-sdk": check_sdk, "prepare": prepare, "check-project": check_project,
         "verify": verify, "upload": upload, "cleanup": cleanup}[sys.argv[1]]()
    except (ValueError, KeyError, IndexError, subprocess.CalledProcessError) as error:
        # Never stringify subprocess errors: their argument list can contain passwords.
        message = "An Apple signing command failed; inspect the preceding tool error." if isinstance(error, subprocess.CalledProcessError) else str(error)
        print("Signing stopped: " + message, file=sys.stderr)
        sys.exit(1)
