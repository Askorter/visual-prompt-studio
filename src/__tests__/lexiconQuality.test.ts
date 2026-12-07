import { describe, expect, it } from 'vitest';
import { DEFAULT_LEXICON_DATASET, defaultLexicon } from '../lexicon';
import { createEmptyPromptConfig } from '../domain';
import { validatePromptConfig } from '../engine';

const BANNED_FLUFF_PATTERNS = [/极具/, /令人屏息/, /扑面而来/, /无瑕/, /顶级商业/];

const BANNED_ALIAS_PATTERNS = [
  /-like$/i,
  /-style$/i,
  /\bkodak\b/i,
  /\bfuji\b/i,
  /\bzbrush\b/i,
  /\boctane\b/i,
  /\barnold\b/i,
  /\bmegascans\b/i,
  /\bphase one\b/i,
  /\bmarvelous\b/i,
  /\bunreal\b/i,
  /\bvogue\b/i,
];

describe('Lexicon v2.0 Quality & Specification Governance Guardrails', () => {
  const entries = DEFAULT_LEXICON_DATASET.entries;
  const dimensions = DEFAULT_LEXICON_DATASET.dimensions;

  it('Requirement #12: ZERO unvalidated entries are falsely marked reviewStatus === "verified"', () => {
    const falselyVerified = entries.filter((e) => e.reviewStatus === 'verified');
    expect(falselyVerified).toEqual([]);
  });

  it('keeps prompt.zh concise (<= 24 chars) with zero literary fluff', () => {
    const tooLong: string[] = [];
    const fluffy: string[] = [];

    for (const e of entries) {
      if (e.prompt.zh.length > 24) {
        tooLong.push(`${e.id} (${e.prompt.zh.length} chars): ${e.prompt.zh}`);
      }
      for (const pat of BANNED_FLUFF_PATTERNS) {
        if (pat.test(e.prompt.zh)) {
          fluffy.push(`${e.id}: ${e.prompt.zh}`);
        }
      }
    }

    expect(tooLong).toEqual([]);
    expect(fluffy).toEqual([]);
  });

  it('prevents brand/software/artist-name hacks in aliases', () => {
    const violations: string[] = [];
    for (const e of entries) {
      for (const alias of e.aliases) {
        if (BANNED_ALIAS_PATTERNS.some((p) => p.test(alias))) {
          violations.push(`${e.id}: "${alias}"`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('enforces orthogonal controlDimension registry with every dimension containing >= 2 entries', () => {
    const singletons: string[] = [];
    for (const dim of dimensions) {
      const dimEntries = defaultLexicon.getEntriesByDimension(dim.id);
      if (dimEntries.length < 2) {
        singletons.push(`${dim.id} -> ${dimEntries.length}`);
      }
    }
    expect(singletons).toEqual([]);
  });

  it('v2.0 Spec 2.6: keeps historical Futurism distinct from Futuristic aesthetic', () => {
    const histFuturism = defaultLexicon.getEntry('art-futurism');
    const futuristicAesthetic = defaultLexicon.getEntry('world-futuristic');
    expect(histFuturism).toBeDefined();
    expect(futuristicAesthetic).toBeDefined();
    expect(histFuturism?.controlDimension).toBe('historical_art_movement');
    expect(futuristicAesthetic?.controlDimension).toBe('worldview_subculture');
    expect(histFuturism?.id).not.toBe(futuristicAesthetic?.id);
  });

  it('v2.0 Spec 4.7: Path tracing and Ray tracing have technical hierarchy/relation, NOT naive mutual exclusion', () => {
    const pathTracing = defaultLexicon.getEntry('algo-path-tracing');
    const rayTracing = defaultLexicon.getEntry('algo-ray-tracing');
    expect(pathTracing).toBeDefined();
    expect(rayTracing).toBeDefined();
    expect(pathTracing?.relations?.conflictsWith ?? []).not.toContain('algo-ray-tracing');
    expect(rayTracing?.relations?.conflictsWith ?? []).not.toContain('algo-path-tracing');

    // Selecting both in same scope produces NO hard error
    const cfg = createEmptyPromptConfig();
    cfg.primaryMedium = 'cg_3d';
    cfg.parameters = [
      { uid: 'rt@global', entryId: 'algo-ray-tracing', scopeId: 'global', intensity: 'normal', polarity: 'positive', locked: false, addedAt: 1 },
      { uid: 'pt@global', entryId: 'algo-path-tracing', scopeId: 'global', intensity: 'normal', polarity: 'positive', locked: false, addedAt: 2 },
    ];
    const report = validatePromptConfig(cfg, defaultLexicon);
    expect(report.counts.error).toBe(0);
  });

  it('v2.0 Spec 4.11: distinguishes explicit Exposed substrate (裸露基材) from unspecified coating', () => {
    const exposed = defaultLexicon.getEntry('cov-exposed');
    expect(exposed).toBeDefined();
    expect(exposed?.controlDimension).toBe('coating_coverage');
  });

  it('v2.0 Spec 5.7 & Requirement #5: reuses single canonical entity across Layer 4 and Layer 5.7 without duplicates', () => {
    const halation = defaultLexicon.getEntry('opt-halation');
    const ca = defaultLexicon.getEntry('opt-chromatic-aberration');
    const vig = defaultLexicon.getEntry('opt-vignetting');
    const postFxEntries = defaultLexicon.getEntriesByCategory('l5-post-fx');

    expect(halation?.secondaryCategoryIds).toContain('l5-post-fx');
    expect(ca?.secondaryCategoryIds).toContain('l5-post-fx');
    expect(vig?.secondaryCategoryIds).toContain('l5-post-fx');

    expect(postFxEntries.some((e) => e.id === 'opt-halation')).toBe(true);
    expect(postFxEntries.some((e) => e.id === 'opt-chromatic-aberration')).toBe(true);
    expect(postFxEntries.some((e) => e.id === 'opt-vignetting')).toBe(true);

    // Ensure no duplicate entity exists with identical Chinese name "色差" or "光晕"
    expect(entries.filter((e) => e.name.zh === '光晕')).toHaveLength(1);
    expect(entries.filter((e) => e.name.zh === '色差')).toHaveLength(1);
  });

  it('v2.0 Part 6: every composite shortcut in Part 6 categories has composedOf atomic links', () => {
    const compositeCats = ['l4-material-shortcuts', 'l1-garment-shortcuts', 'l4-painting-render-shortcuts'];
    for (const catId of compositeCats) {
      const items = defaultLexicon.getEntriesByCategory(catId);
      expect(items.length).toBeGreaterThanOrEqual(12);
      for (const item of items) {
        expect(item.granularity).toBe('composite');
        expect(item.composedOf && item.composedOf.length >= 2).toBe(true);
      }
    }
  });

  it('ensures 100% of entries have genuine, non-boilerplate concept & visualEffect explanations', () => {
    const boilerplate: string[] = [];
    for (const e of entries) {
      if (
        e.summary.concept.length < 14 ||
        e.summary.visualEffect.length < 12 ||
        e.summary.concept.startsWith('属于「') ||
        e.summary.visualEffect.includes('对应的视觉特征')
      ) {
        boilerplate.push(e.id);
      }
    }
    expect(boilerplate).toEqual([]);
  });

  it('v2.0 Requirement #11: Quick Style Mode returns a focused subset while Pro Mode returns the complete lexicon', () => {
    const quickCount = defaultLexicon.search('', { tier: 'quick' }).length;
    const proCount = defaultLexicon.search('', { tier: 'pro' }).length;
    expect(quickCount).toBeGreaterThanOrEqual(100);
    expect(quickCount).toBeLessThan(proCount * 0.45);
  });
});
