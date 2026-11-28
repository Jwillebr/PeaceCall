(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PeaceCallEngine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const actions = ['block', 'identify', 'allow'];
  const reasons = ['Robocall', 'Suspected scam', 'Unwanted marketing', 'Other unwanted call'];
  const MAX_RULES = 50000;
  const fail = message => { throw new Error(message); };
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  function normalize(input) {
    if (typeof input !== 'string') fail('Enter a phone number.');
    const raw = input.trim();
    if (!raw || !/^[+0-9 ().-]+$/.test(raw)) fail('Use 10 U.S./Canadian digits, or + and a country code. Extensions and short codes are unsupported.');
    const digits = raw.replace(/[^0-9]/g, '');
    const nanp = number => /^1[2-9][0-9]{2}[2-9][0-9]{6}$/.test(number);
    if (raw.startsWith('+')) {
      if ((raw.match(/\+/g) || []).length !== 1 || !/^[1-9][0-9]{7,14}$/.test(digits) || (digits.startsWith('1') && !nanp(digits))) fail('Invalid international number. Include + and the country code.');
      return '+' + digits;
    }
    const number = digits.length === 10 ? '1' + digits : digits;
    if (raw.includes('+') || !nanp(number)) fail('Enter a valid 10-digit U.S./Canadian number, or + and a country code.');
    return '+' + number;
  }
  function text(value, maximum, name) {
    if (typeof value !== 'string') fail(name + ' is required.');
    const result = value.trim();
    if (!result || Array.from(result).length > maximum || /[\u0000-\u001f\u007f-\u009f]/.test(result)) fail(name + ' must contain 1–' + maximum + ' characters and no control characters.');
    return result;
  }
  function timestamp(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)) fail('Dates must use UTC, for example 2026-11-28T00:00:00Z.');
    const time = new Date(value);
    if (!Number.isFinite(time.getTime()) || time.toISOString().replace('.000Z', 'Z') !== value) fail('Invalid date.');
    return value;
  }
  function now() { return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'); }
  function validateRule(value) {
    if (!object(value) || !actions.includes(value.action)) fail('A rule must use block, identify, or allow.');
    return { number: normalize(value.number), action: value.action, label: text(value.label, 60, 'Caller label') };
  }
  function validateRules(values, allow) {
    if (!Array.isArray(values)) fail('Expected a list of rules.');
    if (values.length > MAX_RULES) fail('This development version supports up to 50,000 rules per list.');
    const seen = new Set();
    return values.map(value => {
      const rule = validateRule(value);
      if (!allow && rule.action === 'allow') fail('Imported lists support block and identify. Allow choices belong in your personal list.');
      if (seen.has(rule.number)) fail('Duplicate number after normalization: ' + rule.number);
      seen.add(rule.number);
      return rule;
    });
  }
  function validateFeed(value) {
    if (!object(value) || value.schemaVersion !== 1) fail('Unsupported reputation list version. Expected schemaVersion 1.');
    return { schemaVersion: 1, source: text(value.source, 120, 'Source'), updatedAt: timestamp(value.updatedAt), rules: validateRules(value.rules, false) };
  }
  function emptySnapshot() { return { schemaVersion: 1, personalRules: [], feed: null, reports: [] }; }
  function validateReport(value) {
    if (!object(value) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.id) || !reasons.includes(value.reason)) fail('Invalid local report.');
    return { id: value.id, number: normalize(value.number), reason: value.reason, createdAt: timestamp(value.createdAt) };
  }
  function validateSnapshot(value) {
    if (!object(value) || value.schemaVersion !== 1 || !Array.isArray(value.reports) || value.reports.length > 5000) fail('Unsupported snapshot or too many local reports (maximum 5,000).');
    const reports = value.reports.map(validateReport);
    if (new Set(reports.map(report => report.id)).size !== reports.length) fail('Duplicate report identifiers.');
    return { schemaVersion: 1, personalRules: validateRules(value.personalRules, true), feed: value.feed == null ? null : validateFeed(value.feed), reports };
  }
  function compile(value) {
    const snapshot = validateSnapshot(value);
    const effective = new Map((snapshot.feed?.rules || []).map(rule => [rule.number, { ...rule, source: 'Imported list' }]));
    for (const rule of snapshot.personalRules) effective.set(rule.number, { ...rule, source: 'Personal choice' });
    const blocked = [], identified = [];
    for (const rule of effective.values()) {
      if (rule.action === 'block') blocked.push(Number(rule.number.slice(1)));
      if (rule.action === 'identify') identified.push({ number: Number(rule.number.slice(1)), label: rule.label });
    }
    blocked.sort((a, b) => a - b);
    identified.sort((a, b) => a.number - b.number);
    return { effective, blocked, identified };
  }
  function decide(plan, input, enabled = true) {
    const number = input == null ? null : normalize(input);
    const rule = number ? plan.effective.get(number) : null;
    if (!enabled) return { number, verdict: 'ring', title: 'Would ring', detail: 'Protection is off in this simulation.', match: 'Protection disabled' };
    if (!number) return { number: null, verdict: 'ring', title: 'Would ring · hidden ID', detail: 'No phone number is available for an exact match.', match: 'No number available' };
    if (!rule) return { number, verdict: 'ring', title: 'Would ring · unclassified', detail: 'No matching rule. A new or spoofed number may get through; this does not mean it is safe.', match: 'No matching entry' };
    if (rule.action === 'allow') return { number, verdict: 'ring', title: 'Would ring · personal allow', detail: 'Your choice exempts this number from Peace Call’s list.', match: rule.source + ' · ' + rule.label };
    if (rule.action === 'identify') return { number, verdict: 'label', title: 'Would ring with label', detail: rule.label, match: rule.source + ' · label only' };
    return { number, verdict: 'block', title: 'Would block', detail: 'Exact match in the simulated loaded blocking list.', match: rule.source + ' · ' + rule.label };
  }
  function setRule(snapshot, input) {
    const rule = validateRule(input);
    const next = { ...snapshot, personalRules: [...snapshot.personalRules.filter(item => item.number !== rule.number), rule].sort((a, b) => a.number.localeCompare(b.number)) };
    return validateSnapshot(next);
  }
  function removeRule(snapshot, number) {
    const canonical = normalize(number);
    return validateSnapshot({ ...snapshot, personalRules: snapshot.personalRules.filter(rule => rule.number !== canonical) });
  }
  function recordReport(snapshot, input, block) {
    const report = validateReport(input);
    let next = validateSnapshot({ ...snapshot, reports: [...snapshot.reports, report] });
    if (block) next = setRule(next, { number: report.number, action: 'block', label: report.reason });
    return next;
  }
  function sampleCalls() {
    return [...Array(20).fill('+12125550100'), ...Array(8).fill('+14165550100'),
      ...Array.from({ length: 8 }, (_, i) => '+1305555010' + i), ...Array(4).fill('+12125550102')];
  }
  function runSample(plan, enabled) {
    const results = sampleCalls().map(number => decide(plan, number, enabled));
    const blocked = results.filter(result => result.verdict === 'block').length;
    return { results, total: results.length, blocked, rang: results.length - blocked };
  }
  function demoFeed() {
    return validateFeed({ schemaVersion: 1, source: 'Fictional demonstration — not a real spam database', updatedAt: '2026-11-28T00:00:00Z', rules: [
      { number: '+12125550100', action: 'block', label: 'Demo blocked caller' },
      { number: '+14165550100', action: 'identify', label: 'Demo caller label' }
    ] });
  }
  return Object.freeze({ actions, reasons, normalize, now, validateRule, validateFeed, emptySnapshot, validateSnapshot, compile, decide, setRule, removeRule, recordReport, sampleCalls, runSample, demoFeed });
});
