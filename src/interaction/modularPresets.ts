import type { BuiltinScopeId, PromptConfig, SelectedParameter } from '../domain';
import type { LexiconRegistry } from '../lexicon';
import { BUILTIN_PRESETS } from '../lexicon';
import type {
  ModularPreset,
  ModularPresetDomain,
  ModularPresetParameter,
  PresetApplyOptions,
  PresetDiffItem,
  PresetDiffPreview,
} from './types';

export const PRESET_DOMAIN_META: Record<
  ModularPresetDomain,
  { zh: string; en: string; desc: string }
> = {
  full: { zh: '完整风格配方', en: 'Full Recipe', desc: '覆盖多层的完整创作起稿配方' },
  art_direction: { zh: '艺术方向', en: 'Art Direction', desc: '艺术流派、时代与世界观审美方向' },
  form: { zh: '造型结构', en: 'Form & Structure', desc: '写实度、形体语言与比例结构' },
  garment: { zh: '服装穿搭', en: 'Garment', desc: '服装品类、廓形与穿搭细节组合' },
  material: { zh: '材质质感', en: 'Material', desc: '可局部绑定至皮肤/服装/配饰的材质配方' },
  rendering: { zh: '渲染与绘画表现', en: 'Render & Paint', desc: '三维着色渲染或二维笔触绘画表现' },
  lighting: { zh: '光影布光', en: 'Lighting', desc: '主光方案、光比对比与空间光效' },
  color: { zh: '色彩色板', en: 'Color Palette', desc: '整体色板、饱和明度与影视调色分级' },
  composition: { zh: '构图与镜头', en: 'Composition & Lens', desc: '景别、焦段景深、构图法则与画幅' },
};

/**
 * Built-in Modular Presets covering every domain requested in Requirement #5:
 * Full recipes + modular art_direction, form, garment, material, rendering, lighting, color, composition.
 * All presets are editable recipes distinct from single high-level semantic entries.
 */
export const BUILTIN_MODULAR_PRESETS: ModularPreset[] = [
  // ---- Full Visual Recipes (adapted from BUILTIN_PRESETS) ----
  ...BUILTIN_PRESETS.map((recipe): ModularPreset => {
    const sample = recipe.buildConfig();
    return {
      id: `mod_${recipe.id}`,
      title: recipe.title,
      subtitle: recipe.subtitle,
      domain: 'full',
      tags: recipe.tags,
      builtIn: true,
      supportsLocalScope: false,
      defaultTargetScope: 'global',
      primaryMediumHint: sample.primaryMedium,
      auxiliaryMediaHint: sample.auxiliaryMedia,
      contentHint: {
        subject: sample.content.subject,
        action: sample.content.action,
        environment: sample.content.environment,
        negativeFreeText: sample.content.negativeFreeText,
      },
      parameters: sample.parameters.map((p) => ({
        entryId: p.entryId,
        scopeId: p.scopeId,
        intensity: p.intensity,
        polarity: p.polarity,
      })),
    };
  }),

  // ---- Art Direction Modules ----
  {
    id: 'mp-art-baroque-classic',
    title: '巴洛克古典油画方向',
    subtitle: '巴洛克流派 + 庄重戏剧气氛',
    domain: 'art_direction',
    tags: ['古典', '戏剧'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'art-baroque', scopeId: 'global', intensity: 'strong', polarity: 'positive' },
      { entryId: 'mood-dramatic', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-art-cyber-noir',
    title: '赛博朋克暗黑科幻方向',
    subtitle: '赛博朋克世界观 + 神秘粗粝氛围',
    domain: 'art_direction',
    tags: ['科幻', '赛博'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'world-cyberpunk', scopeId: 'global', intensity: 'strong', polarity: 'positive' },
      { entryId: 'mood-mysterious', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'mood-gritty', scopeId: 'global', intensity: 'subtle', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-art-east-gongbi',
    title: '东方工笔山水意境',
    subtitle: '中国工笔画 + 静谧空灵气氛',
    domain: 'art_direction',
    tags: ['东方', '工笔'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'trad-chinese-gongbi', scopeId: 'global', intensity: 'strong', polarity: 'positive' },
      { entryId: 'mood-ethereal', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
    ],
  },

  // ---- Form & Structure Modules ----
  {
    id: 'mp-form-sculptural-natural',
    title: '古典雕塑自然写实造型',
    subtitle: '自然再现 + 写实头身比 + 流畅轮廓 + 适度细节',
    domain: 'form',
    tags: ['写实', '雕塑感'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'subject',
    parameters: [
      { entryId: 'rep-naturalistic', scopeId: 'subject', intensity: 'normal', polarity: 'positive' },
      { entryId: 'htb-naturalistic', scopeId: 'subject', intensity: 'normal', polarity: 'positive' },
      { entryId: 'sil-cont-smooth', scopeId: 'subject', intensity: 'normal', polarity: 'positive' },
      { entryId: 'detail-dense', scopeId: 'subject', intensity: 'normal', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-form-stylized-expressive',
    title: '强风格化夸张造型',
    subtitle: '风格化造型 + 明显夸张 + 高度概括轮廓',
    domain: 'form',
    tags: ['风格化', '动画'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'subject',
    parameters: [
      { entryId: 'rep-stylized', scopeId: 'subject', intensity: 'strong', polarity: 'positive' },
      { entryId: 'exag-strong', scopeId: 'subject', intensity: 'normal', polarity: 'positive' },
      { entryId: 'simp-high', scopeId: 'subject', intensity: 'normal', polarity: 'positive' },
    ],
  },

  // ---- Garment Modules ----
  {
    id: 'mp-garment-tailored-suit',
    title: '修身利落正装西服',
    subtitle: '修身西装 + 正式着装 + 羊毛精纺质感',
    domain: 'garment',
    tags: ['西装', '正装'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'outfit',
    parameters: [
      { entryId: 'comp-fitted-suit', scopeId: 'outfit', intensity: 'normal', polarity: 'positive' },
      { entryId: 'wear-formal', scopeId: 'outfit', intensity: 'normal', polarity: 'positive' },
      { entryId: 'mat-wool', scopeId: 'outfit', intensity: 'normal', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-garment-pleated-academy',
    title: '轻盈百褶学院裙装',
    subtitle: '百褶裙 + A字廓形 + 天然棉布',
    domain: 'garment',
    tags: ['百褶裙', '学院'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'outfit',
    parameters: [
      { entryId: 'comp-pleated-skirt', scopeId: 'outfit', intensity: 'normal', polarity: 'positive' },
      { entryId: 'sil-a-line', scopeId: 'outfit', intensity: 'normal', polarity: 'positive' },
      { entryId: 'mat-cotton', scopeId: 'outfit', intensity: 'normal', polarity: 'positive' },
    ],
  },

  // ---- Material Modules (Local-scope friendly!) ----
  {
    id: 'mp-mat-glazed-ceramic',
    title: '温润釉面陶瓷质感',
    subtitle: '釉面瓷 + 透明清漆高光 + 轻微次表面散射',
    domain: 'material',
    tags: ['陶瓷', '局部材质'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'skin',
    parameters: [
      { entryId: 'comp-glazed-porcelain', scopeId: 'skin', intensity: 'strong', polarity: 'positive' },
      { entryId: 'phen-sss', scopeId: 'skin', intensity: 'subtle', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-mat-brushed-industrial',
    title: '拉丝金属工业质感',
    subtitle: '拉丝金属 + 各向异性高光 + 轻度磨损',
    domain: 'material',
    tags: ['金属', '硬表面'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'accessories',
    parameters: [
      { entryId: 'comp-brushed-metal', scopeId: 'accessories', intensity: 'normal', polarity: 'positive' },
      { entryId: 'phen-anisotropic', scopeId: 'accessories', intensity: 'subtle', polarity: 'positive' },
      { entryId: 'wear-light', scopeId: 'accessories', intensity: 'subtle', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-mat-natural-linen',
    title: '天然亚麻粗织面料',
    subtitle: '亚麻纤维 + 平纹机织 + 哑光光泽',
    domain: 'material',
    tags: ['织物', '自然'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'outfit',
    parameters: [
      { entryId: 'mat-linen', scopeId: 'outfit', intensity: 'normal', polarity: 'positive' },
      { entryId: 'weave-plain', scopeId: 'outfit', intensity: 'normal', polarity: 'positive' },
      { entryId: 'gloss-matte', scopeId: 'outfit', intensity: 'normal', polarity: 'positive' },
    ],
  },

  // ---- Rendering & Painting Modules ----
  {
    id: 'mp-rend-pbr-pathtraced',
    title: '路径追踪照片级 PBR',
    subtitle: '照片级写实三维 + 路径追踪 + 全局光照',
    domain: 'rendering',
    tags: ['三维', '写实'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'comp-photoreal-cgi', scopeId: 'global', intensity: 'strong', polarity: 'positive' },
      { entryId: 'algo-path-tracing', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'rfx-global-illum', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-rend-watercolor-wash',
    title: '透明水彩晕染表现',
    subtitle: '透明水彩 + 湿画法晕染 + 纸张纹理',
    domain: 'rendering',
    tags: ['二维', '水彩'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'background',
    parameters: [
      { entryId: 'comp-transparent-watercolor', scopeId: 'background', intensity: 'normal', polarity: 'positive' },
      { entryId: 'tech-wet-on-wet', scopeId: 'background', intensity: 'normal', polarity: 'positive' },
      { entryId: 'sup-paper', scopeId: 'background', intensity: 'subtle', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-rend-cel-3d',
    title: '三渲二赛璐璐风格',
    subtitle: '赛璐璐三维渲染 + 清晰外轮廓线',
    domain: 'rendering',
    tags: ['NPR', '三渲二'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'subject',
    parameters: [
      { entryId: 'comp-cel-shaded-3d', scopeId: 'subject', intensity: 'strong', polarity: 'positive' },
      { entryId: 'line-contour', scopeId: 'subject', intensity: 'normal', polarity: 'positive' },
    ],
  },

  // ---- Lighting Modules ----
  {
    id: 'mp-light-cinematic-volumetric',
    title: '电影感体积轮廓光',
    subtitle: '电影布光 + 体积光 + 轮廓高光',
    domain: 'lighting',
    tags: ['电影', '氛围'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'scheme-cinematic', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'lfx-volumetric', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'lfx-rim-highlights', scopeId: 'global', intensity: 'subtle', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-light-rembrandt-portrait',
    title: '伦勃朗肖像立体布光',
    subtitle: '伦勃朗布光 + 柔光修饰 + 暖白光色温',
    domain: 'lighting',
    tags: ['肖像', '经典'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'scheme-rembrandt', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'ltemp-warm', scopeId: 'global', intensity: 'subtle', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-light-soft-daylight',
    title: '柔和自然漫射日光',
    subtitle: '自然日光 + 柔和漫射光 + 柔化阴影',
    domain: 'lighting',
    tags: ['自然', '柔和'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'scheme-soft-diffuse', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'emit-skylight', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
    ],
  },

  // ---- Color Modules ----
  {
    id: 'mp-color-morandi-muted',
    title: '莫兰迪雅致低饱和色板',
    subtitle: '莫兰迪色板 + 邻近色配色 + 柔和明度',
    domain: 'color',
    tags: ['雅致', '低饱和'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'pal-morandi', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'pstruct-analogous', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-color-filmic-teal-orange',
    title: '青橙胶片电影调色',
    subtitle: '青橙色彩分级 + 胶片色彩分级',
    domain: 'color',
    tags: ['电影', '冷暖对比'],
    builtIn: true,
    supportsLocalScope: true,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'pal-teal-orange', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'pal-filmic-grading', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
    ],
  },

  // ---- Composition & Camera Modules ----
  {
    id: 'mp-comp-portrait-85mm',
    title: '85mm 浅景深人像中近景',
    subtitle: '中近景 + 85mm 镜头 + 浅景深 + 对焦眼睛 + 3:4 竖幅',
    domain: 'composition',
    tags: ['人像', '浅景深'],
    builtIn: true,
    supportsLocalScope: false,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'shot-medium-close-up', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'flen-85mm', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'dof-shallow', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'focus-eyes', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'ar-3-4', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-comp-cinema-21-9',
    title: '21:9 电影宽银幕叙事构图',
    subtitle: '三分法 + 前中后景分层 + 电影剧照 + 21:9 超宽画幅',
    domain: 'composition',
    tags: ['电影', '叙事'],
    builtIn: true,
    supportsLocalScope: false,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'crule-thirds', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'space-layered', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'fmt-film-still', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'ar-21-9', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
    ],
  },
  {
    id: 'mp-comp-ortho-turnaround',
    title: '角色设定正交三视图',
    subtitle: '正交投影 + 角色三视图 + 全身景 + 16:9 横幅',
    domain: 'composition',
    tags: ['设定图', '三视图'],
    builtIn: true,
    supportsLocalScope: false,
    defaultTargetScope: 'global',
    parameters: [
      { entryId: 'proj-orthographic', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'fmt-turnaround', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'shot-full', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
      { entryId: 'ar-16-9', scopeId: 'global', intensity: 'normal', polarity: 'positive' },
    ],
  },
];

function resolveIncomingParams(
  preset: ModularPreset,
  options: PresetApplyOptions,
  lexicon: LexiconRegistry,
): ModularPresetParameter[] {
  return preset.parameters
    .map((p) => {
      const entry = lexicon.getEntry(p.entryId);
      if (!entry) return null;
      const scopeId =
        options.targetScopeOverride && preset.supportsLocalScope
          ? options.targetScopeOverride
          : p.scopeId;
      return {
        ...p,
        entryId: entry.id,
        scopeId,
      };
    })
    .filter((p): p is ModularPresetParameter => Boolean(p));
}

/**
 * Pure deterministic diff preview before applying any ModularPreset.
 * Respects `locked: true` parameters across all apply modes!
 */
export function computePresetDiff(
  config: PromptConfig,
  preset: ModularPreset,
  options: PresetApplyOptions,
  lexicon: LexiconRegistry,
): PresetDiffPreview {
  const incomingList = resolveIncomingParams(preset, options, lexicon);
  const added: PresetDiffItem[] = [];
  const overridden: PresetDiffItem[] = [];
  const skippedLocked: PresetDiffPreview['skippedLocked'] = [];
  const unchanged: PresetDiffItem[] = [];

  for (const inc of incomingList) {
    const incEntry = lexicon.getEntry(inc.entryId);
    const incDim = incEntry ? lexicon.getDimension(incEntry.controlDimension) : undefined;
    const isExclusive = incDim?.exclusiveInScope ?? Boolean(incEntry?.exclusiveInScope);

    // 1. Check exact match (same entry + same scope)
    const exactMatch = config.parameters.find(
      (p) => p.entryId === inc.entryId && p.scopeId === inc.scopeId,
    );
    if (exactMatch) {
      if (exactMatch.intensity === inc.intensity && exactMatch.polarity === inc.polarity) {
        unchanged.push(inc);
      } else if (exactMatch.locked) {
        skippedLocked.push({
          incoming: inc,
          lockedParam: exactMatch,
          reason: '已有同词条已锁定，保留当前强度/极性',
        });
      } else {
        overridden.push({
          ...inc,
          replacedParam: exactMatch,
          reason: '更新同词条强度/极性',
        });
      }
      continue;
    }

    // 2. Check exclusive dimension collision in same scope
    if (isExclusive && incEntry && inc.polarity === 'positive') {
      const dimConflict = config.parameters.find((p) => {
        if (p.scopeId !== inc.scopeId || p.polarity !== 'positive') return false;
        const e = lexicon.getEntry(p.entryId);
        return e?.controlDimension === incEntry.controlDimension;
      });
      if (dimConflict) {
        if (dimConflict.locked) {
          skippedLocked.push({
            incoming: inc,
            lockedParam: dimConflict,
            reason: `同作用域单选维度「${incDim?.name.zh ?? incEntry.controlDimension}」已锁定`,
          });
        } else if (options.mode === 'replace_module' || options.mode === 'replace_all') {
          overridden.push({
            ...inc,
            replacedParam: dimConflict,
            reason: `覆盖同维度「${incDim?.name.zh ?? incEntry.controlDimension}」`,
          });
        } else {
          // Overlay mode: still adds so user sees transparent rules engine guidance or can switch to replace_module
          added.push(inc);
        }
        continue;
      }
    }

    added.push(inc);
  }

  const mediumChange =
    options.applyMediaHints &&
    preset.primaryMediumHint &&
    preset.primaryMediumHint !== config.primaryMedium
      ? { from: config.primaryMedium, to: preset.primaryMediumHint }
      : undefined;

  return {
    presetId: preset.id,
    presetTitle: preset.title,
    mode: options.mode,
    added,
    overridden,
    skippedLocked,
    unchanged,
    mediumChange,
  };
}

function makePresetUid(entryId: string, scopeId: string, existing: SelectedParameter[]): string {
  const base = `${entryId}@${scopeId}`;
  if (!existing.some((p) => p.uid === base)) return base;
  let i = 2;
  while (existing.some((p) => p.uid === `${base}#${i}`)) i++;
  return `${base}#${i}`;
}

/**
 * Pure function applying a ModularPreset onto PromptConfig while strictly preserving locked parameters
 * and tagging provenance (`source: 'preset'`).
 */
export function applyModularPresetToConfig(
  config: PromptConfig,
  preset: ModularPreset,
  options: PresetApplyOptions,
  lexicon: LexiconRegistry,
): { nextConfig: PromptConfig; diff: PresetDiffPreview } {
  const diff = computePresetDiff(config, preset, options, lexicon);
  const now = Date.now();

  let baseParams: SelectedParameter[];
  if (options.mode === 'replace_all') {
    // Keep ALL locked parameters untouched even on full replacement!
    baseParams = config.parameters.filter((p) => p.locked);
  } else {
    const replacedUids = new Set(
      diff.overridden.map((o) => o.replacedParam?.uid).filter((u): u is string => Boolean(u)),
    );
    baseParams = config.parameters.filter((p) => !replacedUids.has(p.uid));
  }

  const nextParams: SelectedParameter[] = [...baseParams];
  const toInsert = [...diff.added, ...diff.overridden];

  for (const item of toInsert) {
    // Double-check against locked entries in replace_all
    const lockedExact = nextParams.find(
      (p) => p.locked && p.entryId === item.entryId && p.scopeId === item.scopeId,
    );
    if (lockedExact) continue;

    nextParams.push({
      uid: makePresetUid(item.entryId, item.scopeId, nextParams),
      entryId: item.entryId,
      scopeId: item.scopeId,
      intensity: item.intensity,
      polarity: item.polarity,
      locked: false,
      source: 'preset',
      sourcePresetId: preset.id,
      sourceLabel: preset.title,
      addedAt: now,
    });
  }

  const nextMedium =
    options.applyMediaHints && preset.primaryMediumHint
      ? preset.primaryMediumHint
      : config.primaryMedium;

  const nextAux =
    options.applyMediaHints && preset.auxiliaryMediaHint
      ? options.mode === 'replace_all'
        ? [...preset.auxiliaryMediaHint]
        : [
            ...config.auxiliaryMedia,
            ...preset.auxiliaryMediaHint.filter(
              (a) =>
                !config.auxiliaryMedia.some(
                  (cur) => cur.medium === a.medium && cur.scopeId === a.scopeId,
                ),
            ),
          ]
      : config.auxiliaryMedia;

  const nextContent =
    options.applyContentHints && preset.contentHint
      ? {
          subject: config.content.subject || preset.contentHint.subject || '',
          action: config.content.action || preset.contentHint.action || '',
          environment: config.content.environment || preset.contentHint.environment || '',
          additional: config.content.additional,
          negativeFreeText:
            config.content.negativeFreeText.length > 0
              ? config.content.negativeFreeText
              : [...(preset.contentHint.negativeFreeText ?? [])],
        }
      : config.content;

  return {
    nextConfig: {
      ...config,
      primaryMedium: nextMedium,
      auxiliaryMedia: nextAux,
      content: nextContent,
      parameters: nextParams,
      updatedAt: now,
    },
    diff,
  };
}

/**
 * Saves a subset (or all) of current config parameters as a user-owned ModularPreset.
 */
export function createUserModularPreset(input: {
  title: string;
  subtitle?: string;
  domain: ModularPresetDomain;
  parameters: SelectedParameter[];
  defaultTargetScope?: BuiltinScopeId;
  primaryMediumHint?: PromptConfig['primaryMedium'];
}): ModularPreset {
  const safeTitle = input.title.trim() || '自定义模块预设';
  return {
    id: `mp_user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: safeTitle,
    subtitle:
      input.subtitle?.trim() ||
      `包含 ${input.parameters.length} 项参数（${PRESET_DOMAIN_META[input.domain].zh}）`,
    domain: input.domain,
    tags: ['自定义', PRESET_DOMAIN_META[input.domain].zh],
    builtIn: false,
    supportsLocalScope: input.domain !== 'full' && input.domain !== 'composition',
    defaultTargetScope: input.defaultTargetScope ?? 'global',
    primaryMediumHint: input.domain === 'full' ? input.primaryMediumHint : undefined,
    parameters: input.parameters.map((p) => ({
      entryId: p.entryId,
      scopeId: p.scopeId,
      intensity: p.intensity,
      polarity: p.polarity,
    })),
    createdAt: Date.now(),
  };
}
