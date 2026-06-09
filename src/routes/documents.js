import { Router } from 'express';
import { ingestDirectory } from '../services/rag.js';
import { getVectorStore } from '../services/vectorStore.js';

export const documentsRouter = Router();

documentsRouter.post('/documents/ingest', async (_req, res) => {
  try {
    const results = await ingestDirectory();
    res.json({ ingested: results.length, details: results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

documentsRouter.get('/documents/registry', async (_req, res) => {
  try {
    const store = await getVectorStore();
    res.json(await store.stats());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
