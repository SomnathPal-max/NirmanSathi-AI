import type { KnowledgeRuleEntry, RoomType } from '../contract/types';

export interface ParsedKnowledgeSet {
  areaFound: boolean;
  areaLabel: string;
  defaultFloorHeightM: number | null;
  rules: KnowledgeRuleEntry[];
  askMunicipalityMessage: string;
}

export const ASK_MUNICIPALITY = 'Ask your municipality';

interface RawFileEntry {
  path: string;
  content: string;
}

function parseBacktickPairs(line: string): Record<string, string> {
  const out: Record<string, string> = {};
  const matches = [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  // Handle single key: value patterns inside bullets like - `minArea`: `6.0` `sq m`
  const keyMatch = line.match(/^-\s+`([^`]+)`\s*:\s*(.+)$/);
  if (keyMatch) {
    out[keyMatch[1]] = keyMatch[2].trim();
  }
  if (matches.length >= 2 && keyMatch) {
    out._val = matches[1];
  }
  return out;
}

function extractFirstNumber(text: string): number | undefined {
  const m = text.match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : undefined;
}

function extractMaxHeightTier(line: string): number | undefined {
  // Matches e.g. `<= 12.5 m` or `> 12.5 m and <= 15.5 m` -> upper bound 15.5; `> 20.0 m` -> Infinity
  const leMatch = line.match(/<=\s*(\d+(?:\.\d+)?)\s*m/i);
  if (leMatch) return Number(leMatch[1]);
  if (/building height\s*>\s*\d+(?:\.\d+)?\s*m/i.test(line)) return Infinity;
  return undefined;
}

function mapSubjectFromHeading(heading: string): string {
  const h = heading.toLowerCase();
  if (h.includes('kitchen-cum-dining')) return 'kitchen_dining';
  if (h.includes('kitchen')) return 'kitchen';
  if (h.includes('pantry')) return 'pantry';
  if (h.includes('combined bathroom')) return 'bathroom_wc';
  if (h.includes('independent bathroom')) return 'bathroom';
  if (h.includes('independent water closet')) return 'wc';
  if (h.includes('store room')) return 'store';
  if (h.includes('habitable room')) return 'habitable';
  if (h.includes('combined kitchen & toilet')) return 'combined_vent_shaft';
  if (h.includes('individual kitchen or toilet')) return 'individual_vent_shaft';
  return heading.replace(/\([^)]*\)/g, '').trim().toLowerCase().replace(/\s+/g, '_');
}

/** Parses one markdown rule file from knowledge/ without hard-coding rule thresholds. */
export function parseKnowledgeMarkdown(
  markdown: string,
  filePath: string
): {
  area: string;
  folderArea: string;
  defaultDocument: string;
  defaultFloorHeightM: number | null;
  entries: KnowledgeRuleEntry[];
} {
  const normalizedPath = filePath.replace(/\\/g, '/');
  const folderMatch = normalizedPath.match(/knowledge\/([^/]+)\//i);
  const folderArea = folderMatch ? folderMatch[1].toLowerCase() : 'general';

  const lines = markdown.split(/\r?\n/);
  let area = folderArea;
  let defaultDocument = pathBasename(normalizedPath);
  let defaultFloorHeightM: number | null = null;
  let currentSection = '';
  let currentSubHeading = '';
  let currentBlock: Record<string, string> = {};
  const tierBullets: string[] = [];
  const entries: KnowledgeRuleEntry[] = [];
  let seq = 1;

  const flushSubBlock = () => {
    if (!currentSubHeading && tierBullets.length === 0) return;

    const doc = currentBlock.document ? stripBackticks(currentBlock.document) : defaultDocument;
    const clause = currentBlock.clause ? stripBackticks(currentBlock.clause) : currentSubHeading;

    if (currentSection.includes('check 1')) {
      const subject = mapSubjectFromHeading(currentSubHeading);
      const minAreaSqM = currentBlock.minArea ? extractFirstNumber(currentBlock.minArea) : undefined;
      const minWidthM = currentBlock.minWidth ? extractFirstNumber(currentBlock.minWidth) : undefined;
      const minHeightM = currentBlock.minCeilingHeight
        ? extractFirstNumber(currentBlock.minCeilingHeight)
        : undefined;
      if (minAreaSqM !== undefined || minWidthM !== undefined || minHeightM !== undefined) {
        entries.push({
          ruleId: `${folderArea}_c1_${seq++}`,
          area,
          checkType: 'room_size',
          subject,
          minAreaSqM,
          minWidthM,
          minHeightM,
          unit: 'sq m',
          document: doc,
          clause,
          advisoryOnly: false
        });
      }
    } else if (currentSection.includes('check 2')) {
      const ratioStr =
        currentBlock.minOpeningToFloorRatio || currentBlock.minOpenableWindowToFloorRatio;
      const minRatio = ratioStr ? extractFirstNumber(ratioStr) : undefined;
      const advisoryOnly =
        currentSection.includes('advisory') ||
        Boolean(currentBlock.note && currentBlock.note.toLowerCase().includes('advisory'));
      if (minRatio !== undefined) {
        entries.push({
          ruleId: `${folderArea}_c2_${seq++}`,
          area,
          checkType: 'light_and_air',
          subject: advisoryOnly ? 'ens_warm_humid_wfr' : 'habitable_and_kitchen_light_air',
          minRatio,
          unit: 'ratio',
          document: doc,
          clause,
          advisoryOnly
        });
      }
    } else if (currentSection.includes('check 3')) {
      if (tierBullets.length > 0) {
        const subject = mapSubjectFromHeading(currentSubHeading);
        for (const bullet of tierBullets) {
          const maxBuildingHeightM = extractMaxHeightTier(bullet);
          const areaMatch = bullet.match(/`minArea`\s*`(\d+(?:\.\d+)?)`/i);
          const widthMatch = bullet.match(/`minWidth`\s*`(\d+(?:\.\d+)?)`/i);
          entries.push({
            ruleId: `${folderArea}_c3_${seq++}`,
            area,
            checkType: 'ventilation',
            subject,
            maxBuildingHeightM,
            minAreaSqM: areaMatch ? Number(areaMatch[1]) : undefined,
            minWidthM: widthMatch ? Number(widthMatch[1]) : undefined,
            unit: 'sq m',
            document: doc,
            clause,
            advisoryOnly: false
          });
        }
      } else if (currentBlock.minOpeningArea || currentBlock.minOpeningSide) {
        entries.push({
          ruleId: `${folderArea}_c3_${seq++}`,
          area,
          checkType: 'ventilation',
          subject: 'bathroom_wc_opening',
          minAreaSqM: currentBlock.minOpeningArea
            ? extractFirstNumber(currentBlock.minOpeningArea)
            : undefined,
          minWidthM: currentBlock.minOpeningSide
            ? extractFirstNumber(currentBlock.minOpeningSide)
            : undefined,
          unit: 'sq m',
          document: doc,
          clause,
          advisoryOnly: false
        });
      }
    } else if (currentSection.includes('check 4')) {
      if (tierBullets.length > 0) {
        for (const bullet of tierBullets) {
          const maxBuildingHeightM = extractMaxHeightTier(bullet);
          const widthMatch = bullet.match(/`minWidth`\s*`(\d+(?:\.\d+)?)`/i);
          if (widthMatch) {
            entries.push({
              ruleId: `${folderArea}_c4_${seq++}`,
              area,
              checkType: 'stairs',
              subject: 'stair_width_tier',
              maxBuildingHeightM,
              minWidthM: Number(widthMatch[1]),
              unit: 'm',
              document: doc,
              clause,
              advisoryOnly: false
            });
          }
        }
      }
      if (
        currentBlock.minWidthGeneralResidential ||
        currentBlock.maxRiser ||
        currentBlock.minTread ||
        currentBlock.minHeadroom
      ) {
        entries.push({
          ruleId: `${folderArea}_c4_${seq++}`,
          area,
          checkType: 'stairs',
          subject: 'stair_dimensions_nbc',
          minWidthM: currentBlock.minWidthGeneralResidential
            ? extractFirstNumber(currentBlock.minWidthGeneralResidential)
            : undefined,
          maxRiserM: currentBlock.maxRiser ? extractFirstNumber(currentBlock.maxRiser) : undefined,
          minTreadM: currentBlock.minTread ? extractFirstNumber(currentBlock.minTread) : undefined,
          minHeightM: currentBlock.minHeadroom
            ? extractFirstNumber(currentBlock.minHeadroom)
            : undefined,
          unit: 'm',
          document: doc,
          clause,
          advisoryOnly: false
        });
      }
    } else if (currentSection.includes('check 5')) {
      for (const bullet of tierBullets) {
        const maxBuildingHeightM = extractMaxHeightTier(bullet);
        const frontM = bullet.match(/Front\s*`(\d+(?:\.\d+)?)`/i);
        const side1M = bullet.match(/Side-1\s*`(\d+(?:\.\d+)?)`/i);
        const side2M = bullet.match(/Side-2\s*`(\d+(?:\.\d+)?)`/i);
        const rearM = bullet.match(/Rear\s*`(\d+(?:\.\d+)?)`/i);
        if (frontM || side1M || side2M || rearM) {
          entries.push({
            ruleId: `${folderArea}_c5_${seq++}`,
            area,
            checkType: 'setbacks',
            subject: 'residential_setbacks',
            maxBuildingHeightM,
            frontSetbackM: frontM ? Number(frontM[1]) : undefined,
            side1SetbackM: side1M ? Number(side1M[1]) : undefined,
            side2SetbackM: side2M ? Number(side2M[1]) : undefined,
            rearSetbackM: rearM ? Number(rearM[1]) : undefined,
            unit: 'm',
            document: doc,
            clause,
            advisoryOnly: false
          });
        }
      }
    }

    currentBlock = {};
    tierBullets.length = 0;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line === '---') continue;

    if (line.startsWith('- **Area:**')) {
      area = line.replace('- **Area:**', '').trim();
      continue;
    }
    if (line.startsWith('- **Document:**')) {
      defaultDocument = line.replace('- **Document:**', '').trim();
      continue;
    }
    if (line.startsWith('- **Default Floor Height')) {
      const parsedH = extractFirstNumber(line.replace(/.*:\s*/, ''));
      if (parsedH !== undefined) defaultFloorHeightM = parsedH;
      continue;
    }

    if (line.startsWith('## ')) {
      flushSubBlock();
      currentSection = line.slice(3).toLowerCase();
      currentSubHeading = line.slice(3).trim();
      continue;
    }

    if (line.startsWith('### ')) {
      flushSubBlock();
      currentSubHeading = line.slice(4).trim();
      continue;
    }

    if (line.startsWith('- Building height ')) {
      tierBullets.push(line);
      continue;
    }

    const pairs = parseBacktickPairs(line);
    for (const [k, v] of Object.entries(pairs)) {
      if (k !== '_val') currentBlock[k] = v;
    }
  }
  flushSubBlock();

  if (defaultFloorHeightM !== null) {
    entries.push({
      ruleId: `${folderArea}_default_height`,
      area,
      checkType: 'default_height',
      subject: 'default_floor_height',
      minHeightM: defaultFloorHeightM,
      unit: 'm',
      document: defaultDocument,
      clause: 'Rule 106 default height',
      advisoryOnly: true
    });
  }

  return { area, folderArea, defaultDocument, defaultFloorHeightM, entries };
}

function pathBasename(p: string): string {
  const parts = p.split('/');
  return parts[parts.length - 1] || p;
}

function stripBackticks(val: string): string {
  return val.replace(/`/g, '').trim();
}

/** Selects matching parsed rules from knowledge/ for an owner-supplied location or city. */
export function selectKnowledgeForArea(
  rawFiles: RawFileEntry[],
  areaQuery: string | null | undefined
): ParsedKnowledgeSet {
  const parsedFiles = rawFiles.map((f) => parseKnowledgeMarkdown(f.content, f.path));
  const queryLower = (areaQuery || '').trim().toLowerCase();

  // Extract explicit city/area tokens to avoid defaulting a different city silently onto Kolkata
  const knownFolderNames = new Set(parsedFiles.map((p) => p.folderArea));
  let matched = parsedFiles;

  if (queryLower) {
    const directMatches = parsedFiles.filter(
      (p) =>
        queryLower.includes(p.folderArea) ||
        p.area.toLowerCase().includes(queryLower) ||
        p.folderArea.includes(queryLower)
    );
    if (directMatches.length > 0) {
      // Include all files in matching folder(s)
      const matchedFolders = new Set(directMatches.map((m) => m.folderArea));
      matched = parsedFiles.filter((p) => matchedFolders.has(p.folderArea));
    } else if (
      queryLower.includes('kolkata') ||
      queryLower.includes('kmc') ||
      queryLower.includes('salt lake') ||
      queryLower.includes('behala') ||
      queryLower.includes('new town') ||
      queryLower.includes('tollygunge') ||
      queryLower.includes('jadavpur')
    ) {
      matched = parsedFiles.filter((p) => p.folderArea === 'kolkata');
    } else if (!knownFolderNames.has(queryLower)) {
      return {
        areaFound: false,
        areaLabel: areaQuery?.trim() || 'Unknown area',
        defaultFloorHeightM: null,
        rules: [],
        askMunicipalityMessage: `${ASK_MUNICIPALITY} — no rule files exist in knowledge/ for "${areaQuery?.trim()}".`
      };
    }
  }

  const allRules = matched.flatMap((m) => m.entries);
  const heightEntry = matched.find((m) => m.defaultFloorHeightM !== null);
  return {
    areaFound: allRules.length > 0,
    areaLabel: matched[0]?.area || 'Kolkata',
    defaultFloorHeightM: heightEntry?.defaultFloorHeightM ?? null,
    rules: allRules,
    askMunicipalityMessage: ASK_MUNICIPALITY
  };
}

/** Maps PlanData room types to KMC rule subjects in knowledge/. */
export function mapRoomTypeToRuleSubject(roomType: RoomType): string | null {
  switch (roomType) {
    case 'habitable':
    case 'bedroom':
    case 'living':
    case 'dining':
      return 'habitable';
    case 'kitchen':
      return 'kitchen';
    case 'kitchen_dining':
      return 'kitchen_dining';
    case 'pantry':
      return 'pantry';
    case 'bathroom':
      return 'bathroom';
    case 'bathroom_wc':
      return 'bathroom_wc';
    case 'wc':
      return 'wc';
    case 'store':
      return 'store';
    default:
      return null;
  }
}
