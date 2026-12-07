#!/usr/bin/env node
/**
 * Visual Prompt Studio — Local Lexicon CLI Tool (Zero external dependencies)
 *
 * Usage:
 *   npm run lexicon -- stats
 *   npm run lexicon -- find <keyword>
 *   npm run lexicon -- validate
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
    console.log(`  - ${m.fileName.padEnd(36)} ${String(dimCount).padStart(3)} dims | ${String(entryCount).padStart(4)} entries`);
  }
  console.log('\nBy Layer       :', byLayer);
  console.log('By Granularity :', byGran);
  console.log('By ReviewStatus:', byStatus);
  console.log('');
}

function cmdFind(keyword) {
  if (!keyword) {
    console.error('Usage: npm run lexicon -- find <keyword>');
    process.exit(1);
  }
  const { entries } = loadAllLexiconJson();
  const q = keyword.trim().toLowerCase();

  const hits = entries.filter((e) => {
    const hay = [
      e.id,
      e.zh,
      e.en,
      e.promptZh ?? '',
      e.promptEn ?? '',
      e.controlDimension,
      e.dimensionNameZh,
      ...(e.aliases ?? []),
      ...(e.tags ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  console.log(`\nFound ${hits.length} match(es) for "${keyword}":\n`);
  for (const h of hits.slice(0, 40)) {
    const media = Array.isArray(h.applicableMedia) ? h.applicableMedia.join(',') : 'all';
    console.log(`  [${h.dimensionType}/${h.granularity}] ${h.id}  —  ${h.zh} (${h.en})`);
    console.log(`      file: data/lexicon/${h._file} | dim: ${h.controlDimension} | media: ${media} | scope: @${h.defaultScope}`);
    if (h.aliases?.length) console.log(`      aliases: ${h.aliases.join(', ')}`);
    if (h.composedOf?.length) console.log(`      composedOf: ${h.composedOf.join(', ')}`);
    if (h.secondaryCategoryIds?.length) console.log(`      secondaryCategories: ${h.secondaryCategoryIds.join(', ')}`);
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
      if (!entryIds.has(id)) errors.push(`Entry "${e.id}" typicalAssociations references unknown "${id}"`);
    }
    for (const dimId of e.occupiesDimensions ?? []) {
      if (!dimIds.has(dimId)) errors.push(`Entry "${e.id}" occupiesDimensions references unknown "${dimId}"`);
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
  // UTF-8 BOM for seamless Excel Chinese rendering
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
  console.log(`✓ Exported flat JSON (${entries.length} entries) to ${path.relative(ROOT_DIR, targetPath)}`);
}

const [, , cmd, ...rest] = process.argv;
switch (cmd) {
  case 'stats':
    cmdStats();
    break;
  case 'find':
    cmdFind(rest.join(' '));
    break;
  case 'validate':
    cmdValidate();
    break;
  case 'export-csv':
    cmdExportCsv(rest[0]);
    break;
  case 'export-flat':
    cmdExportFlat(rest[0]);
    break;
  default:
    console.log(`Visual Prompt Studio — Lexicon CLI
Commands:
  npm run lexicon -- stats                  Show category/dimension/entry statistics
  npm run lexicon -- find <keyword>         Search entries across all JSON files
  npm run lexicon -- validate               Validate JSON schema & referential integrity
  npm run lexicon -- export-csv [path]      Export all entries to Excel-ready UTF-8 CSV
  npm run lexicon -- export-flat [path]     Export single flattened JSON file`);
}
