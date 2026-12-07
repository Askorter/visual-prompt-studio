import type { PromptConfig, SelectedParameter } from '../domain';
import { createDefaultScopeTree, LEXICON_VERSION, SCHEMA_VERSION } from '../domain';

export interface PresetRecipe {
  id: string;
  title: string;
  subtitle: string;
  tags: string[];
  /** Requirement #10: presets are convenience starting recipes, never mandatory style definitions */
  isExamplePreset?: boolean;
  buildConfig: () => PromptConfig;
}

function makeParam(
  entryId: string,
  scopeId: string,
  addedAt: number,
  opts?: Partial<Pick<SelectedParameter, 'intensity' | 'polarity' | 'locked'>>,
): SelectedParameter {
  return {
    uid: `${entryId}@${scopeId}`,
    entryId,
    scopeId,
    intensity: opts?.intensity ?? 'normal',
    polarity: opts?.polarity ?? 'positive',
    locked: opts?.locked ?? false,
    addedAt,
  };
}

export const BUILTIN_PRESETS: PresetRecipe[] = [
  // 1. 跨媒介多作用域典型验证示例
  {
    id: 'preset-cross-media-ceramic',
    title: '跨媒介多作用域：陶瓷人像 × 印象派背景',
    subtitle: '主体超写实三维 + 釉面陶瓷皮肤 + 亚麻服装 + 拉丝金属配饰 + 印象派油画背景',
    tags: ['混合媒介', '多作用域材质', '典型验证'],
    isExamplePreset: true,
    buildConfig: () => ({
      id: 'preset_cross_media_ceramic',
      name: '陶瓷皮肤 × 印象派油画背景',
      schemaVersion: SCHEMA_VERSION,
      lexiconVersion: LEXICON_VERSION,
      primaryMedium: 'mixed_media',
      auxiliaryMedia: [
        { medium: 'cg_3d', scopeId: 'subject' },
        { medium: 'painting_2d', scopeId: 'background' },
      ],
      scopes: createDefaultScopeTree(),
      content: {
        subject: '一位神态沉静的东方女性塑像式人物',
        action: '微微侧首，双手自然交叠于胸前',
        environment: '午后阳光洒入的古典庭院花园边缘',
        additional: '',
        negativeFreeText: ['塑料廉价反光', '杂乱文字水印'],
      },
      parameters: [
        makeParam('comp-hyperreal-char-render', 'subject', 1, { intensity: 'strong', locked: true }),
        makeParam('comp-impressionist-oil', 'background', 2),
        makeParam('comp-glazed-ceramic', 'skin', 3, { intensity: 'strong', locked: true }),
        makeParam('mat-linen', 'outfit', 4),
        makeParam('comp-brushed-metal', 'accessories', 5),
        makeParam('sil-a-line', 'outfit', 6),
        makeParam('emb-metal-hardware', 'accessories', 7, { intensity: 'subtle' }),
        makeParam('scheme-soft-diffuse', 'global', 8),
        makeParam('shot-medium-close-up', 'global', 9),
        makeParam('ar-3-4', 'global', 10),
      ],
      constraintMode: 'guided',
      updatedAt: Date.now(),
    }),
  },

  // 2. 跨媒介：三维造型 × 透明水彩
  {
    id: 'preset-3d-watercolor-hybrid',
    title: '三维造型 × 透明水彩跨媒介实验',
    subtitle: '硬表面三维结构叠加水彩晕染与山水意境',
    tags: ['跨媒介', '三维 + 水彩', '概念设计'],
    isExamplePreset: true,
    buildConfig: () => ({
      id: 'preset_3d_watercolor',
      name: '三维结构 × 透明水彩',
      schemaVersion: SCHEMA_VERSION,
      lexiconVersion: LEXICON_VERSION,
      primaryMedium: 'cg_3d',
      auxiliaryMedia: [{ medium: 'painting_2d', scopeId: 'background' }],
      scopes: createDefaultScopeTree(),
      content: {
        subject: '一座悬浮于水面之上的精密机械浑天仪亭阁',
        action: '外环缓缓旋转并折射出微光',
        environment: '烟雨朦胧的静谧湖面',
        additional: '',
        negativeFreeText: ['赛博霓虹杂色'],
      },
      parameters: [
        makeParam('trad-chinese-landscape', 'global', 1),
        makeParam('mod-hard-surface', 'subject', 2),
        makeParam('comp-transparent-watercolor', 'background', 3),
        makeParam('comp-brushed-metal', 'props', 4, { intensity: 'subtle' }),
        makeParam('space-atmospheric', 'global', 5),
        makeParam('ar-16-9', 'global', 6),
      ],
      constraintMode: 'guided',
      updatedAt: Date.now(),
    }),
  },

  // 3. Part 6 示例预设 1：写实游戏角色
  {
    id: 'preset-realistic-game-char',
    title: '写实游戏角色（示例）',
    subtitle: '写实游戏美术 + 自然再现 + 照片级 PBR 三维 + 丰富细节 + 电影布光',
    tags: ['三维 CG', '游戏角色', 'v2.0 范例'],
    isExamplePreset: true,
    buildConfig: () => ({
      id: 'preset_realistic_game_char',
      name: '写实游戏角色',
      schemaVersion: SCHEMA_VERSION,
      lexiconVersion: LEXICON_VERSION,
      primaryMedium: 'cg_3d',
      auxiliaryMedia: [],
      scopes: createDefaultScopeTree(),
      content: {
        subject: '身披风化皮革与金属护肩的边境游侠角色',
        action: '单手按剑柄站立，目光警觉地望向前方',
        environment: '薄雾缭绕的古老石砌城墙平台',
        additional: '',
        negativeFreeText: ['塑料光感', '卡通大眼'],
      },
      parameters: [
        makeParam('dig-realistic-game', 'global', 1),
        makeParam('comp-photoreal-cgi', 'subject', 2),
        makeParam('detail-dense', 'subject', 3),
        makeParam('mat-leather', 'outfit', 4),
        makeParam('wear-moderate', 'outfit', 5),
        makeParam('scheme-cinematic', 'global', 6),
        makeParam('shot-full', 'global', 7),
        makeParam('ar-3-4', 'global', 8),
      ],
      constraintMode: 'guided',
      updatedAt: Date.now(),
    }),
  },

  // 4. Part 6 示例预设 2：超写实三维角色
  {
    id: 'preset-hyperreal-3d-char',
    title: '超写实三维角色（示例）',
    subtitle: '超写实三维渲染 + 次表面散射 + 微观毛孔皮肤 + 85mm 浅景深',
    tags: ['三维 CG', '超写实', 'v2.0 范例'],
    isExamplePreset: true,
    buildConfig: () => ({
      id: 'preset_hyperreal_3d_char',
      name: '超写实三维角色',
      schemaVersion: SCHEMA_VERSION,
      lexiconVersion: LEXICON_VERSION,
      primaryMedium: 'cg_3d',
      auxiliaryMedia: [],
      scopes: createDefaultScopeTree(),
      content: {
        subject: '近景肖像中的中年航海家人物',
        action: '目光沉稳直视镜头，面部自然放松',
        environment: '低调柔光暗灰影棚背景',
        additional: '',
        negativeFreeText: ['过度磨皮', '蜡像僵硬感'],
      },
      parameters: [
        makeParam('comp-hyperreal-char-render', 'subject', 1, { intensity: 'strong' }),
        makeParam('algo-path-tracing', 'global', 2),
        makeParam('phen-sss', 'skin', 3),
        makeParam('skin-visible-pores', 'face', 4),
        makeParam('scheme-rembrandt', 'global', 5),
        makeParam('flen-85mm', 'global', 6),
        makeParam('dof-shallow', 'global', 7),
        makeParam('shot-close-up', 'global', 8),
      ],
      constraintMode: 'guided',
      updatedAt: Date.now(),
    }),
  },

  // 5. Part 6 示例预设 3：日式动画角色
  {
    id: 'preset-japanese-anime-char',
    title: '日式动画角色（示例）',
    subtitle: '日本动画美学 + 清晰精确线稿 + 平涂大色块 + 赛璐璐着色 + 人物立绘',
    tags: ['二维绘画', '日式动画', 'v2.0 范例'],
    isExamplePreset: true,
    buildConfig: () => ({
      id: 'preset_japanese_anime_char',
      name: '日式动画角色',
      schemaVersion: SCHEMA_VERSION,
      lexiconVersion: LEXICON_VERSION,
      primaryMedium: 'painting_2d',
      auxiliaryMedia: [],
      scopes: createDefaultScopeTree(),
      content: {
        subject: '身穿学院风百褶裙与针织开衫的少女角色',
        action: '微风拂起发丝，侧身回眸轻笑',
        environment: '晴朗初夏的海岸坡道与积云天空',
        additional: '',
        negativeFreeText: ['三维写实皮肤', '脏乱杂线'],
      },
      parameters: [
        makeParam('anim-anime', 'global', 1),
        makeParam('rep-stylized', 'subject', 2),
        makeParam('line-full-art', 'subject', 3),
        makeParam('lcont-clean-precise', 'subject', 4),
        makeParam('tech-flat-color', 'subject', 5),
        makeParam('comp-pleated-skirt', 'outfit', 6),
        makeParam('scheme-natural-daylight', 'global', 7),
        makeParam('fmt-standing-char', 'global', 8),
        makeParam('ar-2-3', 'global', 9),
      ],
      constraintMode: 'guided',
      updatedAt: Date.now(),
    }),
  },

  // 6. Part 6 示例预设 4：古典油画
  {
    id: 'preset-classical-oil-painting',
    title: '古典油画（示例）',
    subtitle: '巴洛克古典美学 + 画布油画 + 透明罩染 + 戏剧性明暗对照',
    tags: ['二维绘画', '古典油画', 'v2.0 范例'],
    isExamplePreset: true,
    buildConfig: () => ({
      id: 'preset_classical_oil',
      name: '古典油画肖像',
      schemaVersion: SCHEMA_VERSION,
      lexiconVersion: LEXICON_VERSION,
      primaryMedium: 'painting_2d',
      auxiliaryMedia: [],
      scopes: createDefaultScopeTree(),
      content: {
        subject: '身着深色天鹅绒斗篷与白领饰的古典贵族人物',
        action: '半身斜坐于暗木椅上，神情庄重沉思',
        environment: '幽暗深邃的古典室内暗景',
        additional: '',
        negativeFreeText: ['数字平涂', '现代霓虹色调'],
      },
      parameters: [
        makeParam('art-baroque', 'global', 1),
        makeParam('paint-oil', 'global', 2),
        makeParam('sup-canvas', 'global', 3),
        makeParam('tech-glazing', 'global', 4),
        makeParam('scheme-chiaroscuro', 'global', 5),
        makeParam('pal-warm-vintage', 'global', 6),
        makeParam('fmt-portrait', 'global', 7),
        makeParam('ar-3-4', 'global', 8),
      ],
      constraintMode: 'guided',
      updatedAt: Date.now(),
    }),
  },

  // 7. Part 6 示例预设 5：表现主义版画
  {
    id: 'preset-expressionist-woodcut',
    title: '表现主义版画（示例）',
    subtitle: '表现主义 + 木刻版画工艺 + 高对比粗硬刀痕 + 限制性单色板',
    tags: ['版画印刷', '表现主义', 'v2.0 范例'],
    isExamplePreset: true,
    buildConfig: () => ({
      id: 'preset_expressionist_woodcut',
      name: '表现主义木刻版画',
      schemaVersion: SCHEMA_VERSION,
      lexiconVersion: LEXICON_VERSION,
      primaryMedium: 'printmaking',
      auxiliaryMedia: [],
      scopes: createDefaultScopeTree(),
      content: {
        subject: '独行于陡峭巷道中的长影旅人',
        action: '弓背迎风前行，线条充满情绪张力',
        environment: '倾斜交错的旧城尖顶屋檐与夜空',
        additional: '',
        negativeFreeText: ['柔和渐变', '照片写实'],
      },
      parameters: [
        makeParam('art-expressionism', 'global', 1),
        makeParam('print-woodcut', 'global', 2),
        makeParam('ptrait-ink-grain', 'global', 3),
        makeParam('plane-angular', 'subject', 4),
        makeParam('cont-extreme', 'global', 5),
        makeParam('pal-bw-mono', 'global', 6),
        makeParam('fmt-art-poster', 'global', 7),
        makeParam('ar-2-3', 'global', 8),
      ],
      constraintMode: 'guided',
      updatedAt: Date.now(),
    }),
  },

  // 8. Part 6 示例预设 6：复古科幻插画
  {
    id: 'preset-retro-scifi-illustration',
    title: '复古科幻插画（示例）',
    subtitle: '复古科幻插画 + 复古未来主义 + 硬表面工业造型 + 颗粒印刷质感',
    tags: ['平面图形', '复古科幻', 'v2.0 范例'],
    isExamplePreset: true,
    buildConfig: () => ({
      id: 'preset_retro_scifi',
      name: '复古科幻海报插画',
      schemaVersion: SCHEMA_VERSION,
      lexiconVersion: LEXICON_VERSION,
      primaryMedium: 'graphic_art',
      auxiliaryMedia: [{ medium: 'painting_2d', scopeId: 'global' }],
      scopes: createDefaultScopeTree(),
      content: {
        subject: '一艘停泊在红色荒漠发射台上的银色流线型火箭与宇航员',
        action: '宇航员仰望升起的巨大环状行星',
        environment: '广袤橙红异星地平线与深青星穹',
        additional: '',
        negativeFreeText: ['现代赛博涂鸦', '脏乱低模'],
      },
      parameters: [
        makeParam('illus-retro-scifi', 'global', 1),
        makeParam('world-retrofuturism', 'global', 2),
        makeParam('prod-streamline-moderne', 'subject', 3),
        makeParam('print-risograph', 'global', 4),
        makeParam('pal-warm-vintage', 'global', 5),
        makeParam('cam-low-angle', 'global', 6),
        makeParam('fmt-art-poster', 'global', 7),
        makeParam('ar-2-3', 'global', 8),
      ],
      constraintMode: 'guided',
      updatedAt: Date.now(),
    }),
  },

  // 9. Part 6 示例预设 7：电影感摄影
  {
    id: 'preset-cinematic-film-photo',
    title: '电影感摄影（示例）',
    subtitle: '胶片摄影 + 电影布光 + 浅景深 + 精细胶片颗粒 + 宽银幕电影剧照',
    tags: ['摄影', '胶片电影', 'v2.0 范例'],
    isExamplePreset: true,
    buildConfig: () => ({
      id: 'preset_cinematic_film_photo',
      name: '宽银幕电影感胶片摄影',
      schemaVersion: SCHEMA_VERSION,
      lexiconVersion: LEXICON_VERSION,
      primaryMedium: 'photography',
      auxiliaryMedia: [],
      scopes: createDefaultScopeTree(),
      content: {
        subject: '站在雨夜街角电话亭旁的独立人物',
        action: '微微侧头望向霓虹倒映的湿润街道',
        environment: '雨后反光的城市夜街与远处车灯散景',
        additional: '',
        negativeFreeText: ['过度美颜磨皮', 'HDR 过饱和'],
      },
      parameters: [
        makeParam('photo-film', 'global', 1),
        makeParam('grain-fine', 'global', 2),
        makeParam('opt-halation', 'global', 3, { intensity: 'subtle' }),
        makeParam('scheme-cinematic', 'global', 4),
        makeParam('pal-filmic-grading', 'global', 5),
        makeParam('flen-50mm', 'global', 6),
        makeParam('dof-shallow', 'global', 7),
        makeParam('fmt-film-still', 'global', 8),
        makeParam('ar-21-9', 'global', 9),
      ],
      constraintMode: 'guided',
      updatedAt: Date.now(),
    }),
  },
];
