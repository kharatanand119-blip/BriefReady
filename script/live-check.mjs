// Runs the three acceptance prompts against your running server (uses your real Gemini key and quota).
const base = process.env.BASE_URL || 'http://localhost:3000';
const prompts = [
  'Create a website for a market.',
  'Develop an online shopping website for a clothing store allowing product viewing, cart management and order placement.',
  'Develop a hospital management system allowing doctors to manage patient appointments, view medical records and prescribe medicines, while enabling patients to book appointments online.'
];
const expected = [null, /e-?commerce/i, /health/i];
for (const [i, request] of prompts.entries()) {
  const r = await fetch(`${base}/api/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request }) });
  const d = await r.json();
  console.log(`\n=== ${request}`);
  if (!r.ok) { console.log(r.status, d.error); process.exitCode = 1; continue; }
  console.log('Domain:', d.projectContext?.domain, '| Users:', d.projectContext?.intendedUsers?.join(', '));
  if (expected[i] && !expected[i].test(d.projectContext?.domain)) { console.log('  FAIL: unexpected domain'); process.exitCode = 1; }
  console.log('Summary:', d.projectSummary);
  for (const x of d.confirmed) console.log(`  CONFIRMED ${x.category}: ${x.detail}  <- "${x.evidence}"`);
  for (const x of d.unclear) console.log(`  UNCLEAR [${x.priority}] ${x.question}`);
  for (const x of d.missing) console.log(`  MISSING [${x.priority}] ${x.category}: ${x.question}`);
}