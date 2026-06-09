import { Router } from 'express';
import { activeEmbedder } from '../services/embeddings.js';
import { activeLlm } from '../services/llm.js';
import { config } from '../config.js';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    backends: {
      embedder: activeEmbedder(),
      llm: activeLlm(),
      vectorStore: config.mongo.url ? 'mongodb' : 'in-memory',
    },
  });
});
