import { readFile, writeFile } from 'node:fs/promises';
import { config } from '../config.js';

/**
 * Vector store with two interchangeable backends behind one interface:
 *   - MongoDB ($vectorSearch on Atlas, or brute-force find) when config.mongo.url is set
 *   - in-memory cosine similarity otherwise (no infra required)
 *
 * The in-memory store persists to .vector-cache.json so restarts are instant.
 */

function cosine(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

class InMemoryStore {
  constructor() {
    this.docs = [];
  }

  async init() {
    try {
      const raw = await readFile(config.paths.vectorCache, 'utf8');
      this.docs = JSON.parse(raw);
      console.log(`[vector-store] in-memory · loaded ${this.docs.length} chunks from cache`);
    } catch {
      console.log('[vector-store] in-memory · empty (set MONGO_URL to use MongoDB Vector Search)');
    }
  }

  async upsertMany(records) {
    const byId = new Map(this.docs.map((d) => [d.chunkId, d]));
    for (const r of records) byId.set(r.chunkId, r);
    this.docs = [...byId.values()];
    await writeFile(config.paths.vectorCache, JSON.stringify(this.docs), 'utf8');
  }

  async search(queryVector, topK, filter = {}) {
    return this.docs
      .filter((d) => matchesFilter(d, filter))
      .map((d) => ({ ...d, score: cosine(queryVector, d.vector) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  async stats() {
    return { backend: 'in-memory', chunks: this.docs.length };
  }
}

class MongoStore {
  constructor() {
    this.client = null;
    this.coll = null;
  }

  async init() {
    const { MongoClient } = await import('mongodb');
    this.client = new MongoClient(config.mongo.url, { serverSelectionTimeoutMS: 2000 });
    await this.client.connect();
    this.coll = this.client.db(config.mongo.dbName).collection(config.mongo.collection);
    await this.coll.createIndex({ chunkId: 1 }, { unique: true });
    const count = await this.coll.estimatedDocumentCount();
    console.log(`[vector-store] MongoDB · ${config.mongo.dbName}.${config.mongo.collection} (${count} chunks)`);
  }

  async upsertMany(records) {
    if (!records.length) return;
    await this.coll.bulkWrite(
      records.map((r) => ({ updateOne: { filter: { chunkId: r.chunkId }, update: { $set: r }, upsert: true } })),
    );
  }

  async search(queryVector, topK, filter = {}) {
    // Try Atlas $vectorSearch; fall back to in-DB brute force if the index is absent.
    try {
      const pipeline = [
        {
          $vectorSearch: {
            index: 'vector_index',
            path: 'vector',
            queryVector,
            numCandidates: topK * 20,
            limit: topK,
          },
        },
        { $addFields: { score: { $meta: 'vectorSearchScore' } } },
      ];
      const out = await this.coll.aggregate(pipeline).toArray();
      if (out.length) return out.filter((d) => matchesFilter(d, filter));
    } catch {
      /* index not present — fall through to brute force */
    }
    const all = await this.coll.find({}).toArray();
    return all
      .filter((d) => matchesFilter(d, filter))
      .map((d) => ({ ...d, score: cosine(queryVector, d.vector) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  async stats() {
    return { backend: 'mongodb', chunks: await this.coll.estimatedDocumentCount() };
  }
}

function matchesFilter(doc, filter) {
  if (filter.jurisdiction && doc.metadata?.jurisdiction !== filter.jurisdiction) return false;
  if (filter.docType && doc.metadata?.docType !== filter.docType) return false;
  if (filter.source && !String(doc.source).includes(filter.source)) return false;
  return true;
}

let store = null;

/** Lazily create + initialise the appropriate backend. */
export async function getVectorStore() {
  if (store) return store;
  if (config.mongo.url) {
    const mongo = new MongoStore();
    try {
      await mongo.init();
      store = mongo;
      return store;
    } catch (err) {
      console.warn(`[vector-store] MongoDB unavailable (${err.message}); using in-memory fallback`);
    }
  }
  store = new InMemoryStore();
  await store.init();
  return store;
}
