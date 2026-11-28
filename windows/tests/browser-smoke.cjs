// Optional real-browser checks. Node 22+ and a local Edge/Chrome installation; no packages.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '../..');
const browserPath = process.env.PEACE_CALL_BROWSER || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'
].find(file => fs.existsSync(file));
if (!browserPath) throw new Error('No Edge/Chrome executable found. Set PEACE_CALL_BROWSER to its full path.');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'peace-call-browser-'));
const browser = spawn(browserPath, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', '--disable-component-update', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
{ windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
const exited = new Promise(resolve => browser.once('exit', resolve));
let socket, nextID = 0;
const pending = new Map();
const errors = [];
let session;
function send(method, params = {}, sessionId) {
  const id = ++nextID;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 15000);
    pending.set(id, { resolve, reject, timeout });
    socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}
const page = (method, params = {}) => send(method, params, session);
async function evaluate(expression) {
  const result = await page('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(expression) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) { if (await evaluate(expression)) return; await delay(100); }
  throw new Error('Page check timed out: ' + expression);
}
async function click(id) { await evaluate(`document.getElementById(${JSON.stringify(id)}).click()`); }
async function text(id) { return evaluate(`document.getElementById(${JSON.stringify(id)}).textContent`); }
async function field(id, value, type = 'input') {
  await evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event(${JSON.stringify(type)},{bubbles:true}));})()`);
}
async function screenshot(filename, width, height) {
  await page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await delay(100);
  assert.equal(await evaluate('document.documentElement.scrollWidth > window.innerWidth'), false, 'Horizontal overflow at width ' + width);
  const layout = await page('Page.getLayoutMetrics');
  const size = layout.cssContentSize;
  const result = await page('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: Math.ceil(size.width), height: Math.ceil(size.height), scale: 1 } });
  fs.writeFileSync(path.join(root, 'artifacts', filename), Buffer.from(result.data, 'base64'));
}

(async () => {
  try {
    const endpoint = await new Promise((resolve, reject) => {
      let output = '';
      const activePort = path.join(profile, 'DevToolsActivePort');
      const poll = setInterval(() => {
        if (!fs.existsSync(activePort)) return;
        const [port, endpointPath] = fs.readFileSync(activePort, 'utf8').trim().split(/\r?\n/);
        if (port && endpointPath) finish('ws://127.0.0.1:' + port + endpointPath);
      }, 100);
      const timer = setTimeout(() => { clearInterval(poll); reject(new Error('Browser did not provide a debugging endpoint. ' + output.slice(-1000))); }, 20000);
      function finish(value) { clearTimeout(timer); clearInterval(poll); resolve(value); }
      browser.once('error', error => { clearTimeout(timer); clearInterval(poll); reject(error); });
      browser.stderr.on('data', chunk => {
        output += chunk.toString();
        const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) finish(match[1]);
      });
    });
    socket = new WebSocket(endpoint);
    await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      const handler = pending.get(message.id);
      if (handler) {
        pending.delete(message.id); clearTimeout(handler.timeout);
        message.error ? handler.reject(new Error(JSON.stringify(message.error))) : handler.resolve(message.result);
      }
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push(message.params.entry.text);
    });
    const target = await send('Target.createTarget', { url: 'about:blank' });
    session = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).sessionId;
    await page('Page.enable'); await page('Runtime.enable'); await page('Log.enable');
    await page('Page.navigate', { url: pathToFileURL(path.join(root, 'windows/index.html')).href });
    await waitFor('window.PeaceCallEngine && document.getElementById("result-detail").textContent.length > 0');
    assert.equal(await text('total'), '0'); assert.equal(await text('rule-blocks'), '0');
    await click('demo'); await waitFor('document.getElementById("review-dialog").open');
    await click('review-confirm'); await waitFor('document.getElementById("rule-blocks").textContent === "1"');
    await click('sample'); assert.equal(await text('total'), '40'); assert.equal(await text('blocked'), '20'); assert.equal(await text('rang'), '20');
    assert.equal(await text('report-count'), '0');
    console.log('PASS browser: empty initial list, review/apply demo, and 40-call sample with no automatic reports');

    await evaluate('document.querySelector("[data-panel=numbers]").click()');
    await field('rule-number', '2125550100'); await field('rule-action', 'allow', 'change'); await field('rule-label', 'Trusted caller');
    await evaluate('document.getElementById("rule-form").requestSubmit()');
    assert.equal(await text('rule-blocks'), '0');
    await evaluate('document.querySelector("[data-panel=simulation]").click()');
    await click('sample'); assert.equal(await text('total'), '80'); assert.equal(await text('blocked'), '20');
    await page('Page.reload'); await waitFor('document.getElementById("total").textContent === "80"');
    assert.equal(await text('rule-blocks'), '0');
    console.log('PASS browser: personal allow overrides imported block and survives page reload');

    await evaluate('document.querySelector("[data-panel=numbers]").click()');
    await evaluate('document.querySelector("#rules .record-actions button:last-child").click()');
    assert.equal(await text('rule-blocks'), '1');
    await field('rule-number', '4165550100'); await field('rule-action', 'identify', 'change');
    await field('rule-label', '<img src=x onerror=alert(1)>');
    await evaluate('document.getElementById("rule-form").requestSubmit()');
    assert.equal(await evaluate('document.querySelectorAll("#rules img").length'), 0);
    console.log('PASS browser: rule removal restores feed and labels render as text, not HTML');

    await evaluate('document.querySelector("[data-panel=reports]").click()');
    await field('report-number', '3055550109');
    await evaluate('document.getElementById("report-form").requestSubmit()');
    assert.equal(await text('report-count'), '1'); assert.equal(await text('rule-blocks'), '1');
    await field('report-number', '3055550108'); await click('report-block');
    await evaluate('document.getElementById("report-form").requestSubmit()');
    assert.equal(await text('report-count'), '2'); assert.equal(await text('rule-blocks'), '2');
    console.log('PASS browser: report-only leaves rules unchanged; explicit block adds a rule');

    await evaluate('document.querySelector("[data-panel=data]").click()');
    await click('remove-feed'); await waitFor('document.getElementById("review-dialog").open');
    await evaluate('document.getElementById("review-dialog").dispatchEvent(new Event("cancel",{cancelable:true}));document.getElementById("review-dialog").close()');
    await delay(150); assert.equal(await text('rule-blocks'), '2');
    await click('reset'); await waitFor('document.getElementById("review-dialog").open');
    await evaluate('document.getElementById("review-dialog").close("cancel")');
    await delay(150); assert.equal(await text('report-count'), '2');
    console.log('PASS browser: cancelling list removal and workspace deletion preserves data');

    const invalidPath = path.join(profile, 'invalid.json');
    fs.writeFileSync(invalidPath, JSON.stringify({ schemaVersion: 99 }));
    const dom = await page('DOM.getDocument');
    let node = await page('DOM.querySelector', { nodeId: dom.root.nodeId, selector: '#feed-file' });
    await page('DOM.setFileInputFiles', { nodeId: node.nodeId, files: [invalidPath] });
    await waitFor('!document.getElementById("error").hidden'); assert.equal(await text('rule-blocks'), '2');
    node = await page('DOM.querySelector', { nodeId: dom.root.nodeId, selector: '#feed-file' });
    await page('DOM.setFileInputFiles', { nodeId: node.nodeId, files: [path.join(root, 'Examples/reputation-demo.json')] });
    await waitFor('document.getElementById("review-dialog").open'); await click('review-confirm');
    await waitFor('!document.getElementById("review-dialog").open');
    assert.equal(await text('rule-blocks'), '2');
    console.log('PASS browser: invalid import preserves data; native example JSON imports through the actual file picker');

    await evaluate('document.querySelector("[data-panel=simulation]").click()');
    await field('scenario', 'known', 'change');
    await field('incoming', '911');
    await evaluate('document.getElementById("call-form").requestSubmit()');
    assert.equal(await text('total'), '80');
    await field('scenario', 'hidden', 'change');
    await evaluate('document.getElementById("call-form").requestSubmit()');
    assert.equal(await text('total'), '81');
    assert.equal(await evaluate('document.getElementById("use-last").disabled'), true);
    await field('scenario', 'known', 'change');
    fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
    await screenshot('windows-desktop.png', 1280, 900);
    await screenshot('windows-mobile.png', 390, 844);
    console.log('PASS browser: invalid numbers are not counted; hidden IDs cannot prefill reports; desktop and 390px layouts have no horizontal overflow');

    await evaluate('localStorage.setItem("peace-call-windows-v1","broken saved data")');
    await page('Page.reload');
    await waitFor('!document.getElementById("storage-warning").hidden');
    await click('sample');
    assert.equal(await evaluate('localStorage.getItem("peace-call-windows-v1")'), 'broken saved data');
    assert.equal(await text('total'), '40');
    assert.deepEqual(errors, [], 'Browser runtime/console errors');
    console.log('PASS browser: unreadable saved data is preserved; session-only simulation still works; no runtime errors');
  } finally {
    for (const handler of pending.values()) { clearTimeout(handler.timeout); handler.reject(new Error('Browser test ending')); }
    pending.clear();
    if (socket?.readyState === 1) { try { await send('Browser.close'); } catch {} socket.close(); }
    const stopped = await Promise.race([exited.then(() => true), delay(3000).then(() => false)]);
    if (!stopped) { browser.kill(); await Promise.race([exited, delay(3000)]); }
    assert.equal(path.dirname(profile), os.tmpdir());
    assert.ok(path.basename(profile).startsWith('peace-call-browser-'));
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    catch { console.log('Temporary browser profile remains at ' + profile); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
