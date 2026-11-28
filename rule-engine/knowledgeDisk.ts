import fs from 'node:fs';
import path from 'node:path';
import { selectKnowledgeForArea, type ParsedKnowledgeSet } from './knowledgeLoader';

/** Recursively reads all markdown rule files from disk under knowledge/. */
export function readKnowledgeFilesFromDisk(
  knowledgeDir: string = path.resolve('knowledge')
): Array<{ path: string; content: string }> {
  if (!fs.existsSync(knowledgeDir)) return [];
  const results: Array<{ path: string; content: string }> = [];

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
        results.push({
          path: fullPath.replace(/\\/g, '/'),
          content: fs.readFileSync(fullPath, 'utf8')
        });
      }
    }
  }

  walk(knowledgeDir);
  return results;
}

/** Loads and selects rules from disk knowledge/ for the given city/locality string. */
export function loadKnowledgeSetFromDisk(
  areaQuery?: string | null,
  knowledgeDir: string = path.resolve('knowledge')
): ParsedKnowledgeSet {
  const files = readKnowledgeFilesFromDisk(knowledgeDir);
  return selectKnowledgeForArea(files, areaQuery);
}
