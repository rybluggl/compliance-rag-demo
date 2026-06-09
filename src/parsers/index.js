import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';

/**
 * Minimal parser dispatcher. Supports .txt and .md (dependency-light). PDF/XML are
 * natural extension points (add pdf-parse / fast-xml-parser and a branch here).
 */
export async function parseDocument(filePath) {
  const ext = extname(filePath).toLowerCase();
  if (ext === '.txt' || ext === '.md') {
    const text = await readFile(filePath, 'utf8');
    return { text, format: ext.slice(1) };
  }
  throw new Error(`Unsupported file type: ${ext} (this demo supports .txt and .md)`);
}

/** Auto-detect jurisdiction / document type from the filename, for metadata filters. */
export function detectMetadata(filePath) {
  const name = basename(filePath).toLowerCase();
  let jurisdiction = 'Unknown';
  if (name.includes('mica')) jurisdiction = 'EU';
  else if (name.includes('fatf')) jurisdiction = 'International';
  else if (name.includes('ofac') || name.includes('sdn')) jurisdiction = 'US';

  let docType = 'reference';
  if (name.includes('sdn') || name.includes('ofac')) docType = 'sanctions_list';
  else if (name.includes('rule') || name.includes('mica')) docType = 'regulation';
  else if (name.includes('basic') || name.includes('kyc') || name.includes('aml')) docType = 'guidance';

  return { jurisdiction, docType };
}
