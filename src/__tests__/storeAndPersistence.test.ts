import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createDefaultScopeTree, createEmptyPromptConfig, LEXICON_VERSION, SCHEMA_VERSION } from '../domain';
import { BUILTIN_PRESETS, defaultLexicon } from '../lexicon';
import { compilePrompt } from '../engine';
import { createStudioStorage, exportConfigToJson, importConfigFromJson } from '../storage';
import { createStudioStore } from '../store';

describe('Acceptance Scenario 9: Serialization, Legacy Migration, IndexedDB Persistence, Unpack & Undo/Redo', () => {
  it('round-trips complete config through JSON export/import with schemaVersion & lexiconVersion and identical compile output', () => {
    const original = BUILTIN_PRESETS[0]!.buildConfig();
    const json = exportConfigToJson(original);
    const envelope = JSON.parse(json);

    expect(envelope.kind).toBe('visual-prompt-studio-config');
    expect(envelope.schemaVersion).toBe(SCHEMA_VERSION);
    expect(envelope.lexiconVersion).toBe(LEXICON_VERSION);

    const imported = importConfigFromJson(json);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;

    expect(imported.config).toEqual(original);

    const compileBefore = compilePrompt(original, defaultLexicon, {
      format: 'natural',
      language: 'bilingual',
    });
    const compileAfter = compilePrompt(imported.config, defaultLexicon, {
      format: 'natural',
      language: 'bilingual',
    });
    expect(compileAfter.text).toBe(compileBefore.text);
  });

  it('automatically migrates legacy v1.0 saved JSON configs to v2.0 canonical IDs', () => {
    const legacyEnvelope = {
      kind: 'visual-prompt-studio-config',
      schemaVersion: '1.0.0',
      lexiconVersion: '1.0.0',
      exportedAt: '2026-01-01T00:00:00.000Z',
      config: {
        id: 'legacy_cfg_1',
        name: '旧版陶瓷人像',
        schemaVersion: '1.0.0',
        lexiconVersion: '1.0.0',
        primaryMedium: 'mixed_media',
        auxiliaryMedia: [{ medium: 'cg_3d', scopeId: 'subject' }],
        scopes: createDefaultScopeTree().filter((s) => s.id !== 'hair'),
        content: {
          subject: '古典雕塑人物',
          action: '',
          environment: '',
          additional: '',
          negativeFreeText: [],
        },
        parameters: [
          {
            uid: 'glazed-ceramic@skin',
            entryId: 'glazed-ceramic',
            scopeId: 'skin',
            intensity: 'strong',
            polarity: 'positive',
            locked: false,
            addedAt: 1,
          },
          {
            uid: 'linen-fabric@outfit',
            entryId: 'linen-fabric',
            scopeId: 'outfit',
            intensity: 'normal',
            polarity: 'positive',
            locked: false,
            addedAt: 2,
          },
        ],
        constraintMode: 'guided',
        updatedAt: 1000,
      },
    };

    const res = importConfigFromJson(JSON.stringify(legacyEnvelope));
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.config.schemaVersion).toBe(SCHEMA_VERSION);
    expect(res.config.lexiconVersion).toBe(LEXICON_VERSION);
    expect(res.config.scopes.some((s) => s.id === 'hair')).toBe(true);
    expect(res.config.parameters.map((p) => p.entryId)).toEqual(['comp-glazed-ceramic', 'mat-linen']);
    expect(res.warnings.some((w) => w.includes('兼容迁移'))).toBe(true);
  });

  it('rejects malformed JSON cleanly during import', () => {
    const badSyntax = importConfigFromJson('{broken json');
    expect(badSyntax.ok).toBe(false);

    const badSchema = importConfigFromJson(JSON.stringify({ kind: 'wrong', foo: 123 }));
    expect(badSchema.ok).toBe(false);
  });

  it('persists active config and history snapshots to IndexedDB and restores exact state after reload', async () => {
    const testDbName = `vps-test-db-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const storage1 = createStudioStorage(testDbName);
    const store1 = createStudioStore(defaultLexicon, storage1);

    store1.getState().loadPreset('preset-cross-media-ceramic');
    store1.getState().addCustomScope('左臂义肢', 'left prosthetic arm', 'body');
    const customScope = store1.getState().config.scopes.find((s) => !s.builtIn)!;
    expect(customScope).toBeDefined();

    store1.getState().addEntryAtScope('comp-brushed-metal', customScope.id, 'positive');
    await store1.getState().saveSnapshotToHistory('测试持久化快照');

    const configBeforeReload = structuredClone(store1.getState().config);
    const compiledBefore = compilePrompt(configBeforeReload, defaultLexicon, {
      format: 'structured',
      language: 'zh',
    });

    await storage1.saveActiveConfig(configBeforeReload);

    const storage2 = createStudioStorage(testDbName);
    const store2 = createStudioStore(defaultLexicon, storage2);
    await store2.getState().hydrateFromStorage();

    expect(store2.getState().hydrated).toBe(true);
    expect(store2.getState().config).toEqual(configBeforeReload);
    expect(store2.getState().historyRecords).toHaveLength(1);
    expect(store2.getState().historyRecords[0]?.name).toBe('测试持久化快照');

    const compiledAfter = compilePrompt(store2.getState().config, defaultLexicon, {
      format: 'structured',
      language: 'zh',
    });
    expect(compiledAfter.text).toBe(compiledBefore.text);
  });

  it('supports 1-click composite unpacking into atomic parameters with full undo/redo support', () => {
    const storage = createStudioStorage(`vps-unpack-db-${Date.now()}`);
    const store = createStudioStore(defaultLexicon, storage);

    store.getState().addEntryAtScope('comp-glazed-ceramic', 'skin', 'positive');
    expect(store.getState().config.parameters).toHaveLength(1);

    const uid = store.getState().config.parameters[0]!.uid;
    expect(store.getState().unpackComposite(uid)).toBe(true);

    // Unpacked into mat-earthenware + coat-glazing + gloss-high at 'skin' scope
    const entryIds = store.getState().config.parameters.map((p) => p.entryId);
    expect(entryIds).toEqual(['mat-earthenware', 'coat-glazing', 'gloss-high']);
    expect(store.getState().config.parameters.every((p) => p.scopeId === 'skin')).toBe(true);

    // Single undo collapses back to comp-glazed-ceramic
    store.getState().undo();
    expect(store.getState().config.parameters).toHaveLength(1);
    expect(store.getState().config.parameters[0]?.entryId).toBe('comp-glazed-ceramic');
  });

  it('supports config-level undo/redo and keeps output format switching decoupled from config state', () => {
    const storage = createStudioStorage(`vps-undo-db-${Date.now()}`);
    const store = createStudioStore(defaultLexicon, storage);

    store.getState().updateContentSlot('subject', '白色陶瓷雕塑');
    store.getState().toggleEntry('comp-glazed-ceramic');
    expect(store.getState().config.parameters).toHaveLength(1);

    const pastBeforeFormatSwitch = store.getState().past.length;
    const configRefBefore = store.getState().config;
    store.getState().setOutputFormat('natural');
    store.getState().setOutputLanguage('en');
    expect(store.getState().config).toBe(configRefBefore);
    expect(store.getState().past.length).toBe(pastBeforeFormatSwitch);

    store.getState().undo();
    expect(store.getState().config.parameters).toHaveLength(0);
    expect(store.getState().config.content.subject).toBe('白色陶瓷雕塑');

    store.getState().redo();
    expect(store.getState().config.parameters).toHaveLength(1);
    expect(store.getState().config.parameters[0]?.entryId).toBe('comp-glazed-ceramic');
  });

  it('strict mode in store blocks conflicting same-scope parameter while non-destructive medium switch retains all params', () => {
    const storage = createStudioStorage(`vps-strict-db-${Date.now()}`);
    const store = createStudioStore(defaultLexicon, storage);

    store.getState().setConstraintMode('strict');
    expect(store.getState().toggleEntry('scheme-high-key')).toBe(true);
    expect(store.getState().toggleEntry('scheme-low-key')).toBe(false);
    expect(store.getState().config.parameters).toHaveLength(1);

    store.getState().setPrimaryMedium('cg_3d');
    store.getState().addEntryAtScope('mod-hard-surface', 'subject', 'positive');
    expect(store.getState().config.parameters).toHaveLength(2);

    store.getState().setPrimaryMedium('photography');
    expect(store.getState().config.parameters).toHaveLength(2);
    expect(
      store.getState().config.parameters.some((p) => p.entryId === 'mod-hard-surface'),
    ).toBe(true);

    expect(createEmptyPromptConfig().schemaVersion).toBe(SCHEMA_VERSION);
  });
});
