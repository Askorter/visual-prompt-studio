import type {
  IntensityLevel,
  LexiconEntry,
  Polarity,
  ScopeNode,
} from '../../domain';
import type { LexiconRegistry } from '../../lexicon';

export interface ParsedMatchedParam {
  key: string;
  rawSegment: string;
  entry: LexiconEntry;
  scopeId: string;
  intensity: IntensityLevel;
  polarity: Polarity;
  matchType: 'exact' | 'alias' | 'fuzzy';
  confidence: number;
  mergedRawSegments?: string[];
}

export interface SubjectHintCandidate {
  entry: LexiconEntry;
  matchedKeyword: string;
  scopeId: string;
}

export interface ParsedPromptResult {
  rawInput: string;
  subjectText: string;
  additionalTexts: string[];
  negativeFreeTexts: string[];
  matchedParams: ParsedMatchedParam[];
  subjectHints: SubjectHintCandidate[];
}

function normalizePhrase(input: string): string {
  return input
    .toLowerCase()
    .replace(/[-_/]+/g, ' ')
    .replace(/[()（）【】[\]""''`~!?！？。·]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeEnglish(norm: string): string[] {
  const STOP = new Set(['a', 'an', 'the', 'of', 'in', 'with', 'and', 'on', 'style', 'look', 'aesthetic']);
  return norm
    .split(' ')
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP.has(w));
}

function parseWeightAndClean(segment: string): { text: string; intensity: IntensityLevel } {
  let text = segment.trim();
  let intensity: IntensityLevel = 'normal';

  // Match SD/Comfy weight syntax: (term:1.25) or (term:0.75)
  const weightMatch = text.match(/^\((.+?):(\d+(?:\.\d+)?)\)$/);
  if (weightMatch) {
    text = weightMatch[1]!.trim();
    const w = parseFloat(weightMatch[2]!);
    if (w >= 1.15) intensity = 'strong';
    else if (w <= 0.85) intensity = 'subtle';
  } else if (/^\(\(.+\)\)$/.test(text)) {
    text = text.slice(2, -2).trim();
    intensity = 'strong';
  } else if (/^\[.+\]$/.test(text)) {
    text = text.slice(1, -1).trim();
    intensity = 'subtle';
  }

  // Strip natural intensity prefixes in Chinese/English
  if (/^(鲜明突出的|强烈|显著)/.test(text)) {
    intensity = 'strong';
    text = text.replace(/^(鲜明突出的|强烈|显著)/, '').trim();
  } else if (/^(微妙克制的|轻微|柔和的)/.test(text)) {
    intensity = 'subtle';
    text = text.replace(/^(微妙克制的|轻微|柔和的)/, '').trim();
  } else if (/^(strong|pronounced|intense|heavy)\s+/i.test(text)) {
    // Only strip if the full phrase isn't itself an exact entry name
    intensity = 'strong';
  }

  return { text, intensity };
}

function detectScopePrefix(
  segment: string,
  scopes: ScopeNode[],
): { scopeId?: string; body: string } {
  // Match "scope: term" or "作用域：词条" (including bilingual "角色面部/Character Face: ...")
  const m = segment.match(/^([^:：]{1,40})[:：]\s*(.+)$/);
  if (!m) return { body: segment };
  const rawPrefix = normalizePhrase(m[1]!);
  const body = m[2]!.trim();
  if (!body) return { body: segment };

  for (const sc of scopes) {
    const zhLabel = sc.compileLabel?.zh ?? sc.name.zh;
    const enLabel = sc.compileLabel?.en ?? sc.name.en;
    const candidates = [
      sc.id,
      sc.name.zh,
      sc.name.en,
      sc.compileLabel?.zh ?? '',
      sc.compileLabel?.en ?? '',
      `${zhLabel}/${enLabel}`,
    ]
      .filter(Boolean)
      .map(normalizePhrase);
    if (candidates.includes(rawPrefix)) {
      return { scopeId: sc.id, body };
    }
  }
  return { body: segment };
}

function splitByDelimitersRespectingParens(text: string, delimiters: Set<string>): string[] {
  const result: string[] = [];
  let cur = '';
  let depth = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '(' || ch === '（') {
      depth++;
      cur += ch;
    } else if (ch === ')' || ch === '）') {
      depth = Math.max(0, depth - 1);
      cur += ch;
    } else if (depth === 0 && delimiters.has(ch)) {
      const trimmed = cur.trim();
      if (trimmed) result.push(trimmed);
      cur = '';
    } else {
      cur += ch;
    }
  }
  const tail = cur.trim();
  if (tail) result.push(tail);
  return result;
}

interface ScopedRawSegment {
  rawSegment: string;
  body: string;
  prefixedScope?: string;
}

/**
 * Expand a prompt block into individual segments while preserving scope prefixes
 * across grouped scope lists such as:
 * - "角色面部：心形脸、杏仁眼、大眼，角色头发：卷发、(棕色:1.25)"
 * - "Character Face: heart-shaped face, almond eyes; Character Hair: wavy hair, (brown:1.25)"
 */
function extractScopedSegments(text: string, scopes: ScopeNode[]): ScopedRawSegment[] {
  const hasSemicolon = /[;；]/.test(text);
  const outerDelims = hasSemicolon
    ? new Set([';', '；', '，', '\n'])
    : new Set([',', '，', ';', '；', '\n']);
  const innerDelims = hasSemicolon
    ? new Set([',', '，', '、'])
    : new Set(['、']);

  const outerChunks = splitByDelimitersRespectingParens(text, outerDelims);
  const expanded: ScopedRawSegment[] = [];

  for (const rawChunk of outerChunks) {
    const cleaned = rawChunk.replace(/^[•·\-*]\s*/, '').trim();
    if (!cleaned) continue;

    const { scopeId: prefixedScope, body } = detectScopePrefix(cleaned, scopes);
    if (prefixedScope) {
      const subItems = splitByDelimitersRespectingParens(body, innerDelims);
      for (const sub of subItems) {
        const subClean = sub.trim();
        if (!subClean) continue;
        expanded.push({
          rawSegment: subItems.length === 1 ? cleaned : subClean,
          body: subClean,
          prefixedScope,
        });
      }
    } else {
      // Unprefixed chunk: still split on inner delimiters (e.g. "柔和漫射光、平视视角" or "a, b")
      const subItems = splitByDelimitersRespectingParens(cleaned, innerDelims);
      for (const sub of subItems) {
        const subClean = sub.trim();
        if (!subClean) continue;
        expanded.push({
          rawSegment: subClean,
          body: subClean,
        });
      }
    }
  }

  return expanded;
}

interface LookupIndexes {
  exactMap: Map<string, LexiconEntry>;
  aliasMap: Map<string, LexiconEntry>;
  tokenEntries: Array<{ entry: LexiconEntry; normEn: string; tokens: Set<string> }>;
}

const indexCache = new WeakMap<LexiconRegistry, LookupIndexes>();

function getLookupIndexes(lexicon: LexiconRegistry): LookupIndexes {
  const cached = indexCache.get(lexicon);
  if (cached) return cached;

  const exactMap = new Map<string, LexiconEntry>();
  const aliasMap = new Map<string, LexiconEntry>();
  const tokenEntries: LookupIndexes['tokenEntries'] = [];

  // Prefer quick / composite / high_level over deep obscure entries on exact collisions
  const priorityRank = (e: LexiconEntry) =>
    (e.granularity === 'high_level' ? 3 : e.granularity === 'composite' ? 2 : 1) +
    (e.tier === 'quick' ? 1 : 0);

  const sorted = [...lexicon.entries].sort((a, b) => priorityRank(b) - priorityRank(a));

  for (const entry of sorted) {
    const exactKeys = [entry.id, entry.name.zh, entry.name.en, entry.prompt.zh, entry.prompt.en]
      .map(normalizePhrase)
      .filter(Boolean);
    for (const k of exactKeys) {
      if (!exactMap.has(k)) exactMap.set(k, entry);
    }

    for (const alias of entry.aliases) {
      const ak = normalizePhrase(alias);
      if (ak && !aliasMap.has(ak)) aliasMap.set(ak, entry);
    }

    const normEn = normalizePhrase(entry.name.en);
    const tokens = new Set(tokenizeEnglish(normEn));
    if (tokens.size > 0) {
      tokenEntries.push({ entry, normEn, tokens });
    }
  }

  const built: LookupIndexes = { exactMap, aliasMap, tokenEntries };
  indexCache.set(lexicon, built);
  return built;
}

function matchSingleSegment(
  cleanText: string,
  lexicon: LexiconRegistry,
  indexes: LookupIndexes,
): { entry: LexiconEntry; matchType: 'exact' | 'alias' | 'fuzzy'; confidence: number } | null {
  const norm = normalizePhrase(cleanText);
  if (!norm) return null;

  // 1. Exact canonical name/prompt/id match
  const exact = indexes.exactMap.get(norm);
  if (exact) {
    return { entry: exact, matchType: 'exact', confidence: 1.0 };
  }

  // 2. Alias match (including hyphen/case normalized)
  const aliasHit = indexes.aliasMap.get(norm);
  if (aliasHit) {
    return { entry: aliasHit, matchType: 'alias', confidence: 0.95 };
  }

  // 3. Legacy ID resolution fallback
  const legacyResolved = lexicon.getEntry(cleanText.trim());
  if (legacyResolved) {
    return { entry: legacyResolved, matchType: 'alias', confidence: 0.92 };
  }

  // 4. Token-overlap fuzzy matching for English technical terms (e.g. "Hard surface modeling" -> "Hard-surface modeling aesthetic")
  // Never fuzzy-match long natural prose sentences (> 6 words or CJK sentences with > 6 chars)
  const isCJK = /[\u4e00-\u9fa5]/.test(cleanText);
  if (isCJK) {
    // Only exact/substring match very short Chinese terms (<= 6 chars) if unique
    if (cleanText.length >= 2 && cleanText.length <= 6) {
      const zhHits = lexicon.entries.filter(
        (e) => e.name.zh === cleanText || e.prompt.zh === cleanText,
      );
      if (zhHits.length === 1) {
        return { entry: zhHits[0]!, matchType: 'exact', confidence: 1.0 };
      }
    }
    return null;
  }

  const queryTokens = tokenizeEnglish(norm);
  if (queryTokens.length === 0 || queryTokens.length > 5) return null;

  let best: { entry: LexiconEntry; score: number } | null = null;
  for (const item of indexes.tokenEntries) {
    // Count matched query tokens (including simple stem match like material/materials, color/colors)
    let matched = 0;
    for (const qt of queryTokens) {
      if (
        item.tokens.has(qt) ||
        (qt.endsWith('s') && item.tokens.has(qt.slice(0, -1))) ||
        item.tokens.has(`${qt}s`)
      ) {
        matched++;
      }
    }
    if (matched === 0) continue;

    const queryCov = matched / queryTokens.length;
    const targetCov = matched / item.tokens.size;
    // Require high precision on BOTH sides so we never falsely match unrelated phrases
    if (queryCov >= 0.8 && targetCov >= 0.65) {
      const score = queryCov * 0.6 + targetCov * 0.4;
      if (!best || score > best.score) {
        best = { entry: item.entry, score };
      }
    }
  }

  if (best && best.score >= 0.78) {
    return {
      entry: best.entry,
      matchType: 'fuzzy',
      confidence: Math.round(best.score * 100) / 100,
    };
  }

  return null;
}

const SUBJECT_HINT_PATTERNS: Array<{ pattern: RegExp; entryId: string; keyword: string }> = [
  { pattern: /泳装|泳衣|swimsuit/i, entryId: 'garm-one-piece-swimsuit', keyword: '泳装' },
  { pattern: /比基尼|bikini/i, entryId: 'garm-bikini', keyword: '比基尼' },
  { pattern: /旗袍|qipao|cheongsam/i, entryId: 'garm-qipao', keyword: '旗袍' },
  { pattern: /汉服|hanfu/i, entryId: 'garm-hanfu', keyword: '汉服' },
  { pattern: /和服|kimono/i, entryId: 'garm-kimono', keyword: '和服' },
  { pattern: /连衣裙|dress/i, entryId: 'garm-dress', keyword: '连衣裙' },
  { pattern: /长袍|robe/i, entryId: 'garm-robe', keyword: '长袍' },
  { pattern: /西装|suit/i, entryId: 'comp-fitted-suit', keyword: '西装' },
  { pattern: /成年女性|女性|女子|少女|woman|female/i, entryId: 'gender-feminine', keyword: '女性' },
  { pattern: /成年男性|男性|男子|man|male/i, entryId: 'gender-masculine', keyword: '男性' },
  { pattern: /成年|青年|young adult|adult/i, entryId: 'age-young-adult', keyword: '成年/青年' },
  { pattern: /角色|人物|人类|character|person/i, entryId: 'subj-human', keyword: '人类角色' },
];

function extractSubjectHints(
  subjectText: string,
  lexicon: LexiconRegistry,
  alreadyMatchedIds: Set<string>,
): SubjectHintCandidate[] {
  if (!subjectText.trim()) return [];
  const hints: SubjectHintCandidate[] = [];
  const seen = new Set<string>();

  for (const rule of SUBJECT_HINT_PATTERNS) {
    if (!rule.pattern.test(subjectText)) continue;
    if (alreadyMatchedIds.has(rule.entryId) || seen.has(rule.entryId)) continue;
    const entry = lexicon.getEntry(rule.entryId);
    if (!entry) continue;
    seen.add(rule.entryId);
    hints.push({
      entry,
      matchedKeyword: rule.keyword,
      scopeId: entry.defaultScope,
    });
  }
  return hints;
}

/**
 * Pure local deterministic prompt reverse-parser.
 * Splits arbitrary Chinese/English/bilingual prompts into:
 * - Structured matched lexicon entries (with scope, intensity, polarity & deduplication)
 * - Preserved natural-language subject/additional free-text slots
 * - Optional non-intrusive subject attribute hints
 */
export function parseRawPrompt(
  rawInput: string,
  lexicon: LexiconRegistry,
  scopes: ScopeNode[],
): ParsedPromptResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      rawInput,
      subjectText: '',
      additionalTexts: [],
      negativeFreeTexts: [],
      matchedParams: [],
      subjectHints: [],
    };
  }

  // 1. Separate positive block and negative block (Negative: / 排除： / [排除项] / --no)
  let positiveRaw = trimmed;
  let negativeRaw = '';

  const negSplit = trimmed.match(
    /(?:^|\n|\s)(?:negative\s*prompt\s*[:：]|negative\s*[:：]|\[排除项\]|\[negative[^\]]*\]|排除(?:项)?\s*[:：]|--no\s+)([\s\S]+)$/i,
  );
  if (negSplit && negSplit.index !== undefined) {
    positiveRaw = trimmed.slice(0, negSplit.index).trim();
    negativeRaw = negSplit[1]!.trim();
  }

  // Strip structured section headers like [内容主体], [画面呈现与镜头] etc.
  const stripSectionHeaders = (block: string) =>
    block.replace(/^\[[^\]]+\]\s*/gm, '');

  const posSegments = extractScopedSegments(stripSectionHeaders(positiveRaw), scopes);
  const negSegments = negativeRaw
    ? extractScopedSegments(stripSectionHeaders(negativeRaw), scopes)
    : [];

  const indexes = getLookupIndexes(lexicon);
  const matchedByKey = new Map<string, ParsedMatchedParam>();
  const unmatchedPositives: string[] = [];
  const negativeFreeTexts: string[] = [];

  const processSegment = (seg: ScopedRawSegment, polarity: Polarity) => {
    const { rawSegment: cleaned, body, prefixedScope } = seg;
    if (!body) return;

    const { text: weightStripped, intensity } = parseWeightAndClean(body);

    // Try exact match BEFORE stripping English adjective prefix, then with stripped text
    const hit =
      matchSingleSegment(body, lexicon, indexes) ??
      matchSingleSegment(weightStripped, lexicon, indexes);

    if (hit) {
      const resolvedScope = prefixedScope ?? hit.entry.defaultScope;
      const key = `${hit.entry.id}@${resolvedScope}#${polarity}`;
      const existing = matchedByKey.get(key);
      if (existing) {
        existing.mergedRawSegments = [...(existing.mergedRawSegments ?? []), cleaned];
        if (hit.confidence > existing.confidence) {
          existing.confidence = hit.confidence;
          existing.matchType = hit.matchType;
        }
      } else {
        matchedByKey.set(key, {
          key,
          rawSegment: cleaned,
          entry: hit.entry,
          scopeId: resolvedScope,
          intensity,
          polarity,
          matchType: hit.matchType,
          confidence: hit.confidence,
        });
      }
    } else if (polarity === 'negative') {
      negativeFreeTexts.push(cleaned);
    } else {
      unmatchedPositives.push(cleaned);
    }
  };

  for (const seg of posSegments) {
    processSegment(seg, 'positive');
  }
  for (const seg of negSegments) {
    processSegment(seg, 'negative');
  }

  const subjectText = unmatchedPositives[0] ?? '';
  const additionalTexts = unmatchedPositives.slice(1);
  const matchedParams = [...matchedByKey.values()];
  const alreadyMatchedIds = new Set(matchedParams.map((m) => m.entry.id));
  const subjectHints = extractSubjectHints(subjectText, lexicon, alreadyMatchedIds);

  return {
    rawInput,
    subjectText,
    additionalTexts,
    negativeFreeTexts,
    matchedParams,
    subjectHints,
  };
}
