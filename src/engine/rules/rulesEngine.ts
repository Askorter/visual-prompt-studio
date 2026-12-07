import type {
  ConcreteMedium,
  DiagnosticAction,
  LexiconEntry,
  PromptConfig,
  RuleDiagnostic,
  SelectedParameter,
  ValidationReport,
} from '../../domain';
import { getScopeAncestors, getScopeById, isScopeApplicable, MEDIUM_METADATA } from '../../domain';
import type { LexiconRegistry } from '../../lexicon';

function getMediumLabel(medium: string): string {
  return MEDIUM_METADATA.find((m) => m.id === medium)?.name.zh ?? medium;
}

function getScopeLabel(config: PromptConfig, scopeId: string): string {
  return getScopeById(config.scopes, scopeId)?.name.zh ?? scopeId;
}

function hasAuxiliaryMediumForScope(
  config: PromptConfig,
  scopeId: string,
  allowedMedia: ConcreteMedium[],
): boolean {
  const ancestors = getScopeAncestors(config.scopes, scopeId).map((s) => s.id);
  const validScopeIds = new Set<string>(['global', scopeId, ...ancestors]);
  return config.auxiliaryMedia.some(
    (aux) => allowedMedia.includes(aux.medium) && validScopeIds.has(aux.scopeId),
  );
}

/**
 * Declarative metadata-driven validation and conflict detection engine (v2.0).
 * Evaluates:
 * - Contradiction (same entry positive & negative in same scope)
 * - Exact duplicate & [H] hierarchical parent-child subsumption
 * - Same-scope [S]/[O] dimension competition
 * - [C] Composite vs Atomic overlap & dimension competition (with 1-click unpack)
 * - Semantic overlap (overlapsWith) & explicit conflict/style tension (conflictsWith)
 * - Missing preconditions (requires)
 * - Media applicability (with mixed_media & auxiliary scope inheritance)
 * - Scope applicability & ambiguity notes
 */
export function validatePromptConfig(
  config: PromptConfig,
  lexicon: LexiconRegistry,
): ValidationReport {
  const diagnostics: RuleDiagnostic[] = [];
  const seenPairKeys = new Set<string>();

  const resolvedParams = config.parameters
    .map((param) => ({ param, entry: lexicon.getEntry(param.entryId) }))
    .filter((item): item is { param: SelectedParameter; entry: LexiconEntry } => Boolean(item.entry));

  const positiveParams = resolvedParams.filter((x) => x.param.polarity === 'positive');
  const negativeParams = resolvedParams.filter((x) => x.param.polarity === 'negative');

  // 1a. Contradiction: exact same entry marked both positive and negative in the same scope
  for (const pos of positiveParams) {
    for (const neg of negativeParams) {
      if (pos.entry.id === neg.entry.id && pos.param.scopeId === neg.param.scopeId) {
        const scopeLabel = getScopeLabel(config, pos.param.scopeId);
        diagnostics.push({
          id: `contradiction:${pos.entry.id}:${pos.param.scopeId}`,
          kind: 'redundancy',
          severity: 'error',
          title: `同作用域正负矛盾：${pos.entry.name.zh}`,
          message: `词条「${pos.entry.name.zh}」在作用域「${scopeLabel}」同时被设为正向与负向排除项，语义直接抵消。`,
          affectedParamUids: [pos.param.uid, neg.param.uid],
          entryIds: [pos.entry.id],
          scopeId: pos.param.scopeId,
          actions: [
            { type: 'remove_param', label: '移除负向项', paramUid: neg.param.uid },
            { type: 'remove_param', label: '移除正向项', paramUid: pos.param.uid },
          ],
        });
      }
    }
  }

  // 1b. Duplicate positive entry in the exact same scope
  const seenSameScopeEntry = new Map<string, { param: SelectedParameter; entry: LexiconEntry }>();
  for (const item of positiveParams) {
    const key = `${item.param.scopeId}::${item.entry.id}`;
    const prev = seenSameScopeEntry.get(key);
    if (prev) {
      diagnostics.push({
        id: `duplicate:${key}`,
        kind: 'redundancy',
        severity: 'warning',
        title: `重复选中词条：${item.entry.name.zh}`,
        message: `「${item.entry.name.zh}」在「${getScopeLabel(config, item.param.scopeId)}」中被重复添加了多次，建议保留一条。`,
        affectedParamUids: [prev.param.uid, item.param.uid],
        entryIds: [item.entry.id],
        scopeId: item.param.scopeId,
        actions: [{ type: 'remove_param', label: '移除重复项', paramUid: item.param.uid }],
      });
    } else {
      seenSameScopeEntry.set(key, item);
    }
  }

  // 1c. [H] Hierarchical parent-child subsumption within the same scope
  for (const child of positiveParams) {
    if (!child.entry.parentEntryId) continue;
    const parent = positiveParams.find(
      (p) => p.param.scopeId === child.param.scopeId && p.entry.id === child.entry.parentEntryId,
    );
    if (parent) {
      const scopeLabel = getScopeLabel(config, child.param.scopeId);
      diagnostics.push({
        id: `hierarchy_subsumption:${parent.entry.id}:${child.entry.id}:${child.param.scopeId}`,
        kind: 'redundancy',
        severity: 'info',
        title: `层级上下位重复：${parent.entry.name.zh} ⊃ ${child.entry.name.zh}`,
        message: `在「${scopeLabel}」中已选择更具体的下位词「${child.entry.name.zh}」，上位词「${parent.entry.name.zh}」通常可精简。`,
        affectedParamUids: [parent.param.uid, child.param.uid],
        entryIds: [parent.entry.id, child.entry.id],
        scopeId: child.param.scopeId,
        actions: [
          { type: 'remove_param', label: `移除上位词「${parent.entry.name.zh}」`, paramUid: parent.param.uid },
        ],
      });
    }
  }

  // 2a. Same-scope attribute competition (same exclusive controlDimension within the same scope)
  const dimensionGroups = new Map<string, Array<{ param: SelectedParameter; entry: LexiconEntry }>>();
  for (const item of positiveParams) {
    const groupKey = `${item.param.scopeId}::${item.entry.controlDimension}`;
    const list = dimensionGroups.get(groupKey) ?? [];
    list.push(item);
    dimensionGroups.set(groupKey, list);
  }

  for (const [groupKey, group] of dimensionGroups.entries()) {
    const uniqueByEntry = new Map<string, { param: SelectedParameter; entry: LexiconEntry }>();
    for (const item of group) {
      if (!uniqueByEntry.has(item.entry.id)) {
        uniqueByEntry.set(item.entry.id, item);
      }
    }
    const distinctItems = [...uniqueByEntry.values()];
    if (distinctItems.length < 2) continue;

    const first = distinctItems[0]!;
    const dimMeta = lexicon.getDimension(first.entry.controlDimension);
    const category = lexicon.getCategory(first.entry.categoryId);
    const isExclusive =
      dimMeta?.exclusiveInScope ??
      (distinctItems.some((i) => i.entry.exclusiveInScope) ||
        Boolean(category?.exclusiveDimensions?.includes(first.entry.controlDimension)));

    if (!isExclusive) continue;

    const scopeLabel = getScopeLabel(config, first.param.scopeId);
    const dimLabel = dimMeta?.name.zh ?? first.entry.controlDimension;
    const names = distinctItems.map((i) => `「${i.entry.name.zh}」`).join(' 与 ');
    const hasHardConflict =
      dimMeta?.conflictSeverity === 'error' ||
      distinctItems.some((i) => i.entry.conflictSeverity === 'error');
    const isArtDirectionOnly = distinctItems.every((i) => i.entry.layer === 'art_direction');

    for (let i = 0; i < distinctItems.length; i++) {
      for (let j = i + 1; j < distinctItems.length; j++) {
        const a = distinctItems[i]!.entry.id;
        const b = distinctItems[j]!.entry.id;
        const pairKey = [a, b].sort().join('|') + `@${first.param.scopeId}`;
        seenPairKeys.add(pairKey);
      }
    }

    const actions: DiagnosticAction[] = distinctItems.map((item) => ({
      type: 'remove_param',
      label: `移除「${item.entry.name.zh}」`,
      paramUid: item.param.uid,
    }));

    diagnostics.push({
      id: `competition:${groupKey}`,
      kind: 'dimension_competition',
      severity: isArtDirectionOnly ? 'warning' : hasHardConflict ? 'error' : 'warning',
      title: `同作用域属性竞争（${scopeLabel} · ${dimLabel}）`,
      message: `在作用域「${scopeLabel}」的单选/有序维度「${dimLabel}」下同时选择了 ${names}。若希望共存，可将其中一项改绑至不同作用域。`,
      affectedParamUids: distinctItems.map((i) => i.param.uid),
      entryIds: distinctItems.map((i) => i.entry.id),
      scopeId: first.param.scopeId,
      isExperimentalTension: isArtDirectionOnly,
      actions,
    });
  }

  // 2b. [C] Composite vs Atomic overlap & dimension competition within the same scope
  for (const comp of positiveParams) {
    const hasComposed = Boolean(comp.entry.composedOf && comp.entry.composedOf.length > 0);
    const hasOccupied = Boolean(comp.entry.occupiesDimensions && comp.entry.occupiesDimensions.length > 0);
    if (!hasComposed && !hasOccupied) continue;

    const scopeLabel = getScopeLabel(config, comp.param.scopeId);
    const composedSet = new Set(comp.entry.composedOf ?? []);
    const occupiedSet = new Set(comp.entry.occupiesDimensions ?? []);

    for (const other of positiveParams) {
      if (other.param.uid === comp.param.uid) continue;
      if (other.param.scopeId !== comp.param.scopeId) continue;
      if (other.entry.granularity === 'composite') continue;

      if (composedSet.has(other.entry.id)) {
        const pairKey = [comp.entry.id, other.entry.id].sort().join('|') + `@${comp.param.scopeId}`;
        if (!seenPairKeys.has(pairKey)) {
          seenPairKeys.add(pairKey);
          diagnostics.push({
            id: `composite_overlap:${pairKey}`,
            kind: 'redundancy',
            severity: 'info',
            title: `复合词已包含原子项：${comp.entry.name.zh} ⊃ ${other.entry.name.zh}`,
            message: `在「${scopeLabel}」中，复合概念「${comp.entry.name.zh}」已内置「${other.entry.name.zh}」。可移除重复原子项，或将复合词一键展开为原子参数独立微调。`,
            affectedParamUids: [comp.param.uid, other.param.uid],
            entryIds: [comp.entry.id, other.entry.id],
            scopeId: comp.param.scopeId,
            actions: [
              { type: 'remove_param', label: `移除重复项「${other.entry.name.zh}」`, paramUid: other.param.uid },
              { type: 'unpack_composite', label: `展开「${comp.entry.name.zh}」为原子参数`, paramUid: comp.param.uid },
            ],
          });
        }
      } else if (occupiedSet.has(other.entry.controlDimension)) {
        const pairKey = [comp.entry.id, other.entry.id].sort().join('|') + `@${comp.param.scopeId}`;
        if (!seenPairKeys.has(pairKey)) {
          seenPairKeys.add(pairKey);
          const dimMeta = lexicon.getDimension(other.entry.controlDimension);
          const dimLabel = dimMeta?.name.zh ?? other.entry.controlDimension;
          diagnostics.push({
            id: `composite_competition:${pairKey}`,
            kind: 'dimension_competition',
            severity: 'warning',
            title: `复合词与原子参数维度冲突：${comp.entry.name.zh} × ${other.entry.name.zh}`,
            message: `在「${scopeLabel}」中，复合概念「${comp.entry.name.zh}」已隐含控制维度「${dimLabel}」，与独立选择的「${other.entry.name.zh}」存在竞争。建议将复合词展开后自由替换该原子项。`,
            affectedParamUids: [comp.param.uid, other.param.uid],
            entryIds: [comp.entry.id, other.entry.id],
            scopeId: comp.param.scopeId,
            actions: [
              { type: 'unpack_composite', label: `展开「${comp.entry.name.zh}」以便独立编辑`, paramUid: comp.param.uid },
              { type: 'remove_param', label: `移除「${other.entry.name.zh}」`, paramUid: other.param.uid },
            ],
          });
        }
      }
    }
  }

  // 3. Semantic overlap (overlapsWith) & explicit style tension / conflict (conflictsWith) within the same scope
  for (let i = 0; i < positiveParams.length; i++) {
    for (let j = i + 1; j < positiveParams.length; j++) {
      const a = positiveParams[i]!;
      const b = positiveParams[j]!;
      if (a.param.scopeId !== b.param.scopeId) continue;
      if (a.entry.id === b.entry.id) continue;

      const pairKey = [a.entry.id, b.entry.id].sort().join('|') + `@${a.param.scopeId}`;
      const scopeLabel = getScopeLabel(config, a.param.scopeId);

      // Overlap / semantic redundancy
      const isOverlap =
        Boolean(a.entry.relations?.overlapsWith?.includes(b.entry.id)) ||
        Boolean(b.entry.relations?.overlapsWith?.includes(a.entry.id));

      if (isOverlap) {
        diagnostics.push({
          id: `overlap:${pairKey}`,
          kind: 'redundancy',
          severity: 'info',
          title: `语义重叠提示：${a.entry.name.zh} / ${b.entry.name.zh}`,
          message: `在「${scopeLabel}」中，「${a.entry.name.zh}」与「${b.entry.name.zh}」存在部分视觉语义重叠，精简保留其一通常更利于精准控制。`,
          affectedParamUids: [a.param.uid, b.param.uid],
          entryIds: [a.entry.id, b.entry.id],
          scopeId: a.param.scopeId,
          actions: [
            { type: 'remove_param', label: `移除「${b.entry.name.zh}」`, paramUid: b.param.uid },
          ],
        });
      }

      // Explicit conflictsWith (if not already emitted as dimension_competition)
      const isConflict =
        Boolean(a.entry.relations?.conflictsWith?.includes(b.entry.id)) ||
        Boolean(b.entry.relations?.conflictsWith?.includes(a.entry.id));

      if (isConflict && !seenPairKeys.has(pairKey)) {
        seenPairKeys.add(pairKey);
        const involvesArtDirection =
          a.entry.layer === 'art_direction' || b.entry.layer === 'art_direction';
        const isHardContradiction =
          !involvesArtDirection &&
          (a.entry.conflictSeverity === 'error' || b.entry.conflictSeverity === 'error');

        diagnostics.push({
          id: `conflict:${pairKey}`,
          kind: 'style_tension',
          severity: isHardContradiction ? 'error' : 'warning',
          title: involvesArtDirection
            ? `实验性风格张力：${a.entry.name.zh} × ${b.entry.name.zh}`
            : `同作用域参数冲突：${a.entry.name.zh} × ${b.entry.name.zh}`,
          message: involvesArtDirection
            ? `在「${scopeLabel}」中组合「${a.entry.name.zh}」与「${b.entry.name.zh}」存在较强审美张力（不确定性/实验性混搭），这并非绝对错误，可通过强度或拆分作用域精细掌控。`
            : `在「${scopeLabel}」中，「${a.entry.name.zh}」与「${b.entry.name.zh}」在物理表现或造型逻辑上相互抵触。`,
          affectedParamUids: [a.param.uid, b.param.uid],
          entryIds: [a.entry.id, b.entry.id],
          scopeId: a.param.scopeId,
          isExperimentalTension: involvesArtDirection || !isHardContradiction,
          actions: [
            { type: 'remove_param', label: `移除「${b.entry.name.zh}」`, paramUid: b.param.uid },
            { type: 'remove_param', label: `移除「${a.entry.name.zh}」`, paramUid: a.param.uid },
          ],
        });
      }
    }
  }

  // 4. Per-parameter checks: dependencies, media applicability, scope applicability, ambiguity
  const positiveEntryIdsByScope = new Map<string, Set<string>>();
  for (const item of positiveParams) {
    const set = positiveEntryIdsByScope.get(item.param.scopeId) ?? new Set<string>();
    set.add(item.entry.id);
    // Composite entries also implicitly satisfy their composedOf atomic prerequisites
    for (const compChildId of item.entry.composedOf ?? []) {
      set.add(compChildId);
    }
    positiveEntryIdsByScope.set(item.param.scopeId, set);
  }
  const globalEntryIds = positiveEntryIdsByScope.get('global') ?? new Set<string>();

  for (const { param, entry } of positiveParams) {
    const scopeLabel = getScopeLabel(config, param.scopeId);

    // 4a. Missing dependencies (requires)
    for (const reqId of entry.relations?.requires ?? []) {
      const scopeSet = positiveEntryIdsByScope.get(param.scopeId) ?? new Set<string>();
      const satisfied = scopeSet.has(reqId) || globalEntryIds.has(reqId);
      if (!satisfied) {
        const reqEntry = lexicon.getEntry(reqId);
        if (reqEntry) {
          diagnostics.push({
            id: `requires:${param.uid}:${reqId}`,
            kind: 'missing_dependency',
            severity: 'warning',
            title: `建议补充前置依赖：${reqEntry.name.zh}`,
            message: `「${entry.name.zh}」通常依托「${reqEntry.name.zh}」获得稳定视觉效果，当前尚未启用该前置项。`,
            affectedParamUids: [param.uid],
            entryIds: [entry.id, reqEntry.id],
            scopeId: param.scopeId,
            actions: [
              {
                type: 'add_dependency',
                label: `一键添加「${reqEntry.name.zh}」`,
                entryId: reqEntry.id,
                scopeId: reqEntry.defaultScope,
              },
            ],
          });
        }
      }
    }

    // 4b. Media applicability
    if (entry.applicableMedia !== 'all' && config.primaryMedium !== 'unrestricted') {
      const matchesPrimary = entry.applicableMedia.includes(config.primaryMedium);
      if (!matchesPrimary) {
        const matchesAux = hasAuxiliaryMediumForScope(
          config,
          param.scopeId,
          entry.applicableMedia,
        );
        const concreteCandidates = entry.applicableMedia.filter((m) => m !== 'mixed_media');
        const suggestedMedium =
          entry.recommendedMedia?.[0] ?? concreteCandidates[0] ?? entry.applicableMedia[0]!;

        if (matchesAux) {
          diagnostics.push({
            id: `cross_media_active:${param.uid}`,
            kind: 'media_mismatch',
            severity: 'info',
            title: `已启用跨媒介融合：${entry.name.zh}`,
            message: `「${entry.name.zh}」在作用域「${scopeLabel}」通过辅助媒介「${getMediumLabel(suggestedMedium)}」合法生效，与主媒介「${getMediumLabel(config.primaryMedium)}」形成跨媒介混合。`,
            affectedParamUids: [param.uid],
            entryIds: [entry.id],
            scopeId: param.scopeId,
            isExperimentalTension: true,
          });
        } else {
          diagnostics.push({
            id: `media_mismatch:${param.uid}:${config.primaryMedium}`,
            kind: 'media_mismatch',
            severity: 'warning',
            title: `媒介适用性变化：${entry.name.zh}`,
            message: `当前主媒介为「${getMediumLabel(config.primaryMedium)}」，而「${entry.name.zh}」主要适用于 ${concreteCandidates.map(getMediumLabel).join(' / ')}。系统已保留该参数，您可声明辅助媒介以做跨媒介混用，或手动移除。`,
            affectedParamUids: [param.uid],
            entryIds: [entry.id],
            scopeId: param.scopeId,
            isExperimentalTension: true,
            actions: [
              {
                type: 'add_auxiliary_medium',
                label: `添加辅助媒介（${getMediumLabel(suggestedMedium)}）`,
                medium: suggestedMedium,
                scopeId: param.scopeId,
              },
              {
                type: 'remove_param',
                label: `移除「${entry.name.zh}」`,
                paramUid: param.uid,
              },
            ],
          });
        }
      }
    }

    // 4c. Scope applicability
    if (!isScopeApplicable(config.scopes, param.scopeId, entry.applicableScopes)) {
      const defaultScopeLabel = getScopeLabel(config, entry.defaultScope);
      diagnostics.push({
        id: `scope_mismatch:${param.uid}`,
        kind: 'scope_mismatch',
        severity: 'warning',
        title: `作用域绑定可能不明确：${entry.name.zh}`,
        message: `「${entry.name.zh}」当前绑定在「${scopeLabel}」，但该参数常规作用于 ${entry.applicableScopes === 'all' ? '任意区域' : entry.applicableScopes.map((s) => getScopeLabel(config, s)).join(' / ')}。`,
        affectedParamUids: [param.uid],
        entryIds: [entry.id],
        scopeId: param.scopeId,
        actions: [
          {
            type: 'switch_scope',
            label: `改绑至「${defaultScopeLabel}」`,
            paramUid: param.uid,
            targetScopeId: entry.defaultScope,
          },
        ],
      });
    }

    // 4d. Ambiguity hint
    if (entry.ambiguityNote) {
      diagnostics.push({
        id: `ambiguity:${param.uid}`,
        kind: 'ambiguity',
        severity: 'info',
        title: `术语多义性提示：${entry.name.zh}`,
        message: entry.ambiguityNote,
        affectedParamUids: [param.uid],
        entryIds: [entry.id],
        scopeId: param.scopeId,
      });
    }
  }

  // Deterministic ordering of diagnostics: error -> warning -> info, then by id
  const severityRank: Record<RuleDiagnostic['severity'], number> = {
    error: 0,
    warning: 1,
    info: 2,
  };
  diagnostics.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || a.id.localeCompare(b.id));

  const blockingErrors =
    config.constraintMode === 'strict'
      ? diagnostics.filter((d) => d.severity === 'error' && !d.isExperimentalTension)
      : [];

  return {
    mode: config.constraintMode,
    diagnostics,
    blockingErrors,
    hasBlockingErrors: blockingErrors.length > 0,
    counts: {
      error: diagnostics.filter((d) => d.severity === 'error').length,
      warning: diagnostics.filter((d) => d.severity === 'warning').length,
      info: diagnostics.filter((d) => d.severity === 'info').length,
    },
  };
}

/**
 * Evaluates whether adding/updating a candidate parameter would be blocked in strict mode.
 */
export function checkStrictModeAddition(
  config: PromptConfig,
  candidate: SelectedParameter,
  lexicon: LexiconRegistry,
): { allowed: boolean; blockingDiagnostics: RuleDiagnostic[] } {
  if (config.constraintMode !== 'strict') {
    return { allowed: true, blockingDiagnostics: [] };
  }
  const nextConfig: PromptConfig = {
    ...config,
    parameters: [
      ...config.parameters.filter((p) => p.uid !== candidate.uid),
      candidate,
    ],
  };
  const report = validatePromptConfig(nextConfig, lexicon);
  const candidateBlocking = report.blockingErrors.filter((d) =>
    d.affectedParamUids.includes(candidate.uid),
  );
  return {
    allowed: candidateBlocking.length === 0,
    blockingDiagnostics: candidateBlocking,
  };
}
