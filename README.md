# Compliance RAG — Public Demo

**A local-first Retrieval-Augmented Generation pipeline for compliance knowledge:**

> OFAC-style documents → chunk → embed → MongoDB Vector Search → hybrid retrieval → local Llama 3 answer → citation verification

This is a **simplified, public demonstration** of a real compliance RAG system. It ships with
**synthetic** documents and runs **fully offline** out of the box (in-memory vector store +
mock embedder + extractive answer). No secrets, credentials, or proprietary data are included.

---

## The pipeline

```mermaid
flowchart TD
    A[Documents] --> B[Parse + metadata] --> C[Chunk 800/200] --> D[Embed]
    D --> E[(Vector store)]
    Q[Question] --> R{Hybrid retrieval<br/>vector + BM25 + RRF}
    E --> R --> F[Context <= 4000 chars] --> G[Llama 3 answer] --> H[Citation verifier] --> I[Answer + sources + badge]
```

See [`docs/architecture.md`](docs/architecture.md) for the full write-up and
[`docs/architecture.mmd`](docs/architecture.mmd) for the diagram source.

## Quick start (offline, zero infra)

```bash
npm install
npm run demo        # ingests the sample docs + answers 3 example questions
```

Then launch the web UI + REST API:

```bash
npm run ingest      # build the vector store from documents/
npm start           # http://localhost:3000
```

Everything works with **no MongoDB and no Ollama** installed — the pipeline falls back to an
in-memory vector store, a deterministic mock embedder, and an extractive answer generator. The
console prints which backend is active at each stage.

## Enabling real backends (optional)

Copy `.env.example` to `.env`.

**Local Llama 3 + embeddings via Ollama:**
```bash
ollama serve
ollama pull llama3
ollama pull nomic-embed-text
USE_OLLAMA=1 npm run demo
```

**MongoDB vector store** (local brute-force, or Atlas `$vectorSearch`):
```bash
MONGO_URL=mongodb://localhost:27017 npm run ingest
```
For Atlas semantic search, create a vector index named `vector_index` on the `vector` field
(768 dims for `nomic-embed-text`, cosine). Without the index the code falls back to in-DB
brute-force cosine, so it still works.

## REST API

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/query` | POST | `{question, filter?}` → answer + sources + verification |
| `/api/query/stream` | POST | Same, streamed over Server-Sent Events |
| `/api/documents/ingest` | POST | (Re)ingest the `documents/` directory |
| `/api/documents/registry` | GET | Vector store stats |
| `/api/health` | GET | Active backends |

## Key ideas

- **Hybrid retrieval** — vector (semantic) + BM25 (lexical) fused with Reciprocal Rank Fusion.
- **Citation verification** — every `[Source: …]` and quote in the answer is checked against
  the retrieved chunks; ungrounded claims become warnings.
- **Local-first & private** — designed to run entirely on local Llama 3 + local MongoDB.
- **Pluggable backends** — one interface per stage; real and mock implementations are swappable.

## Project layout

```
documents/                 synthetic compliance docs (OFAC-style, FATF, MiCA, AML/KYC)
src/
  config.js                env-driven config, safe local defaults
  parsers/                 txt/md parsing + metadata detection
  services/
    chunker.js             overlapping paragraph-aware chunking
    embeddings.js          Ollama nomic-embed-text | offline mock
    vectorStore.js         MongoDB $vectorSearch | in-memory cosine
    bm25.js                self-contained BM25 keyword search
    hybridSearch.js        vector + BM25 fused via RRF
    llm.js                 Ollama Llama 3 | offline extractive answer
    citationVerifier.js    anti-hallucination citation/quote checks
    rag.js                 ingest + query orchestration
  routes/                  Express REST + SSE endpoints
  scripts/                 ingest + demo CLIs
  index.js                 Express server
public/index.html          dark-theme chat UI
docs/                      architecture write-up + Mermaid diagram
```

## Disclaimer

Educational demo. All documents are **synthetic** and illustrative — the sanctions sample is
fictional and is **not** the real OFAC SDN list. Nothing here is legal or compliance advice.

## License

MIT
