import { config } from '../config.js';

/**
 * Answer generation. Same interface for both backends:
 *   - Ollama /api/chat with Llama 3 (when config.ollama.enabled)
 *   - deterministic extractive mock otherwise (offline default)
 *
 * The mock stitches the most relevant retrieved chunks into a grounded answer and emits
 * `[Source: file]` citations plus a short verbatim quote — so the citation verifier has
 * real material to check and the offline demo behaves like the real thing end to end.
 */

const SYSTEM_PROMPT = `You are a compliance knowledge assistant. Answer ONLY using the provided context.
Always cite sources as [Source: <document>]. Be precise and factual; do not speculate.
If the context is insufficient, say so explicitly.`;

function buildPrompt(question, contextChunks) {
  const context = contextChunks
    .map((c, i) => `[Context ${i + 1} | Source: ${c.source}]\n${c.content}`)
    .join('\n\n');
  return `${SYSTEM_PROMPT}\n\nCONTEXT:\n${context}\n\nQUESTION: ${question}\n\nANSWER:`;
}

const BOILERPLATE = /plain-language|paraphrased|educational|not legal advice|overview \(generic\)|summary \(generic\)|fictional sample/i;

/** Strip markdown noise (headers, blockquotes, bullets, emphasis, quote chars). */
function cleanText(text) {
  return text
    .replace(/[“”«»"]/g, '')
    .replace(/[#>]/g, ' ')
    .replace(/\*\*?/g, '')
    .replace(/\s[-•]\s/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Return the first informative sentence (skips titles, disclaimers, short fragments). */
function leadSentence(text) {
  const clean = cleanText(text);
  const sentences = clean.match(/[^.!?]+[.!?]+/g) ?? [clean];
  const informative =
    sentences.find((s) => s.trim().length > 40 && !BOILERPLATE.test(s)) ??
    sentences.find((s) => s.trim().length > 40) ??
    sentences[0] ??
    clean;
  return informative.trim();
}

function mockAnswer(question, contextChunks) {
  if (!contextChunks.length) {
    return 'The retrieved context does not contain enough information to answer this question.';
  }
  // De-duplicate by source so the synthesis spans distinct documents where possible.
  const seen = new Set();
  const picks = [];
  for (const c of contextChunks) {
    const sentence = leadSentence(c.content);
    if (sentence.length < 25 || seen.has(sentence)) continue;
    seen.add(sentence);
    picks.push({ sentence, source: c.source });
    if (picks.length >= 3) break;
  }
  if (!picks.length) picks.push({ sentence: leadSentence(contextChunks[0].content), source: contextChunks[0].source });

  const synthesis = picks.map((p) => `${p.sentence} [Source: ${p.source}]`).join(' ');
  const lead = picks[0];
  return (
    `Based on the retrieved compliance documents:\n\n${synthesis}\n\n` +
    `In particular, the source states: ${JSON.stringify(lead.sentence)} [Source: ${lead.source}].`
  );
}

async function ollamaAnswer(question, contextChunks) {
  const res = await fetch(`${config.ollama.baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model: config.ollama.llmModel,
      stream: false,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: buildPrompt(question, contextChunks) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Ollama chat HTTP ${res.status}`);
  const data = await res.json();
  return data.message?.content ?? '';
}

export async function generateAnswer(question, contextChunks) {
  if (config.ollama.enabled) {
    try {
      return await ollamaAnswer(question, contextChunks);
    } catch (err) {
      console.warn(`[llm] Ollama failed (${err.message}); using mock answer`);
    }
  }
  return mockAnswer(question, contextChunks);
}

export function activeLlm() {
  return config.ollama.enabled ? `ollama:${config.ollama.llmModel}` : 'mock-extractive';
}
