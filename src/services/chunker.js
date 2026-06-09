import { config } from '../config.js';

/**
 * Paragraph-aware overlapping chunker. Splits on blank lines, packs paragraphs up to
 * chunkSize, and carries `chunkOverlap` characters of tail context into the next chunk
 * so meaning that straddles a boundary is not lost.
 */
export function chunkText(text, source, meta = {}) {
  const { chunkSize, chunkOverlap } = config.chunking;
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const chunks = [];
  let buffer = '';

  const flush = () => {
    const content = buffer.trim();
    if (!content) return;
    chunks.push(content);
    // Carry overlap context, trimmed to start at a word boundary (no partial words).
    const tail = content.length > chunkOverlap ? content.slice(-chunkOverlap).replace(/^\S+\s+/, '') : '';
    buffer = tail ? tail + ' ' : '';
  };

  for (const para of paragraphs) {
    if ((buffer + para).length > chunkSize && buffer.trim()) flush();
    // Hard-split paragraphs longer than a whole chunk.
    if (para.length > chunkSize) {
      for (let i = 0; i < para.length; i += chunkSize - chunkOverlap) {
        chunks.push(para.slice(i, i + chunkSize));
      }
      continue;
    }
    buffer += (buffer ? ' ' : '') + para;
  }
  flush();

  return chunks.map((content, index) => ({
    chunkId: `${source}-chunk-${index}`,
    source,
    content,
    metadata: { ...meta, chunkIndex: index, totalChunks: chunks.length },
  }));
}
