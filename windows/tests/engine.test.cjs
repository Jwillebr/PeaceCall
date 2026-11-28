const { test } = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine.js');
const rule = (number, action = 'block', label = 'Test caller') => ({ number, action, label });
const demo = () => ({ ...E.emptySnapshot(), feed: E.demoFeed() });
const report = () => ({ id: '12345678-1234-4234-8234-123456789012', number: '(212) 555-0100', reason: 'Robocall', createdAt: '2026-11-28T00:00:00Z' });

test('U.S. and Canadian inputs normalize with country code', () => {
  assert.equal(E.normalize('(212) 555-0100'), '+12125550100');
  assert.equal(E.normalize('1-416-555-0100'), '+14165550100');
});
test('international numbers require an explicit +', () => {
  assert.equal(E.normalize('+44 20 7946 0958'), '+442079460958');
  assert.throws(() => E.normalize('442079460958'));
});
test('rejects short codes, ambiguous input, extensions, and malformed numbers', () => {
  for (const value of ['', '911', '988', 'anonymous', '0000000000', '1125550100', '2121550100', '+0123456789', '++12125550100', '1+2125550100', '2125550100 ext 9', '2125550100#9', '２１２５５５０１００', '+1234567890123456']) assert.throws(() => E.normalize(value), value);
});
test('empty app blocks no calls and treats no match as unclassified', () => {
  const plan = E.compile(E.emptySnapshot());
  assert.deepEqual(plan.blocked, []);
  assert.equal(E.decide(plan, '2125550100').title, 'Would ring · unclassified');
});
test('demo list provides a block and a caller label', () => {
  const plan = E.compile(demo());
  assert.equal(E.decide(plan, '2125550100').verdict, 'block');
  assert.equal(E.decide(plan, '4165550100').verdict, 'label');
});
test('personal allow overrides imported blocking', () => {
  const snapshot = E.setRule(demo(), rule('2125550100', 'allow'));
  assert.equal(E.decide(E.compile(snapshot), '2125550100').verdict, 'ring');
  assert.equal(E.compile(snapshot).blocked.length, 0);
});
test('personal label replaces imported block', () => {
  const snapshot = E.setRule(demo(), rule('2125550100', 'identify', 'My delivery'));
  assert.equal(E.decide(E.compile(snapshot), '2125550100').detail, 'My delivery');
  assert.equal(E.compile(snapshot).blocked.length, 0);
});
test('removing a personal exception restores the imported block', () => {
  let snapshot = E.setRule(demo(), rule('2125550100', 'allow'));
  snapshot = E.removeRule(snapshot, '+12125550100');
  assert.equal(E.decide(E.compile(snapshot), '2125550100').verdict, 'block');
});
test('replacing personal rule does not produce duplicates', () => {
  let snapshot = E.setRule(demo(), rule('2125550100'));
  snapshot = E.setRule(snapshot, rule('+1 (212) 555-0100', 'allow'));
  assert.equal(snapshot.personalRules.length, 1);
});
test('directory entries are numeric, ordered, and disjoint', () => {
  let snapshot = E.emptySnapshot();
  for (const [number, action] of [['+442079460958', 'block'], ['4165550100', 'block'], ['2125550100', 'block'], ['6045550100', 'identify'], ['3055550100', 'identify']]) snapshot = E.setRule(snapshot, rule(number, action));
  const plan = E.compile(snapshot);
  assert.deepEqual(plan.blocked, [12125550100, 14165550100, 442079460958]);
  assert.deepEqual(plan.identified.map(item => item.number), [13055550100, 16045550100]);
  assert.ok(plan.identified.every(item => !plan.blocked.includes(item.number)));
});
test('duplicate imported numbers are rejected after normalization', () => {
  const feed = E.demoFeed(); feed.rules.push(rule('2125550100', 'identify'));
  assert.throws(() => E.validateFeed(feed), /Duplicate/);
});
test('rejects unsupported schemas, feed allow rules, and unknown actions', () => {
  assert.throws(() => E.validateFeed({ ...E.demoFeed(), schemaVersion: 2 }));
  assert.throws(() => E.validateSnapshot({ ...E.emptySnapshot(), schemaVersion: 2 }));
  assert.throws(() => E.validateFeed({ ...E.demoFeed(), rules: [rule('2125550100', 'allow')] }));
  assert.throws(() => E.validateRule(rule('2125550100', 'guess')));
});
test('import validation does not bypass phone number validation', () => {
  assert.throws(() => E.validateFeed({ ...E.demoFeed(), rules: [rule('911')] }));
});
test('labels are trimmed and reject blank, oversized, or control-containing values', () => {
  assert.equal(E.validateRule(rule('2125550100', 'identify', ' Delivery ')).label, 'Delivery');
  for (const label of [' ', 'x'.repeat(61), 'Bad\nLabel', 'Bad\tLabel']) assert.throws(() => E.validateRule(rule('2125550100', 'identify', label)));
});
test('feed dates are real UTC dates compatible with native JSON export', () => {
  for (const updatedAt of ['not a date', '2026-02-31T00:00:00Z', '2026-11-28', '2026-11-28T00:00:00.123Z']) assert.throws(() => E.validateFeed({ ...E.demoFeed(), updatedAt }));
  assert.equal(E.validateFeed(E.demoFeed()).updatedAt, '2026-11-28T00:00:00Z');
});
test('feed limit rejects oversized arrays before validating their contents', () => {
  assert.throws(() => E.validateFeed({ ...E.demoFeed(), rules: new Array(50001).fill(null) }), /50,000/);
});
test('disabled protection rings even known blocked numbers', () => {
  assert.equal(E.decide(E.compile(demo()), '2125550100', false).verdict, 'ring');
});
test('hidden caller ID is outside exact number matching', () => {
  assert.equal(E.decide(E.compile(demo()), null).title, 'Would ring · hidden ID');
});
test('40-call sample starts at 0 blocked without a list and 20 blocked with demo', () => {
  assert.equal(E.runSample(E.compile(E.emptySnapshot()), true).blocked, 0);
  const sample = E.runSample(E.compile(demo()), true);
  assert.deepEqual({ total: sample.total, blocked: sample.blocked, rang: sample.rang }, { total: 40, blocked: 20, rang: 20 });
  assert.equal(E.runSample(E.compile(demo()), false).blocked, 0);
});
test('personal exception changes sample results deterministically', () => {
  const snapshot = E.setRule(demo(), rule('2125550100', 'allow'));
  assert.equal(E.runSample(E.compile(snapshot), true).blocked, 0);
});
test('local report alone does not create a rule', () => {
  const snapshot = E.recordReport(E.emptySnapshot(), report(), false);
  assert.equal(snapshot.reports.length, 1);
  assert.equal(E.compile(snapshot).blocked.length, 0);
});
test('explicit report blocking creates a personal block', () => {
  const snapshot = E.recordReport(E.emptySnapshot(), report(), true);
  assert.deepEqual(E.compile(snapshot).blocked, [12125550100]);
});
test('invalid report or duplicate ID leaves original snapshot unchanged', () => {
  const snapshot = E.recordReport(E.emptySnapshot(), report(), false);
  assert.throws(() => E.recordReport(snapshot, report(), true), /Duplicate/);
  assert.throws(() => E.recordReport(snapshot, { ...report(), number: '911' }, true));
  assert.equal(snapshot.reports.length, 1);
  assert.equal(snapshot.personalRules.length, 0);
});
test('snapshot roundtrip preserves native-compatible rules and reports', () => {
  let snapshot = E.setRule(demo(), rule('4165550100', 'allow'));
  snapshot = E.recordReport(snapshot, report(), false);
  assert.deepEqual(E.validateSnapshot(JSON.parse(JSON.stringify(snapshot))), snapshot);
});
test('failed feed import does not mutate existing list', () => {
  const snapshot = demo(), original = JSON.stringify(snapshot);
  assert.throws(() => E.validateFeed({ schemaVersion: 99 }));
  assert.equal(JSON.stringify(snapshot), original);
});
test('prototype-like strings and HTML remain plain label data', () => {
  const snapshot = E.setRule(E.emptySnapshot(), rule('2125550100', 'identify', '<img src=x onerror=alert(1)>'));
  assert.equal(E.decide(E.compile(snapshot), '2125550100').detail, '<img src=x onerror=alert(1)>');
});
test('existing native demonstration JSON imports unchanged', () => {
  const fs = require('node:fs'), path = require('node:path');
  const feed = JSON.parse(fs.readFileSync(path.join(__dirname, '../../Examples/reputation-demo.json'), 'utf8'));
  assert.deepEqual(E.validateFeed(feed), feed);
});
