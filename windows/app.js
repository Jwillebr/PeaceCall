(function () {
  'use strict';
  const E = window.PeaceCallEngine;
  const byId = id => document.getElementById(id);
  const KEY = 'peace-call-windows-v1';
  const scenarios = { known: '+12125550100', label: '+14165550100', new: '+13055550100' };
  const titles = { block: 'Block', identify: 'Label only', allow: 'Allow in Peace Call' };
  let writable = true, unreadable = null, pending = null, selectedPanel = 'simulation';
  const empty = () => ({ version: 1, snapshot: E.emptySnapshot(), enabled: true, total: 0, blocked: 0, rang: 0, history: [] });

  function validateWorkspace(value) {
    if (!value || value.version !== 1 || typeof value.enabled !== 'boolean') throw new Error('Unsupported saved workspace version.');
    for (const key of ['total', 'blocked', 'rang']) if (!Number.isSafeInteger(value[key]) || value[key] < 0) throw new Error('Invalid simulation counters.');
    if (value.total !== value.blocked + value.rang || !Array.isArray(value.history) || value.history.length > 100) throw new Error('Invalid simulation history.');
    const history = value.history.map(item => {
      if (!item || !['block', 'ring', 'label'].includes(item.verdict) || !Number.isFinite(Date.parse(item.at))) throw new Error('Invalid simulation event.');
      const result = { number: item.number === null ? null : E.normalize(item.number), at: item.at, verdict: item.verdict };
      for (const key of ['title', 'detail', 'match']) {
        if (typeof item[key] !== 'string' || item[key].length > 600) throw new Error('Invalid simulation event text.');
        result[key] = item[key];
      }
      return result;
    });
    return { version: 1, enabled: value.enabled, snapshot: E.validateSnapshot(value.snapshot), total: value.total, blocked: value.blocked, rang: value.rang, history };
  }
  function storageWarning(message) {
    byId('storage-warning').textContent = message;
    byId('storage-warning').hidden = false;
    byId('save-status').textContent = 'Session only · export a backup';
  }
  function load() {
    try {
      unreadable = localStorage.getItem(KEY);
      if (!unreadable) return empty();
      const value = validateWorkspace(JSON.parse(unreadable));
      unreadable = null;
      return value;
    } catch (error) {
      writable = false;
      storageWarning('Saved data is unavailable or unreadable. It has not been overwritten. Changes will remain in memory only; export a backup from Lists & data. ' + error.message);
      byId('recover').hidden = unreadable === null;
      return empty();
    }
  }
  let state = load();
  let plan = E.compile(state.snapshot);
  function notify(message) {
    byId('message').textContent = message || '';
    byId('message').hidden = !message;
    byId('error').hidden = true;
  }
  function showError(error) {
    byId('error').textContent = error.message || String(error);
    byId('error').hidden = false;
    byId('message').hidden = true;
  }
  function persist() {
    if (!writable) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (error) {
      writable = false;
      storageWarning('The browser could not save your latest changes. They remain in memory only. Export rules & reports before closing this tab. ' + error.message);
    }
  }
  function apply(next, message, rebuild = true) {
    const nextPlan = rebuild ? E.compile(next.snapshot) : plan;
    state = next;
    plan = nextPlan;
    persist();
    render();
    notify(message);
  }
  function showPanel(name) {
    selectedPanel = name;
    for (const button of document.querySelectorAll('[data-panel]')) {
      const active = button.dataset.panel === name;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
      byId(button.dataset.panel + '-panel').hidden = !active;
    }
  }
  function element(tag, text, className) {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    if (className) item.className = className;
    return item;
  }
  function actionButton(text, handler) {
    const button = element('button', text);
    button.type = 'button';
    button.addEventListener('click', handler);
    return button;
  }
  function preview() {
    try {
      const input = byId('scenario').value === 'hidden' ? null : byId('incoming').value;
      const result = E.decide(plan, input, state.enabled);
      byId('result-title').textContent = result.title;
      byId('result-detail').textContent = result.detail;
      byId('result-match').textContent = result.match;
    } catch (error) {
      byId('result-title').textContent = 'Number needs correction';
      byId('result-detail').textContent = error.message;
      byId('result-match').textContent = 'No simulated call counted.';
    }
  }
  function render() {
    byId('protection').checked = state.enabled;
    byId('total').textContent = state.total;
    byId('blocked').textContent = state.blocked;
    byId('rang').textContent = state.rang;
    byId('rule-blocks').textContent = plan.blocked.length;
    byId('rule-labels').textContent = plan.identified.length;
    const feed = state.snapshot.feed;
    byId('feed-status').textContent = feed ? 'A list is ready to test.' : 'Start with a clean slate.';
    byId('feed-description').textContent = feed ? feed.source : 'No reputation list installed. Add a number or load the fictional demo to try blocking.';
    byId('source-detail').textContent = feed ? feed.source + ' · ' + feed.rules.length.toLocaleString() + ' entries · updated ' + feed.updatedAt : 'No imported list.';
    byId('export-feed').disabled = !feed;
    byId('remove-feed').disabled = !feed;
    preview();
    byId('history-empty').hidden = state.history.length > 0;
    byId('clear-history').disabled = !state.history.length;
    byId('history').replaceChildren(...state.history.slice(-12).reverse().map(call => {
      const row = element('li');
      const main = element('div', undefined, 'record-main');
      main.append(element('strong', call.number || 'Hidden caller ID'), element('small', call.match));
      row.append(main, element('span', call.title.replace('Would ', ''), 'outcome'));
      return row;
    }));
    byId('rules-empty').hidden = state.snapshot.personalRules.length > 0;
    byId('rules').replaceChildren(...state.snapshot.personalRules.slice(0,200).map(rule => {
      const row = element('li');
      const main = element('div', undefined, 'record-main');
      main.append(element('strong', rule.number), element('small', titles[rule.action] + ' · ' + rule.label));
      const controls = element('div', undefined, 'record-actions');
      controls.append(actionButton('Edit', () => {
        byId('rule-number').value = rule.number;
        byId('rule-action').value = rule.action;
        byId('rule-label').value = rule.label;
        byId('rule-number').focus();
      }), actionButton('Remove', () => {
        try { apply({ ...state, snapshot: E.removeRule(state.snapshot, rule.number) }, 'Personal choice removed. A matching imported rule now applies.'); }
        catch (error) { showError(error); }
      }));
      row.append(main, controls);
      return row;
    }));
    byId('reports-empty').hidden = state.snapshot.reports.length > 0;
    byId('report-count').textContent = state.snapshot.reports.length;
    byId('export-reports').disabled = !state.snapshot.reports.length;
    const last = state.history.at(-1);
    byId('use-last').disabled = !last?.number;
    byId('reports').replaceChildren(...state.snapshot.reports.slice(-100).reverse().map(report => {
      const row = element('li');
      const main = element('div', undefined, 'record-main');
      main.append(element('strong', report.number), element('small', report.reason + ' · ' + new Date(report.createdAt).toLocaleString()));
      row.append(main, actionButton('Delete', () => {
        const snapshot = { ...state.snapshot, reports: state.snapshot.reports.filter(item => item.id !== report.id) };
        apply({ ...state, snapshot }, 'Local report deleted. Personal blocking choices remain.');
      }));
      return row;
    }));
  }
  function review(title, detail, warning, action) {
    pending = action;
    byId('review-title').textContent = title;
    byId('review-detail').textContent = detail;
    byId('review-warning').textContent = warning;
    byId('review-dialog').returnValue = 'cancel';
    byId('review-dialog').showModal();
  }
  function reviewFeed(feed) {
    const blocked = feed.rules.filter(rule => rule.action === 'block').length;
    review('Replace reputation list?', feed.source + ' · ' + blocked + ' blocks · ' + (feed.rules.length - blocked) + ' caller labels · updated ' + feed.updatedAt,
      'This replaces the previous imported list. Personal choices remain. Trust the source before applying: an imported entry can block a legitimate caller.',
      () => apply({ ...state, snapshot: { ...state.snapshot, feed } }, 'Reputation list loaded into the simulator. No iPhone settings changed.'));
  }
  function download(filename, value, raw = false) {
    const blob = new Blob([raw ? value : JSON.stringify(value, null, 2)], { type: raw ? 'text/plain' : 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = element('a');
    link.href = url; link.download = filename;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Export requested. Check your browser’s Downloads. This copy is separate from browser storage.');
  }
  async function readFile(input, accept) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    try {
      if (file.size > 10000000) throw new Error('File is too large. Maximum import size is 10 MB.');
      const data = await file.text();
      accept(JSON.parse(data));
    } catch (error) { showError(error); }
  }
  for (const button of document.querySelectorAll('[data-panel]')) button.addEventListener('click', () => showPanel(button.dataset.panel));
  byId('scenario').addEventListener('change', () => {
    const value = byId('scenario').value;
    byId('incoming').disabled = value === 'hidden';
    byId('incoming').value = value === 'hidden' ? '' : (scenarios[value] || byId('incoming').value);
    preview();
  });
  byId('incoming').addEventListener('input', () => { byId('scenario').value = 'custom'; preview(); });
  byId('protection').addEventListener('change', () => apply({ ...state, enabled: byId('protection').checked }, 'Simulated protection ' + (byId('protection').checked ? 'enabled.' : 'disabled.'), false));
  byId('call-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const result = E.decide(plan, byId('scenario').value === 'hidden' ? null : byId('incoming').value, state.enabled);
      const blocked = result.verdict === 'block' ? 1 : 0;
      apply({ ...state, total: state.total + 1, blocked: state.blocked + blocked, rang: state.rang + 1 - blocked,
        history: [...state.history, { ...result, at: E.now() }].slice(-100) }, 'Simulated one call. No real phone activity occurred.', false);
    } catch (error) { showError(error); }
  });
  byId('sample').addEventListener('click', () => {
    const sample = E.runSample(plan, state.enabled);
    apply({ ...state, total: state.total + sample.total, blocked: state.blocked + sample.blocked, rang: state.rang + sample.rang,
      history: [...state.history, ...sample.results.map(result => ({ ...result, at: E.now() }))].slice(-100) },
    '40 synthetic calls: ' + sample.blocked + ' would block, ' + sample.rang + ' would ring. No reports were created automatically.', false);
  });
  byId('clear-history').addEventListener('click', () => {
    review('Clear simulation history?', 'This clears the simulated call log and its counters.', 'Rules, imported lists, and local reports remain.',
      () => apply({ ...state, total: 0, blocked: 0, rang: 0, history: [] }, 'Simulation history cleared.', false));
  });
  byId('rule-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const rule = { number: byId('rule-number').value, action: byId('rule-action').value, label: byId('rule-label').value };
      apply({ ...state, snapshot: E.setRule(state.snapshot, rule) }, 'Personal choice saved. It takes priority over a matching imported entry.');
    } catch (error) { showError(error); }
  });
  byId('use-last').addEventListener('click', () => { byId('report-number').value = state.history.at(-1)?.number || ''; });
  byId('report-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const report = { id: crypto.randomUUID(), number: byId('report-number').value, reason: byId('report-reason').value, createdAt: E.now() };
      const snapshot = E.recordReport(state.snapshot, report, byId('report-block').checked);
      apply({ ...state, snapshot }, 'Report saved locally. Nothing was sent to a carrier, regulator, or reputation service.');
    } catch (error) { showError(error); }
  });
  byId('demo').addEventListener('click', () => reviewFeed(E.demoFeed()));
  byId('import-feed').addEventListener('click', () => byId('feed-file').click());
  byId('feed-file').addEventListener('change', () => readFile(byId('feed-file'), value => reviewFeed(E.validateFeed(value))));
  byId('remove-feed').addEventListener('click', () => review('Remove imported list?', 'This removes imported blocking and caller labels.', 'Personal choices and local reports remain.',
    () => apply({ ...state, snapshot: { ...state.snapshot, feed: null } }, 'Imported list removed.')));
  byId('export-feed').addEventListener('click', () => { if (state.snapshot.feed) download('PeaceCall-reputation.json', state.snapshot.feed); });
  byId('export-reports').addEventListener('click', () => download('PeaceCall-private-reports.json', state.snapshot.reports));
  byId('export-snapshot').addEventListener('click', () => download('PeaceCall-private-workspace.json', state.snapshot));
  byId('import-snapshot').addEventListener('click', () => byId('snapshot-file').click());
  byId('snapshot-file').addEventListener('change', () => readFile(byId('snapshot-file'), value => {
    const snapshot = E.validateSnapshot(value);
    review('Restore rules & reports?', snapshot.personalRules.length + ' personal choices, ' + (snapshot.feed?.rules.length || 0) + ' imported entries, ' + snapshot.reports.length + ' reports.',
      'This replaces your saved rules, imported list, and reports. Export a backup first if you need the current data. Simulated call history remains.',
      () => apply({ ...state, snapshot }, 'Rules and reports restored locally.'));
  }));
  byId('recover').addEventListener('click', () => { if (unreadable !== null) download('PeaceCall-unreadable-storage.txt', unreadable, true); });
  byId('reset').addEventListener('click', () => review('Delete all local workspace data?', 'All rules, imported entries, reports, and simulated call history in this browser will be removed.', 'Export a backup first if needed. Previously exported files are separate copies.', () => {
    try {
      localStorage.removeItem(KEY);
      writable = true; unreadable = null;
      byId('storage-warning').hidden = true; byId('recover').hidden = true;
      byId('save-status').textContent = 'Saved in this browser';
      apply(empty(), 'Local workspace cleared.');
    } catch (error) { showError(error); }
  }));
  byId('review-dialog').addEventListener('close', () => {
    const action = pending;
    pending = null;
    if (byId('review-dialog').returnValue === 'apply' && action) {
      try { action(); } catch (error) { showError(error); }
    }
  });
  // Another tab's writes must not silently overwrite data in this tab.
  window.addEventListener('storage', event => {
    if (event.key === KEY) {
      writable = false;
      storageWarning('Another tab changed this workspace. This tab is now session only to prevent overwriting those changes. Export any work, then reload this tab.');
    }
  });
  render();
  showPanel(selectedPanel);
})();
