import { config } from '../config.js';
import { embed } from './embeddings.js';
import { getVectorStore } from './vectorStore.js';
import { bm25Search } from './bm25.js';

/**
 * Hybrid retrieval: run semantic (vector) and lexical (BM25) search, then fuse the two
 * rankings with Reciprocal Rank Fusion (RRF). RRF rewards documents ranked highly by
 * either method without letting raw, incomparable scores dominate.
 *
 *   RRF(d) = sum over rankers r of  1 / (k + rank_r(d))
 */
export async function hybridSearch(query, { topK = config.rag.topK, filter = {} } = {}) {
  const store = await getVectorStore();
  const queryVector = await embed(query);

  const vectorHits = await store.search(queryVector, topK * 2, filter);

  // BM25 runs over the union of vector candidates so both rankers see the same pool.
  const lexicalHits = bm25Search(query, vectorHits, topK * 2);

  const k = config.rag.rrfK;
  const fused = new Map();
  const add = (hit, rank) => {
    const prev = fused.get(hit.chunkId) ?? { chunk: hit, score: 0 };
    prev.score += 1 / (k + rank);
    fused.set(hit.chunkId, prev);
  };
  vectorHits.forEach((h, i) => add(h, i + 1));
  lexicalHits.forEach((h, i) => add(h, i + 1));

  return [...fused.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(({ chunk, score }) => ({ ...chunk, rrfScore: score }));
}
