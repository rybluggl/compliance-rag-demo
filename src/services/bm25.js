/**
 * Small self-contained BM25 keyword index (no external dependency). Built fresh per
 * query over the candidate chunk set. Classic Okapi BM25 with k1=1.5, b=0.75.
 */
const K1 = 1.5;
const B = 0.75;

function tokenize(text) {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

export function bm25Search(query, chunks, topN) {
  const docs = chunks.map((c) => ({ chunk: c, tokens: tokenize(c.content) }));
  const N = docs.length || 1;
  const avgdl = docs.reduce((s, d) => s + d.tokens.length, 0) / N;

  // Document frequency per term.
  const df = new Map();
  for (const d of docs) {
    for (const t of new Set(d.tokens)) df.set(t, (df.get(t) ?? 0) + 1);
  }
  const idf = (term) => {
    const n = df.get(term) ?? 0;
    return Math.log(1 + (N - n + 0.5) / (n + 0.5));
  };

  const qTerms = [...new Set(tokenize(query))];
  return docs
    .map(({ chunk, tokens }) => {
      const dl = tokens.length || 1;
      const tf = new Map();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      let score = 0;
      for (const term of qTerms) {
        const f = tf.get(term) ?? 0;
        if (!f) continue;
        score += idf(term) * ((f * (K1 + 1)) / (f + K1 * (1 - B + B * (dl / avgdl))));
      }
      return { ...chunk, score };
    })
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);
}
