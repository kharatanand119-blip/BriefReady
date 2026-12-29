// Preloaded into the server under test: replaces only the Gemini call.
// MOCK_GEMINI is a list of replies used in order; the last one repeats.
const realFetch = globalThis.fetch;
const replies = JSON.parse(process.env.MOCK_GEMINI);
let calls = 0;
globalThis.fetch = async (url, options) => {
  if (!String(url).includes('generativelanguage.googleapis.com')) return realFetch(url, options);
  const r = replies[Math.min(calls, replies.length - 1)];
  console.log(`MOCK_CALL ${++calls}`);
  if (r.status) return new Response(JSON.stringify({ error: { message: 'busy', details: r.details || [] } }), { status: r.status, headers: r.headers || { 'retry-after': '0' } });
  return new Response(JSON.stringify({ candidates: [{ finishReason: r.finishReason || 'STOP', content: { parts: [{ text: r.text ?? JSON.stringify(r.json) }] } }] }));
};