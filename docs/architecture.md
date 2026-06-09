# Architecture — Local-first compliance RAG pipeline

> Simplified public demo. Synthetic documents. Not legal or compliance advice.

## Overview

A Retrieval-Augmented Generation system for compliance knowledge. Regulatory documents
are chunked and embedded into a vector store; questions are answered by retrieving the most
relevant passages and grounding a local LLM on them. Two design choices target the thing
that actually matters in compliance — **trustworthiness**: **hybrid retrieval** (so neither
semantic nor keyword matching alone decides relevance) and **citation verification** (so the
model can't quietly hallucinate a source or a quote).

```mermaid
flowchart TD
    A[Compliance documents<br/>OFAC-style · FATF · MiCA · AML/KYC] --> B[Parse + metadata detection]
    B --> C[Chunker · 800 chars · 200 overlap]
    C --> D[Embeddings · Ollama nomic-embed-text or offline mock]
    D --> E[(Vector store · MongoDB $vectorSearch or in-memory cosine)]
    Q[User question] --> R{Hybrid retrieval}
    E --> R
    subgraph R[Hybrid retrieval]
        R1[Vector search · semantic]
        R2[BM25 search · lexical]
        R3[Reciprocal Rank Fusion · k=60]
    end
    R --> F[Context builder <= 4000 chars]
    F --> G[LLM answer · local Llama 3 or offline mock]
    G --> H[Citation verifier · check sources + quotes]
    H --> I[Answer + sources + verification badge]
```

## Why this shape

**Local-first.** Embeddings and generation run on a local Llama 3 via Ollama, and the vector
store can be a local MongoDB. Sensitive compliance material never has to leave the
environment — a hard requirement in this domain. (The demo additionally ships offline mocks
so it runs with zero infrastructure.)

**Hybrid retrieval beats either method alone.** Vector search captures *meaning*
("stablecoin reserve" ≈ "asset backing"); BM25 captures *exact terms* (a specific statute
name, an entity, a wallet address). Reciprocal Rank Fusion merges the two rankings so a
passage ranked highly by *either* method surfaces — which matters when a query mixes concepts
and exact identifiers, as compliance queries usually do.

**Citation verification is the trust layer.** After generation, the answer's `[Source: …]`
citations and quoted spans are checked against the chunks that were actually retrieved.
Ungrounded citations or quotes become visible warnings instead of silent fabrications. In a
compliance setting, "the model sounded confident" is not good enough — every claim must be
traceable to a source.

**Metadata-aware.** Chunks carry `jurisdiction` and `docType` (auto-detected at ingest), so
retrieval can be filtered to, say, EU regulation only.

## Interchangeable backends (one interface each)

| Stage | Production backend | Offline demo fallback |
|---|---|---|
| Embeddings | Ollama `nomic-embed-text` | deterministic hashed bag-of-words |
| Vector store | MongoDB Atlas `$vectorSearch` | in-memory cosine + JSON cache |
| Generation | local Llama 3 (Ollama) | extractive answer with citations |

Switching a backend changes one flag; the rest of the pipeline is unaffected.

## Extension points (production version)

- PDF/XML parsers (add `pdf-parse` / `fast-xml-parser`).
- Document versioning via content hash to skip re-embedding unchanged files.
- Real-time streaming tokens from Ollama straight to the SSE channel.
- Reranking the fused candidates with a cross-encoder before generation.
