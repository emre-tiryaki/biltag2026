// Pinned to a model with a Gemini API free tier; deliberately not configurable so a paid model is never used.
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// Sends one prompt to Gemini and returns the reply text. fetchImpl is injectable for tests.
export async function generateText(prompt, { apiKey = process.env.GEMINI_API_KEY, fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error('Missing required environment variable: GEMINI_API_KEY');
  const res = await fetchImpl(URL, {
    method: 'POST',
    // key in a header, not the URL, so it never lands in request logs
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    signal: AbortSignal.timeout(30_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Gemini request failed (${res.status}): ${data.error?.message ?? 'unknown error'}`);
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
  if (!text) throw new Error('Gemini returned no text');
  return text;
}
