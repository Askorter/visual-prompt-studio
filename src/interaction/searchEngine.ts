import type { LexiconEntry, PromptConfig } from '../domain';
import type { LexiconRegistry } from '../lexicon';
import type { ModularPreset, UserInteractionPrefs, WorkspaceProfile } from './types';
import { scoreEntry, type PriorityContext, type ScoredEntry } from './priorityEngine';

export interface QuickSearchResult {
  query: string;
  /** Matching full & modular presets */
  matchingPresets: ModularPreset[];
  /** Direct entry hits across ALL granularities (never restricted by tier or collapsed categories) */
  matchingEntries: ScoredEntry[];
  /** Recent entries (when query is empty or matching) */
  recentEntries: LexiconEntry[];
  /** Favorited entries */
  favoriteEntries: LexiconEntry[];
  /** Contextually recommended entries derived from currently selected entries' relations/associations (advisory only!) */
  relatedSuggestions: Array<{ entry: LexiconEntry; fromEntryName: string }>;
}

/**
 * Unified Quick Search & Discovery Engine (Requirement #7).
 * Directly accesses ALL 1,521 entries across every layer & granularity without expanding categories,
 * plus recent items, favorites, modular presets, and non-intrusive related recommendations.
 */
export function runQuickSearch(input: {
  query: string;
  lexicon: LexiconRegistry;
  allPresets: ModularPreset[];
  config: PromptConfig;
  workspace: WorkspaceProfile;
  prefs: UserInteractionPrefs;
  limit?: number;
}): QuickSearchResult {
  const { query, lexicon, allPresets, config, workspace, prefs, limit = 40 } = input;
  const trimmed = query.trim();
  const normalized = trimmed.toLowerCase();

  const ctx: PriorityContext = {
    workspace,
    primaryMedium: config.primaryMedium,
    auxiliaryMedia: config.auxiliaryMedia.map((a) => a.medium),
    config,
    prefs,
  };

  // Recent & Favorites
  const recentEntries = prefs.recentEntryIds
    .map((id) => lexicon.getEntry(id))
    .filter((e): e is LexiconEntry => Boolean(e))
    .slice(0, 8);

  const favoriteEntries = prefs.favoriteEntryIds
    .map((id) => lexicon.getEntry(id))
    .filter((e): e is LexiconEntry => Boolean(e))
    .slice(0, 12);

  // Contextual related recommendations (strictly read-only advisory!)
  const selectedIds = new Set(
    config.parameters.map((p) => lexicon.getEntry(p.entryId)?.id ?? p.entryId),
  );
  const relatedSeen = new Set<string>();
  const relatedSuggestions: Array<{ entry: LexiconEntry; fromEntryName: string }> = [];

  for (const param of config.parameters) {
    if (param.polarity !== 'positive') continue;
    const src = lexicon.getEntry(param.entryId);
    if (!src) continue;
    const candidates = [
      ...(src.relations?.related ?? []),
      ...(src.typicalAssociations ?? []),
    ];
    for (const targetId of candidates) {
      if (selectedIds.has(targetId) || relatedSeen.has(targetId)) continue;
      const target = lexicon.getEntry(targetId);
      if (!target) continue;
      relatedSeen.add(targetId);
      relatedSuggestions.push({ entry: target, fromEntryName: src.name.zh });
      if (relatedSuggestions.length >= 10) break;
    }
    if (relatedSuggestions.length >= 10) break;
  }

  // Preset matching
  const matchingPresets = normalized
    ? allPresets
        .filter((p) => {
          const hay = `${p.title} ${p.subtitle} ${p.domain} ${p.tags.join(' ')}`.toLowerCase();
          return normalized.split(/\s+/).every((tok) => hay.includes(tok));
        })
        .slice(0, 8)
    : allPresets.slice(0, 6);

  // Entry search across ALL granularities (tier: 'pro' so atomic advanced params are always directly reachable!)
  let matchingEntries: ScoredEntry[] = [];
  if (trimmed) {
    const rawMatches = lexicon.search(trimmed, { tier: 'pro' });
    matchingEntries = rawMatches.slice(0, limit * 2).map((entry) => {
      const scored = scoreEntry(entry, ctx);
      // Preserve exact-match boost so searching an atomic term puts it right at the top!
      const zh = entry.name.zh.toLowerCase();
      const en = entry.name.en.toLowerCase();
      let textBonus = 0;
      if (zh === normalized || en === normalized || entry.id === normalized) {
        textBonus = 200;
      } else if (zh.includes(normalized) || en.includes(normalized)) {
        textBonus = 90;
      } else if (entry.aliases.some((a) => a.toLowerCase().includes(normalized))) {
        textBonus = 65;
      }
      return {
        ...scored,
        score: scored.score + textBonus,
      };
    });
    matchingEntries.sort((a, b) => b.score - a.score);
    matchingEntries = matchingEntries.slice(0, limit);
  }

  return {
    query: trimmed,
    matchingPresets,
    matchingEntries,
    recentEntries,
    favoriteEntries,
    relatedSuggestions,
  };
}
