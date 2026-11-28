import { selectKnowledgeForArea, type ParsedKnowledgeSet } from './knowledgeLoader';

const RAW_KNOWLEDGE_MODULES = import.meta.glob('../knowledge/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>;

/** Loads and selects bundled markdown rules from knowledge/ inside the browser app. */
export function loadKnowledgeSetInBrowser(areaQuery?: string | null): ParsedKnowledgeSet {
  const files = Object.entries(RAW_KNOWLEDGE_MODULES).map(([filePath, content]) => ({
    path: filePath,
    content
  }));
  return selectKnowledgeForArea(files, areaQuery);
}
