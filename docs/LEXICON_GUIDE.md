# Visual Prompt Studio · 视觉知识库维护指南（v2.0）

Visual Prompt Studio 采用**完全数据驱动**的知识库设计。知识分类树（`LexiconCategory`）、控制维度（`ControlDimensionMeta`）、概念实体（`LexiconEntry`）、实体作用域（`ScopeNode`）与 UI 导航彼此严格解耦。新增分类、维度或词条时，**无需修改任何 UI 或引擎代码**。

---

## 一、纯 JSON 知识资产目录组织

所有词库内容均以**纯标准 JSON 数据文件**独立存放在项目根目录 `data/lexicon/` 下（带 JSON Schema 校验与编辑器自动补全），与前端源码完全解耦：

```text
data/lexicon/
├── lexicon-module.schema.json       # JSON Schema（IDE 字段补全与校验）
├── categories.json                  # 45 个五层与复合分类树节点
├── l1_subject_character.json        # 1.1–1.4 主体关系、角色基础、头发、面部
├── l1_garment_action_env.json       # 1.5–1.8 服装对象、动作姿态、视线表情、环境场景
├── l2_art_direction.json            # 2.1–2.9 艺术流派、地域、漫动画、插画、世界观、时尚、雕塑、气氛
├── l3_form_structure.json           # 3.1–3.4 再现程度、形体语言、人体比例、复杂度细节
├── l4_media_techniques.json         # 4.2–4.8 绘画、线条平面、版画印刷、三维造型与渲染、摄影工艺
├── l4_materials_surfaces.json       # 4.9–4.14 基材、织物、加工涂层、视觉光学磨损、力学、装饰纹样
├── l5_lighting_color.json           # 5.1–5.4 光源设计、光影布光、基础颜色系统、画面配色色板
├── l5_composition_camera_output.json # 5.5–5.8 构图、视角镜头、后期特效、作品用途与画幅
└── l6_composites.json               # 第六部分：材质 / 服装 / 绘画 / 造型渲染复合快捷词 [C]

scripts/
└── lexicon-cli.mjs                  # 本地词库查询 / 统计 / 校验 / CSV 导出 CLI 工具
```

### 本地词库 CLI 常用命令

```bash
npm run lexicon -- stats               # 查看各文件、层级、粒度与审核状态统计
npm run lexicon -- find 赛璐璐          # 毫秒级跨文件定位词条所在 JSON 与维度
npm run lexicon -- validate            # 校验全部 JSON 引用完整性与 ID 规范
npm run lexicon -- export-csv          # 导出 UTF-8 BOM CSV，可直接用 Excel / Numbers 审校
```

---

## 二、维度类型与粒度规范

| 标记 | 语义 | 同作用域互斥 | 说明 |
|---|---|---|---|
| `[S]` | 单选枚举 | 是 | 如脸部轮廓、空间投影、画幅比例 |
| `[O]` | 有序等级 | 是 | 带 `orderIndex`，不等同于生图模型可精确执行的数值 |
| `[M]` | 多选集合 | 否 | 如皮肤特征、服装工艺、后期视觉效果 |
| `[H]` | 层级分类 | 按维度定义 | 通过 `hierarchyGroup` / `parentEntryId` 组织父子类目 |
| `[N]` | 数值参数 | 按维度定义 | 支持 `customValue` 扩展具体数值 |
| `[T]` | 自由文本 | 否 | 开放内容槽位或文本扩展 |
| `[R]` | 对象引用/关系 | 按维度定义 | 如对象关系、主体落位、焦点对象 |
| `[C]` | 复合概念/快捷预设 | 否 | 必须通过 `composedOf` 关联原子项，支持一键展开 |

---

## 三、词库质量治理纪律（已接入 Vitest 自动化门禁）

1. **零虚假 `verified` 标注（规范第 12 条）**：凡未经真实生图实测验证的词条，统一使用 `reviewStatus: 'pending_review'`（或 `'draft'`），测试门禁禁止出现未经验证的 `verified`。
2. **精炼原子化生图表达**：`prompt.zh` 保持简洁（≤ 24 字），严禁“极具…感”“令人屏息”等文学散文修辞。
3. **单一概念唯一实体**：跨分类复用的概念（如第四层光学效果 `opt-halation` / `opt-chromatic-aberration` / `opt-vignetting` 与第五层 `l5-post-fx`）仅建一条规范实体，通过 `secondaryCategoryIds` 跨类挂载，严禁重复建词。
4. **严格区分工艺与最终视觉属性**：成型/加工/建模工艺等维度标记 `isProductionProcess: true`，与粗糙度/光泽/形态等最终视觉属性正交管理。
5. **保留高阶概念与复合快捷词**：第二层成熟艺术流派标记 `granularity: 'high_level'`，不强行拆解；第六部分复合词标记 `granularity: 'composite'` 并维护 `composedOf`、`typicalAssociations` 与 `occupiesDimensions`。
6. **禁止品牌/软件/艺术家凑数别名**：`aliases` 不允许包含具体商业软件、渲染器或胶片厂商名。

---

## 四、使用 `defineDim` 新增维度或词条

```ts
import { defineDim } from '../builders';

export const MY_CUSTOM_BUNDLE = defineDim(
  {
    id: 'surface_finish_accent',
    name: { zh: '表面修补工艺', en: 'Surface Repair Accent' },
    layer: 'visual_expression',
    categoryId: 'l4-processing-finish',
    type: 'M',
    defaultScope: 'props',
    isProductionProcess: true,
    description: '器物表面修复与点缀工艺',
  },
  [
    {
      id: 'craft-kintsugi',
      zh: '金缮修补',
      en: 'Kintsugi gold joinery',
      aliases: ['金缮', 'jinshan'],
      relations: { related: ['comp-glazed-ceramic'] },
    },
  ],
);
```

每次修改后运行：

```bash
npm run typecheck && npm test
```

`validateLexiconDataset()` 与 `lexiconQuality.test.ts` 将自动校验 Zod Schema、ID 唯一性、分类与层级一致性、`parentEntryId` / `composedOf` / `occupiesDimensions` / `relations` 引用完整性及全部质量门禁。
