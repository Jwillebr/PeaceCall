// Read-only App Store Connect status from Windows. The private key stays outside Git.
'use strict';
const fs = require('node:fs');
const crypto = require('node:crypto');

async function main() {
  const args = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!['--key-file', '--key-id', '--issuer', '--bundle'].includes(args[i]) || !args[i + 1]) {
      throw new Error('Usage: node scripts/app-store-status.cjs --key-file PATH --key-id KEYID --issuer ISSUER_UUID [--bundle BUNDLE_ID]');
    }
    options[args[i]] = args[i + 1];
  }
  const kid = options['--key-id'];
  const issuer = options['--issuer'];
  if (!/^[A-Z0-9]{10}$/.test(kid || '') || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(issuer || '') || !options['--key-file']) {
    throw new Error('A local key file, team Key ID, and issuer UUID are required.');
  }
  const key = crypto.createPrivateKey(fs.readFileSync(options['--key-file']));
  if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails.namedCurve !== 'prime256v1') throw new Error('Expected an Apple ES256 key.');
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({ alg: 'ES256', kid, typ: 'JWT' }) + '.' + encode({ iss: issuer, iat: now, exp: now + 300, aud: 'appstoreconnect-v1' });
  const token = payload + '.' + crypto.sign('sha256', Buffer.from(payload), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  async function read(resource, params) {
    const url = new URL('https://api.appstoreconnect.apple.com/v1/' + resource);
    url.search = new URLSearchParams(params).toString();
    const response = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(30000) });
    const body = await response.json();
    if (!response.ok) throw new Error('Apple API HTTP ' + response.status + ': ' + (body.errors || []).map(error => error.title).join('; '));
    return body;
  }
  const bundle = options['--bundle'] || 'com.jwillebr.PeaceCall';
  const apps = await read('apps', { 'filter[bundleId]': bundle, limit: '1' });
  if (apps.data?.length !== 1) throw new Error('App record not found for ' + bundle);
  const app = apps.data[0];
  const builds = await read('builds', { 'filter[app]': app.id, sort: '-uploadedDate', limit: '5', include: 'buildBetaDetail,preReleaseVersion' });
  const included = new Map((builds.included || []).map(item => [item.type + ':' + item.id, item.attributes]));
  const results = builds.data.map(build => {
    const betaID = build.relationships?.buildBetaDetail?.data;
    const versionID = build.relationships?.preReleaseVersion?.data;
    const beta = betaID ? included.get(betaID.type + ':' + betaID.id) : null;
    const version = versionID ? included.get(versionID.type + ':' + versionID.id) : null;
    return { id: build.id, version: version?.version, build: build.attributes.version,
      processingState: build.attributes.processingState, internalBuildState: beta?.internalBuildState,
      usesNonExemptEncryption: build.attributes.usesNonExemptEncryption, uploadedDate: build.attributes.uploadedDate };
  });
  console.log(JSON.stringify({ appId: app.id, name: app.attributes.name, bundleId: bundle, builds: results }, null, 2));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
