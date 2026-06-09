import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { config } from '../config.js';
import { parseDocument, detectMetadata } from '../parsers/index.js';
import { chunkText } from './chunker.js';
import { embed, embedBatch, activeEmbedder } from './embeddings.js';
import { getVectorStore } from './vectorStore.js';
import { hybridSearch } from './hybridSearch.js';
import { generateAnswer, activeLlm } from './llm.js';
import { verifyCitations } from './citationVerifier.js';

/** Ingest one file: parse -> chunk -> embed -> upsert into the vector store. */
export async function ingestFile(filePath) {
  const source = filePath.split(/[\\/]/).pop();
  const { text } = await parseDocument(filePath);
  const meta = detectMetadata(filePath);
  const chunks = chunkText(text, source, meta);

  const vectors = await embedBatch(chunks.map((c) => c.content));
  const records = chunks.map((c, i) => ({ ...c, vector: vectors[i] }));

  const store = await getVectorStore();
  await store.upsertMany(records);
  return { source, chunks: records.length, ...meta };
}

/** Ingest every supported file in the documents directory. */
export async function ingestDirectory(dir = config.paths.documentsDir) {
  const files = (await readdir(dir)).filter((f) => /\.(txt|md)$/i.test(f));
  const results = [];
  for (const f of files) results.push(await ingestFile(join(dir, f)));
  return results;
}

/** Full query pipeline: retrieve -> build context -> generate -> verify citations. */
export async function query(question, options = {}) {
  const started = Date.now();
  const retrieved = await hybridSearch(question, options);

  // Trim context to the configured character budget.
  let budget = config.rag.maxContextChars;
  const context = [];
  for (const c of retrieved) {
    if (budget - c.content.length < 0) break;
    context.push(c);
    budget -= c.content.length;
  }

  const answer = await generateAnswer(question, context);
  const verification = verifyCitations(answer, context);

  return {
    question,
    answer,
    sources: context.map((c) => ({ source: c.source, metadata: c.metadata, score: c.rrfScore })),
    verification,
    backends: { embedder: activeEmbedder(), llm: activeLlm() },
    timingMs: Date.now() - started,
  };
}
