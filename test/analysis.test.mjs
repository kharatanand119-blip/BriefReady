// Offline tests of the API and backend processing. They do NOT test Gemini's analysis quality.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const server = fileURLToPath(new URL('../server.js', import.meta.url));
const mock = new URL('./mock-gemini.mjs', import.meta.url).href;
let port = 4300;

async function withServer(reply, fn) {
  const replies = Array.isArray(reply) ? reply : [{ json: reply }];
  let calls = 0;
  const p = ++port;
  const child = spawn(process.execPath, ['--import', mock, server], {
    env: { ...process.env, PORT: String(p), GEMINI_API_KEY: 'test-key', MOCK_GEMINI: JSON.stringify(replies) },
    stdio: ['ignore', 'pipe', 'ignore']
  });
  child.stdout.on('data', d => { calls += (String(d).match(/MOCK_CALL/g) || []).length; });
  try {
    await new Promise((ok, fail) => { child.stdout.once('data', ok); child.once('exit', fail); });
    const base = `http://localhost:${p}`;
    await fn(async request => {
      const r = await fetch(`${base}/api/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request }) });
      return { status: r.status, body: await r.json() };
    }, base, () => calls);
  } finally { child.kill(); }
}

const source = 'Develop a hospital system. Doctors prescribe medicines. Patients book appointments online. It should be simple.';
const c = (category, evidence) => ({ category, detail: evidence, evidence });
const m = (category, question, priority) => ({ category, question, priority, whyItMatters: 'why' });
const reply = {
  projectTitle: 'Hospital', projectSummary: 'A hospital system.',
  projectContext: { domain: 'Healthcare', purpose: 'To be confirmed', intendedUsers: ['Doctors', 'Patients'] },
  confirmed: [c('Doctor schedule', 'Doctors prescribe medicines'), c('Real-time booking', 'Patients book appointments online'), c('Invented', 'Patients pay by card')],
  unclear: [
    { category: 'Usability', term: 'simple', issue: 'Not measurable', evidence: 'simple', question: 'Which tasks must be quick?', priority: 'Low' },
    { category: 'Fake', term: 'x', issue: 'x', evidence: 'not in source', question: 'Fake?', priority: 'High' }
  ],
  missing: [
    { ...m('Reminders', 'Send reminders?', 'Low'), evidence: 'fabricated' },
    m('Records', 'Who may view medical records?', 'High'),
    m('Records again', 'who may view  medical records', 'High'),
    m('Repeat of unclear', 'Which tasks must be quick', 'Medium')
  ],
  vagueTerms: [{ term: 'simple', evidence: 'simple', explanation: 'x' }, { term: 'fast', evidence: 'fast', explanation: 'x' }],
  recommendations: [], brief: {}, checklist: [], clientQuestions: []
};

test('response keeps the fields the frontend reads', () => withServer(reply, async analyze => {
  const { status, body } = await analyze(source);
  assert.equal(status, 200);
  for (const k of ['projectTitle', 'projectSummary', 'confirmed', 'unclear', 'missing', 'vagueTerms', 'recommendations', 'brief', 'checklist', 'clientQuestions', 'originalRequest', 'model']) assert.ok(k in body, k);
  for (const k of ['overview', 'objectives', 'scope', 'constraints', 'responsibilities', 'timeline', 'openItems']) assert.ok(k in body.brief, k);
}));

test('unsupported evidence is removed and missing items carry none', () => withServer(reply, async analyze => {
  const { body } = await analyze(source);
  assert.equal(body.confirmed.length, 2);
  assert.equal(body.unclear.length, 1);
  assert.equal(body.vagueTerms.length, 1);
  assert.ok(body.missing.every(x => !('evidence' in x)));
}));

test('questions are de-duplicated and ordered by priority', () => withServer(reply, async analyze => {
  const { body } = await analyze(source);
  assert.deepEqual(body.clientQuestions.map(q => q.priority), ['High', 'Medium', 'Medium', 'Low', 'Low']);
  assert.equal(body.missing.length, 4);
}));

test('feature names are not mistaken for timeline', () => withServer(reply, async analyze => {
  const { body } = await analyze(source);
  assert.equal(body.brief.timeline, 'To be confirmed');
}));

test('at most 10 client questions', () => withServer({ ...reply, unclear: [], missing: Array.from({ length: 14 }, (_, i) => m(`C${i}`, `Question ${i}?`, 'High')) }, async analyze => {
  const { body } = await analyze(source);
  assert.equal(body.clientQuestions.length, 10);
  assert.equal(body.missing.length, 16);
}));

test('health and input validation still work', () => withServer(reply, async (analyze, base) => {
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);
  assert.equal((await analyze('  ')).status, 400);
  assert.equal((await analyze('a'.repeat(12001))).status, 413);
}));

const ok = { json: reply };
const context = body => body.projectContext;
const ask = (replies, check) => () => withServer(replies, async (analyze, base, calls) => {
  const res = await analyze(source);
  await new Promise(r => setTimeout(r, 50));
  check(res, calls());
});
const { projectContext, ...noContext } = reply;

test('missing projectContext: asked once more, then recovered', ask([{ json: noContext }, ok], ({ body }, calls) => {
  assert.equal(calls, 2);
  assert.equal(context(body).domain, 'Healthcare');
}));

test('projectContext still missing: placeholders, not invented values', ask([{ json: noContext }], ({ status, body }, calls) => {
  assert.equal(status, 200);
  assert.equal(calls, 2);
  assert.deepEqual(context(body), { domain: 'To be confirmed', purpose: 'To be confirmed', intendedUsers: [] });
  assert.equal(body.confirmed.length, 2);
}));

for (const [name, bad] of [['invalid JSON', { text: '{"confirmed": [' }], ['empty text', { text: '' }], ['JSON null', { text: 'null' }], ['array', { text: '[]' }], ['no core lists', { json: { projectTitle: 'x' } }]]) {
  test(`malformed reply (${name}) returns 502 after 2 calls`, ask([bad], ({ status, body }, calls) => {
    assert.equal(status, 502);
    assert.ok(body.error);
    assert.equal(calls, 2);
  }));
}

test('wrong item types are tolerated', ask([{ json: { ...reply, confirmed: [null, 'x', 5], vagueTerms: 'no', recommendations: [null], brief: 'no', projectContext: { domain: 3, purpose: null, intendedUsers: [null, 'Staff'] } } }], ({ status, body }) => {
  assert.equal(status, 200);
  assert.deepEqual(body.confirmed, []);
  assert.deepEqual(context(body).intendedUsers, ['Staff']);
}));

// Normalisation of the label Gemini returns. Real classification is checked by scripts/live-check.mjs.
for (const [given, expected] of [['health care', 'Healthcare'], ['Ecommerce (inferred)', 'E-commerce (inferred)'], ['Agriculture', 'Agriculture']]) {
  test(`domain label "${given}"`, ask({ ...reply, projectContext: { ...projectContext, domain: given } }, ({ body }) => {
    assert.equal(context(body).domain, expected);
  }));
}

test('combined budget/timeline question is split and survives the cap', ask({ ...reply, unclear: [], missing: [...Array.from({ length: 12 }, (_, i) => m(`C${i}`, `Question ${i}?`, 'High')), m('Planning', 'What are your budget and timeline?', 'High')] }, ({ body }) => {
  const q = body.clientQuestions.map(x => x.question);
  assert.equal(q.length, 10);
  assert.equal(q.filter(x => /budget/i.test(x)).length, 1);
  assert.equal(q.filter(x => /first version/i.test(x)).length, 1);
  assert.ok(!q.some(x => /budget and timeline/i.test(x)));
}));

test('stated budget and timeline are not asked again', () => withServer({ ...reply, missing: [] }, async analyze => {
  const { body } = await analyze(`${source} Budget is INR 2 lakh, needed in 3 months.`);
  assert.deepEqual(body.missing, []);
}));

for (const status of [429, 502, 503]) {
  test(`temporary ${status} is retried`, ask([{ status }, ok], (res, calls) => {
    assert.equal(res.status, 200);
    assert.equal(calls, 2);
  }));
}

test('persistent 503 stops after 3 calls', ask([{ status: 503 }], (res, calls) => {
  assert.equal(res.status, 502);
  assert.equal(res.body.providerStatus, 503);
  assert.equal(calls, 3);
}));

for (const [name, failure] of [['daily quota', { status: 429, details: [{ violations: [{ quotaId: 'RequestsPerDayPerProject' }] }] }], ['long Retry-After', { status: 429, headers: { 'retry-after': '120' } }], ['bad key', { status: 403 }]]) {
  test(`no retry on ${name}`, ask([failure], (res, calls) => {
    assert.equal(calls, 1);
    assert.equal(res.status, failure.status === 429 ? 429 : 502);
  }));
}

test('backoff without Retry-After waits before retrying', async () => {
  const start = Date.now();
  await ask([{ status: 503, headers: {} }, ok], res => assert.equal(res.status, 200))();
  assert.ok(Date.now() - start >= 1000);
});