import { ingestDirectory } from '../services/rag.js';
import { activeEmbedder } from '../services/embeddings.js';

const results = await ingestDirectory();
console.log(`\n[ingest] embedder: ${activeEmbedder()}`);
for (const r of results) {
  console.log(`  ✓ ${r.source} → ${r.chunks} chunks (${r.jurisdiction} / ${r.docType})`);
}
console.log(`\n[ingest] done — ${results.reduce((s, r) => s + r.chunks, 0)} chunks total.`);
