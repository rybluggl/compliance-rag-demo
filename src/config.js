import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

/** Central config. Safe local defaults; everything overridable via env. No secrets. */
export const config = {
  server: {
    port: Number(process.env.PORT ?? 3000),
  },
  mongo: {
    // Empty url => in-memory vector store fallback (no infra required).
    url: process.env.MONGO_URL ?? '',
    dbName: process.env.MONGO_DB ?? 'compliance_rag',
    collection: process.env.MONGO_COLLECTION ?? 'documents',
  },
  ollama: {
    enabled: process.env.USE_OLLAMA === '1' || process.env.USE_OLLAMA === 'true',
    baseUrl: (process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434').replace(/\/$/, ''),
    llmModel: process.env.OLLAMA_LLM_MODEL ?? 'llama3',
    embedModel: process.env.OLLAMA_EMBED_MODEL ?? 'nomic-embed-text',
  },
  paths: {
    documentsDir: join(root, 'documents'),
    vectorCache: join(root, '.vector-cache.json'),
  },
  // Mock embedder dimensionality (used when Ollama is disabled).
  embedDim: 256,
  chunking: { chunkSize: 800, chunkOverlap: 200 },
  rag: { topK: 5, maxContextChars: 4000, rrfK: 60 },
};
