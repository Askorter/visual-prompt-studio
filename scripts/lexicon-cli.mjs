#!/usr/bin/env node
/**
 * Visual Prompt Studio — Local Lexicon & Agent CLI Tool
 *
 * Usage:
 *   npm run lexicon -- stats
 *   npm run lexicon -- list-dims [layer] [--json]
 *   npm run lexicon -- show-dim <dimensionId> [--json]
 *   npm run lexicon -- find <keyword> [--json]
 *   npm run lexicon -- validate
 *   npm run lexicon -- build-config [--input spec.json] [--out out.vps.json] [--format structured] [--lang bilingual]
 *   npm run lexicon -- export-csv [output.csv]
 *   npm run lexicon -- export-flat [output.json]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const LEXICON_DIR = path.join(ROOT_DIR, 'data', 'lexicon');

const MODULE_FILES = [
  'l1_subject_character.json',
  'l1_garment_action_env.json',
  'l2_art_direction.json',
  'l3_form_structure.json',
  'l4_media_techniques.json',
  'l4_materials_surfaces.json',
  'l5_lighting_color.json',
  'l5_composition_camera_output.json',
  'l6_composites.json',
];

function loadAllLexiconJson() {
  const categoriesData = JSON.parse(
    fs.readFileSync(path.join(LEXICON_DIR, 'categories.json'), 'utf8'),
  );
  const categories = categoriesData.categories ?? [];

  const modules = MODULE_FILES.map((fileName) => {
    const filePath = path.join(LEXICON_DIR, fileName);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return { fileName, filePath, data };
  });

  const dimensions = [];
  const entries = [];

  for (const mod of modules) {
    for (const dim of mod.data.dimensions ?? []) {
      const dimMeta = {
        ...dim,
        _file: mod.fileName,
        entryCount: (dim.entries ?? []).length,
      };
      delete dimMeta.entries;
      dimensions.push(dimMeta);

      const defaultGran = dim.granularity ?? (dim.type === 'C' ? 'composite' : 'atomic');
      const defaultTier = dim.tier ?? (dim.type === 'C' ? 'quick' : 'pro');

      for (const seed of dim.entries ?? []) {
        entries.push({
          ...seed,
          _file: mod.fileName,
          layer: dim.layer,
          categoryId: dim.categoryId,
          controlDimension: dim.id,
          dimensionNameZh: dim.name?.zh ?? dim.id,
          dimensionType: dim.type,
          granularity: seed.granularity ?? defaultGran,
          tier: seed.tier ?? defaultTier,
          applicableMedia: seed.applicableMedia ?? dim.applicableMedia ?? 'all',
          defaultScope: seed.defaultScope ?? dim.defaultScope ?? 'global',
          reviewStatus: seed.reviewStatus ?? 'pending_review',
        });
      }
    }
  }

  return { categories, modules, dimensions, entries };
}

function cmdStats() {
  const { categories, modules, dimensions, entries } = loadAllLexiconJson();
  const byLayer = {};
  const byGran = {};
  const byStatus = {};

  for (const e of entries) {
    byLayer[e.layer] = (byLayer[e.layer] ?? 0) + 1;
    byGran[e.granularity] = (byGran[e.granularity] ?? 0) + 1;
    byStatus[e.reviewStatus] = (byStatus[e.reviewStatus] ?? 0) + 1;
  }

  console.log('\nVisual Prompt Studio · Pure JSON Lexicon Stats');
  console.log('==============================================');
  console.log(`Directory  : data/lexicon/ (${modules.length} module files + categories.json)`);
  console.log(`Categories : ${categories.length}`);
  console.log(`Dimensions : ${dimensions.length}`);
  console.log(`Entries    : ${entries.length}`);
  console.log('\nBy File:');
  for (const m of modules) {
    const dimCount = m.data.dimensions.length;
    const entryCount = m.data.dimensions.reduce((sum, d) => sum + d.entries.length, 0);
    console.log(
      `  - ${m.fileName.padEnd(36)} ${String(dimCount).padStart(3)} dims | ${String(entryCount).padStart(4)} entries`,
    );
  }
  console.log('\nBy Layer       :', byLayer);
  console.log('By Granularity :', byGran);
  console.log('By ReviewStatus:', byStatus);
  console.log('');
}

function cmdListDims(args) {
  const asJson = args.includes('--json');
  const layerFilter = args.find((a) => !a.startsWith('--'));
  const { dimensions } = loadAllLexiconJson();

  const filtered = layerFilter
    ? dimensions.filter((d) => d.layer === layerFilter || d.categoryId === layerFilter)
    : dimensions;

  if (asJson) {
    console.log(
      JSON.stringify(
        filtered.map((d) => ({
          id: d.id,
          zh: d.name?.zh,
          en: d.name?.en,
          layer: d.layer,
          categoryId: d.categoryId,
          type: d.type,
          defaultScope: d.defaultScope ?? 'global',
          applicableMedia: d.applicableMedia ?? 'all',
          entryCount: d.entryCount,
        })),
        null,
        2,
      ),
    );
    return;
  }

  console.log(`\nDimensions (${filtered.length}${layerFilter ? `, filter: ${layerFilter}` : ''}):\n`);
  let curLayer = '';
  for (const d of filtered) {
    if (d.layer !== curLayer) {
      curLayer = d.layer;
      console.log(`=== ${curLayer} ===`);
    }
    const media = Array.isArray(d.applicableMedia) ? d.applicableMedia.join(',') : 'all';
    console.log(
      `  [${d.type}] ${d.id.padEnd(28)} ${String(d.name?.zh ?? '').padEnd(14)} (${d.entryCount} items | @${d.defaultScope ?? 'global'} | media:${media})`,
    );
  }
  console.log('');
}

function cmdShowDim(args) {
  const asJson = args.includes('--json');
  const dimId = args.find((a) => !a.startsWith('--'));
  if (!dimId) {
    console.error('Usage: npm run lexicon -- show-dim <dimensionId> [--json]');
    process.exit(1);
  }
  const { dimensions, entries } = loadAllLexiconJson();
  const dim = dimensions.find((d) => d.id === dimId);
  if (!dim) {
    const similar = dimensions
      .filter((d) => d.id.includes(dimId) || (d.name?.zh ?? '').includes(dimId))
      .slice(0, 8)
      .map((d) => d.id);
    console.error(`Unknown dimension "${dimId}".${similar.length ? ` Did you mean: ${similar.join(', ')}` : ''}`);
    process.exit(1);
  }

  const dimEntries = entries.filter((e) => e.controlDimension === dimId);
  if (asJson) {
    console.log(
      JSON.stringify(
        {
          dimension: dim,
          entries: dimEntries.map((e) => ({
            id: e.id,
            zh: e.zh,
            en: e.en,
            granularity: e.granularity,
            defaultScope: e.defaultScope,
            applicableMedia: e.applicableMedia,
            aliases: e.aliases ?? [],
            composedOf: e.composedOf,
            concept: e.concept,
            visualEffect: e.visualEffect,
          })),
        },
        null,
        2,
      ),
    );
    return;
  }

  console.log(`\nDimension: ${dim.id} — ${dim.name?.zh} (${dim.name?.en}) [${dim.type}]`);
  console.log(`File: data/lexicon/${dim._file} | Layer: ${dim.layer} | Default Scope: @${dim.defaultScope ?? 'global'}`);
  if (dim.description) console.log(`Desc: ${dim.description}`);
  console.log(`\nEntries (${dimEntries.length}):\n`);
  for (const e of dimEntries) {
    console.log(`  - ${e.id} | ${e.zh} (${e.en}) [${e.granularity}]`);
    if (e.concept) console.log(`      概念: ${e.concept}`);
    if (e.visualEffect) console.log(`      效果: ${e.visualEffect}`);
    if (e.composedOf?.length) console.log(`      组成: ${e.composedOf.join(', ')}`);
  }
  console.log('');
}

function cmdFind(args) {
  const asJson = args.includes('--json');
  const keyword = args.filter((a) => !a.startsWith('--')).join(' ').trim();
  if (!keyword) {
    console.error('Usage: npm run lexicon -- find <keyword> [--json]');
    process.exit(1);
  }
  const { entries } = loadAllLexiconJson();
  const tokens = keyword.toLowerCase().split(/\s+/).filter(Boolean);

  const hits = entries.filter((e) => {
    const hay = [
      e.id,
      e.zh,
      e.en,
      e.promptZh ?? '',
      e.promptEn ?? '',
      e.controlDimension,
      e.dimensionNameZh,
      e.concept ?? '',
      ...(e.aliases ?? []),
      ...(e.tags ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });

  if (asJson) {
    console.log(
      JSON.stringify(
        hits.slice(0, 40).map((h) => ({
          id: h.id,
          zh: h.zh,
          en: h.en,
          layer: h.layer,
          controlDimension: h.controlDimension,
          dimensionType: h.dimensionType,
          granularity: h.granularity,
          defaultScope: h.defaultScope,
          applicableMedia: h.applicableMedia,
          aliases: h.aliases ?? [],
          composedOf: h.composedOf,
          concept: h.concept,
          visualEffect: h.visualEffect,
          file: `data/lexicon/${h._file}`,
        })),
        null,
        2,
      ),
    );
    return;
  }

  console.log(`\nFound ${hits.length} match(es) for "${keyword}":\n`);
  for (const h of hits.slice(0, 40)) {
    const media = Array.isArray(h.applicableMedia) ? h.applicableMedia.join(',') : 'all';
    console.log(`  [${h.dimensionType}/${h.granularity}] ${h.id}  —  ${h.zh} (${h.en})`);
    console.log(
      `      file: data/lexicon/${h._file} | dim: ${h.controlDimension} | media: ${media} | scope: @${h.defaultScope}`,
    );
    if (h.concept) console.log(`      concept: ${h.concept}`);
    if (h.aliases?.length) console.log(`      aliases: ${h.aliases.join(', ')}`);
    if (h.composedOf?.length) console.log(`      composedOf: ${h.composedOf.join(', ')}`);
    if (h.secondaryCategoryIds?.length)
      console.log(`      secondaryCategories: ${h.secondaryCategoryIds.join(', ')}`);
  }
  if (hits.length > 40) {
    console.log(`\n  ... and ${hits.length - 40} more matches.`);
  }
  console.log('');
}

function cmdValidate() {
  const { categories, dimensions, entries } = loadAllLexiconJson();
  const errors = [];

  const catIds = new Set();
  for (const c of categories) {
    if (catIds.has(c.id)) errors.push(`Duplicate category id: ${c.id}`);
    catIds.add(c.id);
  }

  const dimIds = new Set();
  for (const d of dimensions) {
    if (dimIds.has(d.id)) errors.push(`Duplicate dimension id: ${d.id} (${d._file})`);
    dimIds.add(d.id);
    if (!catIds.has(d.categoryId)) {
      errors.push(`Dimension "${d.id}" (${d._file}) references missing categoryId "${d.categoryId}"`);
    }
  }

  const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const entryIds = new Set();
  for (const e of entries) {
    if (!slugRe.test(e.id)) {
      errors.push(`Invalid kebab-case entry id "${e.id}" (${e._file})`);
    }
    if (entryIds.has(e.id)) {
      errors.push(`Duplicate entry id "${e.id}" (${e._file})`);
    }
    entryIds.add(e.id);
    for (const sec of e.secondaryCategoryIds ?? []) {
      if (!catIds.has(sec)) {
        errors.push(`Entry "${e.id}" references unknown secondaryCategoryId "${sec}"`);
      }
    }
  }

  for (const e of entries) {
    if (e.parentEntryId && !entryIds.has(e.parentEntryId)) {
      errors.push(`Entry "${e.id}" references unknown parentEntryId "${e.parentEntryId}"`);
    }
    for (const id of e.composedOf ?? []) {
      if (!entryIds.has(id)) errors.push(`Entry "${e.id}" composedOf references unknown "${id}"`);
    }
    for (const id of e.typicalAssociations ?? []) {
      if (!entryIds.has(id))
        errors.push(`Entry "${e.id}" typicalAssociations references unknown "${id}"`);
    }
    for (const dimId of e.occupiesDimensions ?? []) {
      if (!dimIds.has(dimId))
        errors.push(`Entry "${e.id}" occupiesDimensions references unknown "${dimId}"`);
    }
    const rel = e.relations ?? {};
    for (const id of [
      ...(rel.requires ?? []),
      ...(rel.conflictsWith ?? []),
      ...(rel.overlapsWith ?? []),
      ...(rel.related ?? []),
    ]) {
      if (!entryIds.has(id)) errors.push(`Entry "${e.id}" relations references unknown "${id}"`);
    }
  }

  if (errors.length > 0) {
    console.error(`\nValidation FAILED with ${errors.length} error(s):`);
    for (const err of errors) console.error('  ✗', err);
    process.exit(1);
  }

  console.log(
    `\n✓ Lexicon JSON validation passed (${categories.length} categories, ${dimensions.length} dimensions, ${entries.length} entries, 0 errors).\n`,
  );
}

function getFlagValue(args, flag) {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

async function cmdBuildConfig(args) {
  const inputPath = getFlagValue(args, '--input');
  const outPath = getFlagValue(args, '--out');
  const format = getFlagValue(args, '--format') ?? 'structured';
  const language = getFlagValue(args, '--lang') ?? 'bilingual';
  const asJson = args.includes('--json');

  let rawJson = '';
  if (inputPath) {
    rawJson = fs.readFileSync(path.resolve(ROOT_DIR, inputPath), 'utf8');
  } else {
    rawJson = fs.readFileSync(0, 'utf8');
  }

  if (!rawJson.trim()) {
    console.error(
      'Usage: npm run lexicon -- build-config --input spec.json [--out out.vps.json] [--format structured|keywords|natural|json] [--lang zh|en|bilingual|zh_subject_en_terms]',
    );
    process.exit(1);
  }

  let spec;
  try {
    spec = JSON.parse(rawJson);
  } catch (err) {
    console.error('Invalid JSON input:', err.message);
    process.exit(1);
  }

  // Load real project domain, lexicon, rules engine, compiler & serializer via Vite SSR loader
  const { createServer } = await import('vite');
  const srv = await createServer({
    root: ROOT_DIR,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const domain = await srv.ssrLoadModule('/src/domain/index.ts');
    const lexiconMod = await srv.ssrLoadModule('/src/lexicon/index.ts');
    const engine = await srv.ssrLoadModule('/src/engine/index.ts');
    const storage = await srv.ssrLoadModule('/src/storage/serialization.ts');

    const lexicon = lexiconMod.defaultLexicon;
    const baseConfig = domain.createEmptyPromptConfig(spec.name || 'Agent 视觉方案');

    // Add optional custom scopes
    const scopes = [...baseConfig.scopes];
    for (const cs of spec.customScopes ?? []) {
      scopes.push(
        domain.createCustomScopeNode(scopes, {
          zh: cs.zh,
          en: cs.en || cs.zh,
          parentId: cs.parentId || 'global',
        }),
      );
    }

    const unknownIds = [];
    const parameters = [];
    const now = Date.now();
    for (let i = 0; i < (spec.parameters ?? []).length; i++) {
      const p = spec.parameters[i];
      const entry = lexicon.getEntry(p.entryId);
      if (!entry) {
        unknownIds.push(p.entryId);
        continue;
      }
      const scopeId = p.scopeId || entry.defaultScope;
      parameters.push({
        uid: `${entry.id}@${scopeId}${parameters.some((x) => x.uid === `${entry.id}@${scopeId}`) ? `#${i + 1}` : ''}`,
        entryId: entry.id,
        scopeId,
        intensity: p.intensity || 'normal',
        polarity: p.polarity || 'positive',
        locked: Boolean(p.locked),
        source: 'user',
        customValue: p.customValue,
        addedAt: now + i,
      });
    }

    if (unknownIds.length > 0) {
      console.error(`\n✗ Unknown lexicon entry ID(s): ${unknownIds.join(', ')}`);
      console.error('  Tip: Use "npm run lexicon -- find <keyword>" to verify canonical IDs before building config.\n');
      process.exit(1);
    }

    const config = {
      ...baseConfig,
      primaryMedium: spec.primaryMedium || 'unrestricted',
      auxiliaryMedia: Array.isArray(spec.auxiliaryMedia) ? spec.auxiliaryMedia : [],
      scopes,
      content: {
        subject: spec.content?.subject ?? '',
        action: spec.content?.action ?? '',
        environment: spec.content?.environment ?? '',
        additional: spec.content?.additional ?? '',
        negativeFreeText: Array.isArray(spec.content?.negativeFreeText)
          ? spec.content.negativeFreeText
          : [],
      },
      parameters,
      constraintMode: spec.constraintMode || 'guided',
      updatedAt: now,
    };

    const validation = engine.validatePromptConfig(config, lexicon);
    const compiled = engine.compilePrompt(config, lexicon, {
      format,
      language,
      includeWeights: true,
    });
    const envelopeJson = storage.exportConfigToJson(config);

    if (outPath) {
      const resolvedOut = path.resolve(ROOT_DIR, outPath);
      fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
      fs.writeFileSync(resolvedOut, envelopeJson + '\n', 'utf8');
    }

    if (asJson) {
      console.log(
        JSON.stringify(
          {
            outPath: outPath ? path.relative(ROOT_DIR, path.resolve(ROOT_DIR, outPath)) : null,
            validation: {
              counts: validation.counts,
              diagnostics: validation.diagnostics.map((d) => ({
                severity: d.severity,
                kind: d.kind,
                title: d.title,
                message: d.message,
              })),
            },
            compiled: {
              format: compiled.format,
              language: compiled.language,
              text: compiled.text,
              positiveText: compiled.positiveText,
              negativeText: compiled.negativeText,
            },
            envelope: JSON.parse(envelopeJson),
          },
          null,
          2,
        ),
      );
      return;
    }

    console.log('\n=== Visual Prompt Studio · Validation & Compile ===');
    console.log(
      `Parameters: ${parameters.length} | Errors: ${validation.counts.error} | Warnings: ${validation.counts.warning} | Infos: ${validation.counts.info}`,
    );
    if (validation.diagnostics.length > 0) {
      console.log('\nDiagnostics:');
      for (const d of validation.diagnostics) {
        console.log(`  [${d.severity.toUpperCase()}] ${d.title} — ${d.message}`);
      }
    }
    console.log(`\nCompiled (${format} / ${language}):\n`);
    console.log(compiled.text || '(empty)');
    if (outPath) {
      console.log(`\n✓ Saved importable .vps.json to ${path.relative(ROOT_DIR, path.resolve(ROOT_DIR, outPath))}`);
    }
    console.log('');
  } finally {
    await srv.close();
  }
}

function csvEscape(v) {
  const s = String(v ?? '');
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function cmdExportCsv(outArg) {
  const { entries } = loadAllLexiconJson();
  const targetPath = path.resolve(ROOT_DIR, outArg || 'data/lexicon-export.csv');
  const header = [
    'id',
    'zh',
    'en',
    'layer',
    'categoryId',
    'controlDimension',
    'dimensionType',
    'granularity',
    'tier',
    'defaultScope',
    'applicableMedia',
    'aliases',
    'composedOf',
    'reviewStatus',
    'file',
  ];
  const lines = [header.join(',')];
  for (const e of entries) {
    lines.push(
      [
        e.id,
        e.zh,
        e.en,
        e.layer,
        e.categoryId,
        e.controlDimension,
        e.dimensionType,
        e.granularity,
        e.tier,
        e.defaultScope,
        Array.isArray(e.applicableMedia) ? e.applicableMedia.join('|') : 'all',
        (e.aliases ?? []).join('|'),
        (e.composedOf ?? []).join('|'),
        e.reviewStatus,
        e._file,
      ]
        .map(csvEscape)
        .join(','),
    );
  }
  fs.writeFileSync(targetPath, '\uFEFF' + lines.join('\n') + '\n', 'utf8');
  console.log(`✓ Exported ${entries.length} entries to ${path.relative(ROOT_DIR, targetPath)}`);
}

function cmdExportFlat(outArg) {
  const { categories, dimensions, entries } = loadAllLexiconJson();
  const targetPath = path.resolve(ROOT_DIR, outArg || 'data/lexicon-flat.json');
  fs.writeFileSync(
    targetPath,
    JSON.stringify({ version: '2.0.0', categories, dimensions, entries }, null, 2) + '\n',
    'utf8',
  );
  console.log(
    `✓ Exported flat JSON (${entries.length} entries) to ${path.relative(ROOT_DIR, targetPath)}`,
  );
}

const [, , cmd, ...rest] = process.argv;
switch (cmd) {
  case 'stats':
    cmdStats();
    break;
  case 'list-dims':
    cmdListDims(rest);
    break;
  case 'show-dim':
    cmdShowDim(rest);
    break;
  case 'find':
    cmdFind(rest);
    break;
  case 'validate':
    cmdValidate();
    break;
  case 'build-config':
    await cmdBuildConfig(rest);
    break;
  case 'export-csv':
    cmdExportCsv(rest[0]);
    break;
  case 'export-flat':
    cmdExportFlat(rest[0]);
    break;
  default:
    console.log(`Visual Prompt Studio — Lexicon & Agent CLI
Commands:
  npm run lexicon -- stats                            Show category/dimension/entry statistics
  npm run lexicon -- list-dims [layer] [--json]       List control dimensions (optionally filtered by layer)
  npm run lexicon -- show-dim <dimId> [--json]        Inspect all entries and explanations in one dimension
  npm run lexicon -- find <keyword> [--json]          Search entries across all JSON files
  npm run lexicon -- validate                         Validate JSON schema & referential integrity
  npm run lexicon -- build-config [--input f] [--out out.vps.json] [--format structured] [--lang bilingual]
                                                      Validate & compile an Agent-selected config via the real engine
  npm run lexicon -- export-csv [path]                Export all entries to Excel-ready UTF-8 CSV
  npm run lexicon -- export-flat [path]               Export single flattened JSON file`);
}
