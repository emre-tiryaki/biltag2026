import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateText, GEMINI_MODEL } from '../src/shared/gemini.js';

const reply = (status, body) => async () => ({ ok: status < 400, status, json: async () => body });

test('sends prompt to the free model with key in header and returns text', async () => {
  let call;
  const fetchImpl = async (url, init) => {
    call = { url, init };
    return reply(200, { candidates: [{ content: { parts: [{ text: 'Mer' }, { text: 'haba' }] } }] })();
  };
  const text = await generateText('selam', { apiKey: 'k', fetchImpl });
  assert.equal(text, 'Merhaba');
  assert.equal(GEMINI_MODEL, 'gemini-3.5-flash-lite');
  assert.match(call.url, /models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.ok(!call.url.includes('k='));
  assert.equal(call.init.headers['x-goog-api-key'], 'k');
  assert.deepEqual(JSON.parse(call.init.body), { contents: [{ parts: [{ text: 'selam' }] }] });
});

test('throws on missing key, API error and empty reply', async () => {
  await assert.rejects(generateText('x', { apiKey: '' }), /GEMINI_API_KEY/);
  await assert.rejects(
    generateText('x', { apiKey: 'k', fetchImpl: reply(429, { error: { message: 'quota' } }) }),
    /429.*quota/,
  );
  await assert.rejects(generateText('x', { apiKey: 'k', fetchImpl: reply(200, { candidates: [] }) }), /no text/);
});

// Real call; runs only when a key is present (e.g. `node --env-file=../.env --test`).
test('live Gemini call', { skip: !process.env.GEMINI_API_KEY }, async () => {
  const text = await generateText('Sadece "tamam" yaz.');
  assert.ok(text.trim().length > 0);
});
