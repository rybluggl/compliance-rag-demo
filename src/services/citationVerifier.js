/**
 * Citation verifier — the anti-hallucination guard. After the model answers, we extract
 * its `[Source: file]` citations and any quoted spans, then verify each against the
 * chunks actually retrieved. Unverifiable citations/quotes become warnings the UI shows.
 */

const CITATION_RE = /\[(?:Source|Context\s*\d+\s*\|\s*Source):\s*([^\]]+)\]/gi;
const QUOTE_RE = /["“«]([^"”»]{10,})["”»]/g;

function tokenize(text) {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

/** Fuzzy containment: fraction of quote tokens present in the chunk text. */
function quoteOverlap(quote, text) {
  const q = tokenize(quote);
  if (!q.length) return 0;
  const set = new Set(tokenize(text));
  return q.filter((t) => set.has(t)).length / q.length;
}

export function verifyCitations(answer, retrievedChunks) {
  const sources = new Set(retrievedChunks.map((c) => c.source));
  const warnings = [];

  const citedSources = new Set();
  for (const m of answer.matchAll(CITATION_RE)) {
    const src = m[1].trim();
    citedSources.add(src);
    if (![...sources].some((s) => s === src || s.includes(src) || src.includes(s))) {
      warnings.push(`Cited source not in retrieved set: "${src}"`);
    }
  }

  const corpus = retrievedChunks.map((c) => c.content).join('\n');
  for (const m of answer.matchAll(QUOTE_RE)) {
    const quote = m[1].trim();
    const exact = corpus.includes(quote);
    const overlap = quoteOverlap(quote, corpus);
    if (!exact && overlap < 0.7) {
      warnings.push(`Quote not grounded in context (overlap ${(overlap * 100).toFixed(0)}%): "${quote.slice(0, 60)}…"`);
    }
  }

  return {
    verified: warnings.length === 0,
    citedSources: [...citedSources],
    warnings,
  };
}
