import { Router } from 'express';
import { query } from '../services/rag.js';

export const queryRouter = Router();

queryRouter.post('/query', async (req, res) => {
  const { question, filter } = req.body ?? {};
  if (!question || typeof question !== 'string') {
    return res.status(400).json({ error: 'Body must include a string "question".' });
  }
  try {
    const result = await query(question, { filter: filter ?? {} });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Pseudo-streaming: emits the answer in word chunks over SSE so the UI can render
// progressively. (Real Ollama streaming would feed tokens here directly.)
queryRouter.post('/query/stream', async (req, res) => {
  const { question, filter } = req.body ?? {};
  if (!question || typeof question !== 'string') {
    return res.status(400).json({ error: 'Body must include a string "question".' });
  }
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  try {
    const result = await query(question, { filter: filter ?? {} });
    send('meta', { sources: result.sources, backends: result.backends });
    for (const word of result.answer.split(/(\s+)/)) send('token', { token: word });
    send('done', { verification: result.verification, timingMs: result.timingMs });
  } catch (err) {
    send('error', { error: err.message });
  }
  res.end();
});
