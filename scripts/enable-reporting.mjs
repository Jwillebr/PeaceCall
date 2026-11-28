import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const input = process.argv[2];
if (!input) throw new Error('Usage: node scripts/enable-reporting.mjs https://YOUR-OWN-DOMAIN/v1/reports');
const endpoint = new URL(input);
if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash ||
    !endpoint.hostname.includes('.') || /(^|\.)(localhost|example\.com|example\.org|example\.net)$/.test(endpoint.hostname) ||
    /\.(test|invalid|example)$/.test(endpoint.hostname)) {
  throw new Error('Use an HTTPS endpoint on a real domain you own, with no credentials, query string, or fragment.');
}
const spec = JSON.parse(fs.readFileSync(path.join(root, 'project.json'), 'utf8'));
spec.targets.PeaceCall.dependencies.push({ target: 'Reporting', embed: true });
spec.targets.Reporting = {
  type: 'app-extension', platform: 'iOS', sources: ['Reporting'],
  settings: { base: {
    PRODUCT_BUNDLE_IDENTIFIER: '$(PEACE_CALL_BUNDLE_ID).Reporting',
    INFOPLIST_FILE: 'Config/Reporting.generated.plist',
    CODE_SIGN_ENTITLEMENTS: 'Config/Reporting.generated.entitlements',
    APPLICATION_EXTENSION_API_ONLY: 'YES', SKIP_INSTALL: 'YES'
  } }
};
const xml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const plist = body => `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>${body}</dict></plist>\n`;
let info = [
  ['CFBundleDisplayName', 'Peace Call Reporting'], ['CFBundleExecutable', '$(EXECUTABLE_NAME)'],
  ['CFBundleIdentifier', '$(PRODUCT_BUNDLE_IDENTIFIER)'], ['CFBundleInfoDictionaryVersion', '6.0'],
  ['CFBundleName', '$(PRODUCT_NAME)'], ['CFBundlePackageType', 'XPC!'],
  ['CFBundleShortVersionString', '$(MARKETING_VERSION)'], ['CFBundleVersion', '$(CURRENT_PROJECT_VERSION)']
].map(([key, value]) => `<key>${key}</key><string>${xml(value)}</string>`).join('\n');
info += `<key>NSExtension</key><dict>
<key>NSExtensionPointIdentifier</key><string>com.apple.identitylookup.classification-ui</string>
<key>NSExtensionPrincipalClass</key><string>$(PRODUCT_MODULE_NAME).ReportingViewController</string>
<key>NSExtensionAttributes</key><dict>
<key>ILClassificationExtensionNetworkReportDestination</key><string>${xml(endpoint.href)}</string>
</dict></dict>`;
fs.writeFileSync(path.join(root, 'Config/Reporting.generated.plist'), plist(info));
fs.writeFileSync(path.join(root, 'Config/Reporting.generated.entitlements'), plist(
  `<key>com.apple.developer.associated-domains</key><array><string>classificationreport:${xml(endpoint.hostname)}</string></array>`
));
fs.writeFileSync(path.join(root, 'project.reporting.generated.json'), JSON.stringify(spec, null, 2) + '\n');
console.log('Created optional reporting configuration. No reports were sent. Verify your server, associated domain, privacy disclosures, and delivery on an iPhone before distribution.');
