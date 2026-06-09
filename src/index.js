import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { config } from './config.js';
import { getVectorStore } from './services/vectorStore.js';
import { activeEmbedder } from './services/embeddings.js';
import { activeLlm } from './services/llm.js';
import { queryRouter } from './routes/query.js';
import { documentsRouter } from './routes/documents.js';
import { healthRouter } from './routes/health.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(join(__dirname, '..', 'public')));
app.use('/api', healthRouter);
app.use('/api', documentsRouter);
app.use('/api', queryRouter);

await getVectorStore(); // initialise the store (logs which backend is active)

app.listen(config.server.port, () => {
  console.log(`\nCompliance RAG demo running on http://localhost:${config.server.port}`);
  console.log(`  embedder: ${activeEmbedder()} · llm: ${activeLlm()} · vector store: ${config.mongo.url ? 'mongodb' : 'in-memory'}`);
  console.log('  Tip: run `npm run ingest` first if the store is empty.\n');
});
