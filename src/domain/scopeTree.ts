import type { BuiltinScopeId, LayerMeta, MediumMeta, PromptConfig, ScopeNode } from './types';
import { LEXICON_VERSION, SCHEMA_VERSION } from './types';

export const LAYER_METADATA: LayerMeta[] = [
  {
    id: 'content',
    order: 1,
    name: { zh: '1. 内容设计层', en: 'Content Design' },
    question: '画面中存在什么与对象关系',
    description: '主体类型、角色属性、头发与面部、服装对象、动作姿态、视线表情、环境与气象',
  },
  {
    id: 'art_direction',
    order: 2,
    name: { zh: '2. 艺术方向层', en: 'Art Direction' },
    question: '遵循什么审美体系',
    description: '历史艺术风格、地域传统、漫动画、商业插画、数字游戏、世界观亚文化、时尚、雕塑与气氛',
  },
  {
    id: 'form_structure',
    order: 3,
    name: { zh: '3. 造型结构层', en: 'Form & Structure' },
    question: '对象具有什么形态',
    description: '造型再现程度、形体语言、轮廓与对称、人体造型比例、结构复杂度与细节密度',
  },
  {
    id: 'visual_expression',
    order: 4,
    name: { zh: '4. 视觉表现层', en: 'Visual Expression' },
    question: '以何种媒介、材质与技术呈现',
    description: '主表现媒介、绘画材料与技法、线条图形、版画、三维与渲染、摄影工艺、基础材质与表面属性',
  },
  {
    id: 'composition_presentation',
    order: 5,
    name: { zh: '5. 画面呈现层', en: 'Image Presentation' },
    question: '光影、配色、镜头与输出形式',
    description: '光源与光影关系、基础颜色与整体配色、构图、观察视角与镜头、后期效果与作品用途',
  },
];

export const MEDIUM_METADATA: MediumMeta[] = [
  {
    id: 'unrestricted',
    name: { zh: '不限定媒介', en: 'Unrestricted' },
    shortName: '不限定',
    description: '未指定主媒介时不输出任何媒介约束',
  },
  {
    id: 'painting_2d',
    name: { zh: '二维绘画', en: '2D Painting' },
    shortName: '二维绘画',
    description: '油画、水彩、丙烯、水粉、墨水、素描与数字绘画表现',
    promptPhrase: { zh: '二维绘画', en: '2D painting' },
  },
  {
    id: 'graphic_art',
    name: { zh: '平面图形艺术', en: 'Graphic Art' },
    shortName: '平面图形',
    description: '矢量图形、剪影、拼贴、网点、像素与平面视觉设计',
    promptPhrase: { zh: '平面图形艺术', en: 'graphic art' },
  },
  {
    id: 'printmaking',
    name: { zh: '版画', en: 'Printmaking' },
    shortName: '版画',
    description: '凸版木刻、凹版蚀刻、平版石版、丝网与孔版印刷工艺',
    promptPhrase: { zh: '版画作品', en: 'printmaking artwork' },
  },
  {
    id: 'cg_3d',
    name: { zh: '三维 CG', en: '3D CGI' },
    shortName: '三维 CG',
    description: '多边形/雕刻/硬表面建模、PBR 着色、光线追踪与路径追踪渲染',
    promptPhrase: { zh: '三维 CG', en: '3D CGI' },
  },
  {
    id: 'physical_sculpture',
    name: { zh: '实体雕塑表现', en: 'Physical Sculpture' },
    shortName: '实体雕塑',
    description: '石雕、陶塑、青铜铸造、装置与实体摆件雕塑表现',
    promptPhrase: { zh: '实体雕塑表现', en: 'physical sculpture aesthetic' },
  },
  {
    id: 'photography',
    name: { zh: '摄影', en: 'Photography' },
    shortName: '摄影',
    description: '数字摄影、胶片摄影、即时成像与历史暗房印相工艺',
    promptPhrase: { zh: '摄影作品', en: 'photography' },
  },
  {
    id: 'mixed_media',
    name: { zh: '混合媒介', en: 'Mixed Media' },
    shortName: '混合媒介',
    description: '允许对不同对象与作用域分别绑定表现媒介，不自动输出空泛的 Mixed media 字样',
    // Strictly omitted per v2.0 spec section 4.1!
  },
];

export function createDefaultScopeTree(): ScopeNode[] {
  return [
    {
      id: 'global',
      name: { zh: '全局画面', en: 'Global Scene' },
      parentId: null,
      kind: 'global',
      builtIn: true,
      compileLabel: { zh: '整体画面', en: 'overall image' },
    },
    {
      id: 'subject',
      name: { zh: '主主体', en: 'Primary Subject' },
      parentId: 'global',
      kind: 'subject',
      builtIn: true,
      compileLabel: { zh: '主体', en: 'subject' },
    },
    {
      id: 'character',
      name: { zh: '角色', en: 'Character' },
      parentId: 'subject',
      kind: 'character',
      builtIn: true,
      compileLabel: { zh: '角色', en: 'character' },
    },
    {
      id: 'face',
      name: { zh: '面部', en: 'Face' },
      parentId: 'character',
      kind: 'face',
      builtIn: true,
      compileLabel: { zh: '角色面部', en: 'character face' },
    },
    {
      id: 'eyes',
      name: { zh: '眼眸/虹膜', en: 'Eyes' },
      parentId: 'face',
      kind: 'eyes',
      builtIn: true,
      compileLabel: { zh: '角色眼眸', en: 'character eyes' },
    },
    {
      id: 'skin',
      name: { zh: '皮肤', en: 'Skin' },
      parentId: 'character',
      kind: 'skin',
      builtIn: true,
      compileLabel: { zh: '角色皮肤', en: 'character skin' },
    },
    {
      id: 'hair',
      name: { zh: '头发', en: 'Hair' },
      parentId: 'character',
      kind: 'hair',
      builtIn: true,
      compileLabel: { zh: '角色头发', en: 'character hair' },
    },
    {
      id: 'body',
      name: { zh: '形体/肢体', en: 'Body' },
      parentId: 'character',
      kind: 'body',
      builtIn: true,
      compileLabel: { zh: '角色形体', en: 'character body' },
    },
    {
      id: 'outfit',
      name: { zh: '服装', en: 'Outfit' },
      parentId: 'subject',
      kind: 'outfit',
      builtIn: true,
      compileLabel: { zh: '服装', en: 'outfit' },
    },
    {
      id: 'accessories',
      name: { zh: '配饰', en: 'Accessories' },
      parentId: 'subject',
      kind: 'accessories',
      builtIn: true,
      compileLabel: { zh: '配饰', en: 'accessories' },
    },
    {
      id: 'props',
      name: { zh: '道具', en: 'Props' },
      parentId: 'subject',
      kind: 'props',
      builtIn: true,
      compileLabel: { zh: '道具', en: 'props' },
    },
    {
      id: 'background',
      name: { zh: '背景', en: 'Background' },
      parentId: 'global',
      kind: 'background',
      builtIn: true,
      compileLabel: { zh: '背景', en: 'background' },
    },
    {
      id: 'environment',
      name: { zh: '环境', en: 'Environment' },
      parentId: 'global',
      kind: 'environment',
      builtIn: true,
      compileLabel: { zh: '环境', en: 'environment' },
    },
  ];
}

export function getScopeById(scopes: ScopeNode[], scopeId: string): ScopeNode | undefined {
  return scopes.find((s) => s.id === scopeId);
}

export function getScopeAncestors(scopes: ScopeNode[], scopeId: string): ScopeNode[] {
  const result: ScopeNode[] = [];
  const visited = new Set<string>();
  let current = getScopeById(scopes, scopeId);
  while (current && current.parentId && !visited.has(current.parentId)) {
    visited.add(current.parentId);
    const parent = getScopeById(scopes, current.parentId);
    if (!parent) break;
    result.push(parent);
    current = parent;
  }
  return result;
}

export function getScopeDescendants(scopes: ScopeNode[], scopeId: string): ScopeNode[] {
  const result: ScopeNode[] = [];
  const queue = [scopeId];
  const visited = new Set<string>([scopeId]);
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const node of scopes) {
      if (node.parentId === id && !visited.has(node.id)) {
        visited.add(node.id);
        result.push(node);
        queue.push(node.id);
      }
    }
  }
  return result;
}

export function getScopeDepth(scopes: ScopeNode[], scopeId: string): number {
  return getScopeAncestors(scopes, scopeId).length;
}

export function getScopeDisplayPath(
  scopes: ScopeNode[],
  scopeId: string,
  lang: 'zh' | 'en' = 'zh',
): string {
  const node = getScopeById(scopes, scopeId);
  if (!node) return scopeId;
  const ancestors = getScopeAncestors(scopes, scopeId).reverse();
  return [...ancestors, node].map((n) => n.name[lang]).join(' / ');
}

export function isScopeApplicable(
  scopes: ScopeNode[],
  scopeId: string,
  applicableScopes: 'all' | BuiltinScopeId[],
): boolean {
  if (applicableScopes === 'all') return true;
  const node = getScopeById(scopes, scopeId);
  if (!node) return false;
  if (node.kind !== 'custom' && applicableScopes.includes(node.kind)) {
    return true;
  }
  if (node.kind === 'custom') {
    const ancestors = getScopeAncestors(scopes, scopeId);
    for (const anc of ancestors) {
      if (anc.kind !== 'custom' && applicableScopes.includes(anc.kind)) {
        return true;
      }
    }
    if (node.parentId === 'global' && applicableScopes.includes('subject')) {
      return true;
    }
  }
  return false;
}

export function createCustomScopeNode(
  scopes: ScopeNode[],
  input: { zh: string; en?: string; parentId: string },
): ScopeNode {
  const baseSlug = (input.en || input.zh)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  let id = baseSlug ? `custom_${baseSlug}` : `custom_scope_${Date.now()}`;
  let suffix = 2;
  while (scopes.some((s) => s.id === id)) {
    id = `${baseSlug ? `custom_${baseSlug}` : 'custom_scope'}_${suffix++}`;
  }
  const enName = input.en?.trim() || input.zh.trim();
  return {
    id,
    name: { zh: input.zh.trim(), en: enName },
    parentId: input.parentId,
    kind: 'custom',
    builtIn: false,
    compileLabel: { zh: input.zh.trim(), en: enName },
  };
}

export function createEmptyPromptConfig(name = '未命名视觉方案'): PromptConfig {
  return {
    id: `cfg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    schemaVersion: SCHEMA_VERSION,
    lexiconVersion: LEXICON_VERSION,
    primaryMedium: 'unrestricted',
    auxiliaryMedia: [],
    scopes: createDefaultScopeTree(),
    content: {
      subject: '',
      action: '',
      environment: '',
      additional: '',
      negativeFreeText: [],
    },
    parameters: [],
    constraintMode: 'guided',
    updatedAt: Date.now(),
  };
}
