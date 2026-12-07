/**
 * Legacy v1.x -> v2.0 Lexicon ID Compatibility Map.
 * Preserves backward compatibility for previously saved configs, presets,
 * and JSON exports from Phase 1 (schemaVersion 1.x / lexiconVersion 1.x).
 */
export const LEGACY_ID_MAP: Record<string, string> = {
  // Layer 1 Content
  'floating-zero-gravity': 'pose-airborne',
  'architectural-draped-garment': 'sil-a-line',
  'filigree-metallic-ornament': 'emb-metal-hardware',
  'brutalist-concrete-hall': 'arch-brutalist',

  // Layer 2 Art Direction
  'impressionism-movement': 'art-impressionism',
  'surrealism-movement': 'art-surrealism',
  'cyberpunk-aesthetic': 'world-cyberpunk',
  'minimalist-design': 'art-minimalism',
  'bauhaus-graphic': 'art-bauhaus',
  'editorial-fashion': 'fashion-haute-couture',
  'song-dynasty-poetics': 'trad-chinese-landscape',
  'dunhuang-tang-fresco': 'trad-chinese-gongbi',

  // Layer 3 Form & Structure
  'graphic-simplified-form': 'simp-geometric-reduction',

  // Layer 4 Visual Expression & Materials
  'hyperreal-3d-expression': 'comp-hyperreal-char-render',
  'impressionist-oil-expression': 'comp-impressionist-oil',
  'watercolor-wash-expression': 'comp-transparent-watercolor',
  'analog-photo-expression': 'photo-film',
  'medium-format-film': 'photo-film',
  'halation-optical-bloom': 'opt-halation',
  'hard-surface-modeling': 'mod-hard-surface',
  'path-tracing-render': 'algo-path-tracing',
  'optical-caustics-dispersion': 'rfx-caustics',
  'risograph-print': 'print-risograph',
  'gongbi-mineral-pigment': 'trad-chinese-gongbi',
  'gold-mineral-nihonga': 'trad-nihonga',
  'glazed-ceramic': 'comp-glazed-ceramic',
  'linen-fabric': 'mat-linen',
  'brushed-metal': 'comp-brushed-metal',
  'carrara-marble': 'comp-veined-marble',
  'liquid-mercury-metal': 'comp-mirror-metal',
  'sheer-iridescent-organza': 'mat-silk',
  'gilded-gold-leaf': 'coat-gilding',

  // Layer 5 Presentation
  'high-key-lighting': 'scheme-high-key',
  'low-key-lighting': 'scheme-low-key',
  'chiaroscuro-lighting': 'scheme-chiaroscuro',
  'rembrandt-lighting': 'scheme-rembrandt',
  'soft-diffused-overcast': 'scheme-soft-diffuse',
  'rim-backlight-contour': 'lfx-rim-highlights',
  'water-caustic-light': 'rfx-caustics',
  'muted-desaturated-tones': 'pal-desaturated-cinematic',
  'mineral-azurite-malachite': 'pal-jewel-tone',
  'atmospheric-depth-layers': 'space-atmospheric',
  'generous-negative-space': 'negsp-generous',
  'golden-spiral-composition': 'crule-golden',
  'telephoto-85mm': 'flen-85mm',
  'medium-portrait-shot': 'shot-medium-close-up',
  'full-body-long-shot': 'shot-full',
  'aspect-square-1-1': 'ar-1-1',
  'aspect-portrait-3-4': 'ar-3-4',
  'aspect-vertical-9-16': 'ar-9-16',
  'aspect-widescreen-16-9': 'ar-16-9',
  'aspect-cinemascope-239': 'ar-21-9',
};

export function resolveLegacyEntryId(id: string): {
  resolvedId: string;
  migrated: boolean;
} {
  const mapped = LEGACY_ID_MAP[id];
  if (mapped) {
    return { resolvedId: mapped, migrated: true };
  }
  return { resolvedId: id, migrated: false };
}
