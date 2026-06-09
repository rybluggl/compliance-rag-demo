import { ingestDirectory, query } from '../services/rag.js';
import { activeEmbedder } from '../services/embeddings.js';
import { activeLlm } from '../services/llm.js';

const QUESTIONS = [
  'What information must a VASP share under the Travel Rule?',
  'Which crypto-asset categories does MiCA define?',
  'What does enhanced due diligence (EDD) apply to?',
];

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('  Compliance RAG — demo run');
console.log(`  embedder: ${activeEmbedder()} · llm: ${activeLlm()}`);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

console.log('[1/2] Ingesting documents...');
const ingested = await ingestDirectory();
console.log(`      ${ingested.reduce((s, r) => s + r.chunks, 0)} chunks from ${ingested.length} documents.\n`);

console.log('[2/2] Answering questions:\n');
for (const q of QUESTIONS) {
  const res = await query(q);
  console.log(`❓ ${q}`);
  console.log(`💬 ${res.answer.replace(/\n+/g, '\n   ')}`);
  console.log(`📚 sources: ${res.sources.map((s) => s.source).join(', ')}`);
  console.log(
    `✅ citations ${res.verification.verified ? 'verified' : 'WARNINGS: ' + res.verification.warnings.join('; ')}` +
      `  (${res.timingMs}ms)\n`,
  );
}
console.log('Done. Run `npm start` for the web UI + REST API.');
