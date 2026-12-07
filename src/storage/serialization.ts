import type { PromptConfig, SerializedConfigEnvelope } from '../domain';
import {
  createDefaultScopeTree,
  LEXICON_VERSION,
  promptConfigSchema,
  SCHEMA_VERSION,
  serializedConfigEnvelopeSchema,
} from '../domain';
import { resolveLegacyEntryId } from '../lexicon/legacyMigration';

export interface ImportResult {
  ok: true;
  config: PromptConfig;
  warnings: string[];
}

export interface ImportError {
  ok: false;
  error: string;
}

function migrateConfigToV2(config: PromptConfig, warnings: string[]): PromptConfig {
  let migratedCount = 0;
  const seenKey = new Set<string>();
  const nextParameters = [];

  for (const param of config.parameters) {
    const { resolvedId, migrated } = resolveLegacyEntryId(param.entryId);
    if (migrated) migratedCount++;
    const dedupeKey = `${resolvedId}::${param.scopeId}::${param.polarity}`;
    if (seenKey.has(dedupeKey)) continue;
    seenKey.add(dedupeKey);
    nextParameters.push({
      ...param,
      entryId: resolvedId,
    });
  }

  // Ensure new built-in 'hair' scope exists when upgrading v1.x configs
  const hasHairScope = config.scopes.some((s) => s.id === 'hair');
  const nextScopes = hasHairScope
    ? config.scopes
    : [
        ...config.scopes,
        {
          id: 'hair',
          name: { zh: '头发', en: 'Hair' },
          parentId: 'character',
          kind: 'hair' as const,
          builtIn: true,
          compileLabel: { zh: '头发', en: 'hair' },
        },
      ];

  if (migratedCount > 0) {
    warnings.push(`已自动将 ${migratedCount} 个旧版词条 ID 兼容迁移至 v2.0 规范词条。`);
  }

  return {
    ...config,
    schemaVersion: SCHEMA_VERSION,
    lexiconVersion: LEXICON_VERSION,
    scopes: nextScopes,
    parameters: nextParameters,
  };
}

export function serializeConfig(config: PromptConfig): SerializedConfigEnvelope {
  return {
    kind: 'visual-prompt-studio-config',
    schemaVersion: config.schemaVersion || SCHEMA_VERSION,
    lexiconVersion: config.lexiconVersion || LEXICON_VERSION,
    exportedAt: new Date().toISOString(),
    config: {
      ...config,
      schemaVersion: config.schemaVersion || SCHEMA_VERSION,
      lexiconVersion: config.lexiconVersion || LEXICON_VERSION,
    },
  };
}

export function exportConfigToJson(config: PromptConfig): string {
  return JSON.stringify(serializeConfig(config), null, 2);
}

export function importConfigFromJson(rawJson: string): ImportResult | ImportError {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'JSON 语法解析失败，请检查文件内容是否完整。' };
  }

  const warnings: string[] = [];

  // 1. Standard envelope format
  const envResult = serializedConfigEnvelopeSchema.safeParse(parsedJson);
  if (envResult.success) {
    const cfg = envResult.data.config;
    if (envResult.data.schemaVersion !== SCHEMA_VERSION) {
      warnings.push(
        `导入配置的 schemaVersion (${envResult.data.schemaVersion}) 与当前版本 (${SCHEMA_VERSION}) 不同，已自动兼容迁移。`,
      );
    }
    if (envResult.data.lexiconVersion !== LEXICON_VERSION) {
      warnings.push(
        `导入配置的 lexiconVersion (${envResult.data.lexiconVersion}) 与当前词库版本 (${LEXICON_VERSION}) 不同。`,
      );
    }
    return { ok: true, config: migrateConfigToV2(cfg, warnings), warnings };
  }

  // 2. Direct PromptConfig fallback
  const directResult = promptConfigSchema.safeParse(parsedJson);
  if (directResult.success) {
    return { ok: true, config: migrateConfigToV2(directResult.data, warnings), warnings };
  }

  // 3. Compiler JSON output (which contains primaryMedium, scopes, content, parameters, schemaVersion, lexiconVersion)
  if (typeof parsedJson === 'object' && parsedJson !== null) {
    const obj = parsedJson as Record<string, unknown>;
    if ('primaryMedium' in obj && 'content' in obj && 'parameters' in obj) {
      const candidate = {
        id: typeof obj.id === 'string' ? obj.id : `imported_${Date.now()}`,
        name: typeof obj.name === 'string' ? obj.name : '从编译 JSON 导入的配置',
        schemaVersion: typeof obj.schemaVersion === 'string' ? obj.schemaVersion : SCHEMA_VERSION,
        lexiconVersion: typeof obj.lexiconVersion === 'string' ? obj.lexiconVersion : LEXICON_VERSION,
        primaryMedium: obj.primaryMedium,
        auxiliaryMedia: Array.isArray(obj.auxiliaryMedia) ? obj.auxiliaryMedia : [],
        scopes: Array.isArray(obj.scopes) && obj.scopes.length > 0 ? obj.scopes : createDefaultScopeTree(),
        content: obj.content,
        parameters: obj.parameters,
        constraintMode: obj.constraintMode ?? 'guided',
        updatedAt: Date.now(),
      };
      const recovered = promptConfigSchema.safeParse(candidate);
      if (recovered.success) {
        warnings.push('已从编译输出 JSON 还原工作台配置。');
        return { ok: true, config: migrateConfigToV2(recovered.data, warnings), warnings };
      }
    }
  }

  const issueMsg = envResult.error.issues
    .slice(0, 3)
    .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
    .join('；');

  return {
    ok: false,
    error: `配置结构校验未通过：${issueMsg}`,
  };
}
