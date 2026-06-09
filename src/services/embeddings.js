import { config } from '../config.js';

/**
 * Embedding service. Same interface regardless of backend:
 *   - Ollama nomic-embed-text  (when config.ollama.enabled)
 *   - deterministic mock        (offline default)
 *
 * The mock is a hashed bag-of-words embedding: every token is hashed into one of
 * `embedDim` buckets and the resulting vector is L2-normalised. It is not semantic, but
 * it produces meaningful cosine similarity from lexical overlap — enough to demonstrate
 * the full retrieval pipeline offline. Swapping in real embeddings changes nothing else.
 */

const cache = new Map(); // simple LRU-ish cache (capped)
const CACHE_MAX = 500;

function tokenize(text) {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

function hashToken(token) {
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function mockEmbed(text) {
  const dim = config.embedDim;
  const vec = new Array(dim).fill(0);
  for (const tok of tokenize(text)) {
    vec[hashToken(tok) % dim] += 1;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

async function ollamaEmbed(text) {
  const res = await fetch(`${config.ollama.baseUrl}/api/embed`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: config.ollama.embedModel, input: text }),
  });
  if (!res.ok) throw new Error(`Ollama embed HTTP ${res.status}`);
  const data = await res.json();
  const vec = data.embeddings?.[0] ?? data.embedding;
  if (!Array.isArray(vec)) throw new Error('Ollama embed: unexpected response shape');
  return vec;
}

export async function embed(text) {
  if (cache.has(text)) return cache.get(text);
  let vec;
  if (config.ollama.enabled) {
    try {
      vec = await ollamaEmbed(text);
    } catch (err) {
      console.warn(`[embeddings] Ollama failed (${err.message}); using mock embedder`);
      vec = mockEmbed(text);
    }
  } else {
    vec = mockEmbed(text);
  }
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(text, vec);
  return vec;
}

export async function embedBatch(texts) {
  return Promise.all(texts.map((t) => embed(t)));
}

export function activeEmbedder() {
  return config.ollama.enabled ? `ollama:${config.ollama.embedModel}` : 'mock-hashed';
}
