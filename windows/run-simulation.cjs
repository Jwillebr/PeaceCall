// Decision model only: no browser control, browser storage, or network access.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const engine = require('./engine.js');

function run() {
  const project = path.resolve(__dirname, '..');
  const feed = engine.validateFeed(JSON.parse(fs.readFileSync(path.join(project, 'Examples/reputation-demo.json'), 'utf8')));
  const snapshot = { ...engine.emptySnapshot(), feed };
  const original = JSON.stringify(snapshot);
  const sample = engine.runSample(engine.compile(snapshot), true);
  const labeled = sample.results.filter(call => call.verdict === 'label').length;
  const unclassified = sample.results.filter(call => call.verdict === 'ring').length;
  assert.equal(sample.total, 40);
  assert.equal(sample.blocked + sample.rang, sample.total);
  assert.equal(labeled + unclassified, sample.rang);
  assert.equal(JSON.stringify(snapshot), original, 'Simulation must not modify rules or create reports.');

  const generatedAt = new Date();
  const report = {
    schemaVersion: 1,
    generatedAt: generatedAt.toISOString(),
    displayTimeZone: 'America/New_York',
    mode: 'Synthetic decision-model simulation; native Swift/iOS code not executed',
    source: feed.source,
    protectionEnabled: true,
    personalRules: 0,
    total: sample.total,
    wouldBlock: sample.blocked,
    wouldRing: sample.rang,
    wouldRingWithLabel: labeled,
    wouldRingUnclassified: unclassified,
    localSpamReportsCreated: snapshot.reports.length,
    externalReportsSent: 0,
    calls: sample.results.map((call, index) => ({ sequence: index + 1, ...call }))
  };
  const folder = path.join(project, 'artifacts', '40-call-runs');
  fs.mkdirSync(folder, { recursive: true });
  const basename = generatedAt.toISOString().replace(/[:.]/g, '-') + '-' + crypto.randomBytes(3).toString('hex');
  const jsonPath = path.join(folder, basename + '.json');
  const textPath = path.join(folder, basename + '.txt');
  const lines = [
    'PEACE CALL - 40-CALL SIMULATION',
    'Run: ' + generatedAt.toLocaleString('en-US', { timeZone: 'America/New_York', timeZoneName: 'short' }),
    '',
    'Synthetic inputs and a fictional reputation list. No real phone calls were made or blocked.',
    'This runs the JavaScript decision model, not the native iPhone extension.',
    'Browser state, personal rules, and saved browser reports were not accessed or changed.',
    '',
    'Simulated calls:              ' + report.total,
    'Would block:                  ' + report.wouldBlock,
    'Would ring (total):           ' + report.wouldRing,
    '  With a caller label:        ' + report.wouldRingWithLabel,
    '  Without a matching rule:    ' + report.wouldRingUnclassified,
    'Local spam reports created:   ' + report.localSpamReportsCreated,
    'External reports sent:        ' + report.externalReportsSent,
    '',
    'Source: ' + feed.source,
    'Protection enabled; no personal overrides.',
    'These fixed sample results do not measure real spam-detection accuracy.',
    '',
    'CALL-BY-CALL RESULTS',
    ...report.calls.map(call => String(call.sequence).padStart(2, '0') + '  ' + call.number + '  ' + call.title + '  |  ' + call.match),
    ''
  ];
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  fs.writeFileSync(textPath, lines.join('\r\n'), { flag: 'wx' });
  console.log(lines.slice(0, 18).join('\n'));
  console.log('\nFull results: ' + textPath);
  console.log('JSON results: ' + jsonPath);
}
try { run(); }
catch (error) { console.error('Simulation failed: ' + error.message); process.exitCode = 1; }
