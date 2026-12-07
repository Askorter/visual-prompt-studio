# Visual Prompt Studio · 系统架构与设计方案

本文档详细说明 **Visual Prompt Studio（v2.0）** 的五层视觉艺术参数体系、知识体系与交互体系解耦设计、纯函数引擎管线、纯 JSON 知识资产组织与扩展接口。

---

## 一、核心设计原则

1. **艺术知识结构化、视觉语言参数化、提示词生成编译化、艺术组合实验化**。
2. **知识体系与交互体系严格分离**：底层词库保持高完整度与高原子性（45 分类 · 222 维度 · 1,565 词条），前端不将每个底层维度直接堆砌成默认可见控件，而是通过独立的交互视图配置层实现渐进式控制。
3. **Local-First & 模型无关**：零外部 API 与后端依赖，编译输出确定性可复现，严禁擅自注入未选择的风格或画质词。

---

## 二、五层视觉艺术参数体系（v2.0）

| 层级 | 核心问题 | 分类 / 维度 / 词条 | 职责边界 |
|---|---|---|---|
| 1. 内容设计层 | 画面中有什么 | 9 分类 · 69 维度 · 498 词条 | 开放式主体/动作/环境槽位 + 主体关系、角色基础、头发、面部、服装对象（含传统地域服饰）、动作姿态、视线表情、环境场景、36 项服装快捷复合词 |
| 2. 艺术方向层 | 遵循什么审美体系 | 9 分类 · 9 维度 · 156 词条 | 历史流派（35）、地域传统、漫动画、插画、数字游戏、世界观亚文化（区分历史 `Futurism` 与当代 `Futuristic aesthetic`）、时尚、雕塑产品、整体气氛（保留高阶语义不强行拆解） |
| 3. 造型结构层 | 对象具有什么形态 | 4 分类 · 26 维度 · 125 词条 | 再现与夸张程度、形体语言与轮廓、面部造型风格（10 类高阶动漫/写实/卡通面部原型）、人体比例与体格、结构复杂度与细节尺度 |
| 4. 视觉表现层 | 对象如何被视觉化 | 15 分类 · 64 维度 · 464 词条 | 7 类具体媒介（二维绘画、平面图形、版画印刷、三维 CG、实体雕塑、摄影、混合媒介）；严格分离制作工艺（`isProductionProcess`）与最终视觉属性；80+ 纯基础基材、织物、加工涂层（区分未指定与显式 `裸露基材`）、光学磨损、力学、纹样及材质/绘画/渲染复合快捷词 |
| 5. 画面呈现层 | 最终画面如何组织 | 8 分类 · 54 维度 · 322 词条 | 光源设计、光影布光、全局可复用基础颜色系统、配色色板、构图、观察视角与镜头（正交投影与灭点透视/焦距互斥）、后期视觉效果（跨类复用第四层光学实体不重复建词）、作品用途、呈现形式与画幅比例 |

此外，全库包含 **106 个 `[C]` 复合快捷概念**（通过 `composedOf` 关联底层原子参数，支持一键展开编辑与同作用域维度冲突检测），所有 1,565 条词条均配备人工撰写的艺术概念解释（`concept`）与预期视觉效果（`visualEffect`），且遵循诚实审核规范（未经真实生图实测的词条默认标记为 `pending_review`）。

---

## 三、总体分层与单向依赖

```text
+----------------------------------------------------------------------+
|  UI Layer (src/components/*)                                         |
|  QuickWorkbench | CenterWorkspace | LeftSidebar | RightInspector     |
|  TopToolbar | CommandSearchModal | PresetDiffModal | PromptImport    |
|  ConceptDetailDrawer | HistoryDrawer                                 |
+-----------------------------------+----------------------------------+
                                    | reads state / dispatches actions
                                    v
+----------------------------------------------------------------------+
|  Interaction View Layer (src/interaction/*)  [与词库与编译完全解耦]    |
|  8 Quick Modules | 7+ Workspaces | Dynamic Priority | Modular Presets|
|  Preset Diff Engine | Cross-Granularity Command Search               |
+-----------------------------------+----------------------------------+
                                    |
                                    v
+----------------------------------------------------------------------+
|  State & Persistence (src/store/*, src/storage/*)                    |
|  Zustand Store (Config Undo/Redo, Provenance, Return Navigation)     |
|  IndexedDB via `idb` (localStorage fallback) + v1.x -> v2.0 Migration|
+----------+------------------+------------------+---------------------+
           |                  |                  |
           v                  v                  v
+------------------+ +------------------+ +----------------------------+
| Rules Engine     | | Prompt Compiler  | | Parser & Randomizer        |
| (engine/rules)   | | (engine/compiler)| | (engine/parser, randomizer)|
| 冲突/层级/复合校验| | 4格式×4语言+适配器| | 本地提示词反解析 / 灵感旋钮 |
+----------+-------+ +--------+---------+ +-------------+--------------+
           +------------------+-------------------------+
                              v
+----------------------------------------------------------------------+
|  Lexicon Loader & Pure JSON Assets (src/lexicon/* + data/lexicon/*)  |
|  9 Pure JSON Modules + categories.json + JSON Schema + CLI Tool      |
+-----------------------------------+----------------------------------+
                                    |
                                    v
+----------------------------------------------------------------------+
|  Domain Layer (src/domain/*)                                         |
|  Strict Types | ControlDimensionMeta | Zod Schemas | Scope Tree      |
+----------------------------------------------------------------------+
```

---

## 四、核心子系统设计

### 1. 领域模型与树状实体作用域（`src/domain/`）
- **`ControlDimensionMeta`**：将控制维度提升为一等公民，显式区分 `[S]` 单选枚举、`[M]` 多选集合、`[O]` 有序等级、`[H]` 层级分类、`[N]` 数值、`[T]` 自由文本、`[R]` 关系与 `[C]` 复合概念。
- **`ScopeNode` 作用域树**：预设 `global` → `subject`（`character` → `face` / `skin` / `hair` / `body`、`outfit`、`accessories`、`props`）、`background`、`environment`，支持运行时新增自定义作用域并自动继承父级适用性。
- **来源透明度（`ParameterSource`）**：每个已选参数记录 `user`（手动）、`preset`（预设引入）或 `derived`（复合词展开 / 随机灵感推导）。

### 2. 纯 JSON 知识资产与加载器（`data/lexicon/` + `src/lexicon/`）
- 词条数据以紧凑的纯 JSON 格式存于 `data/lexicon/*.json`，配合 `lexicon-module.schema.json` 提供编辑器自动补全，并由 `scripts/lexicon-cli.mjs` 提供本地检索、校验、统计与 CSV 导出。
- 运行时经 `hydrateLexiconModule()` 水合为规范的 `LexiconDataset`，并按层拆分为独立 Vite 分包；内置 52 条 `LEGACY_ID_MAP` 自动兼容 v1.x 旧版保存配置。

### 3. 渐进式交互视图层（`src/interaction/`）
- **四级控制粒度**：完整配方 → 高阶概念 → 模块常用维度 → 底层原子参数，全部共享同一份底层 `PromptConfig`。
- **创作场景工作空间**：内置通用创作、角色设计、服装设计、艺术插画、三维艺术、摄影艺术、环境设计 7 套场景并支持自定义场景，切换场景只调整模块顺序与推荐优先级，绝不删除已有配置。
- **动态优先级引擎**：根据工作空间、媒介、主体线索、收藏与使用频次动态计算展示优先级，绝不改变词库定义或编译结果。
- **模块化预设与差异预览**：支持全局/局部作用域应用、叠加合并/局部覆盖/整单替换、严格保护 `locked` 参数与单步撤销。

### 4. 纯函数核心引擎（`src/engine/`）
- **声明式规则引擎（`engine/rules`）**：零硬编码规则对，自动检测正负矛盾、精确重复、`[H]` 上下位层级重复、`[S]/[O]` 同作用域单选互斥、`[C]` 复合词 vs 原子参数维度竞争（附一键展开动作）、`requires` 前置依赖、媒介与作用域适用性，并将跨流派与跨媒介混搭视为实验性张力而非硬错误。
- **确定性编译引擎（`engine/compiler`）**：按 `layerOrder → scopeOrder → categoryOrder → entry.id` 规范排序，相同配置跨次运行逐字符一致；选择 `mixed_media` 时绝不输出无意义的 `"Mixed media"` 填充词。
- **本地提示词反解析器（`engine/parser`）**：支持中英混排、权重语法、作用域前缀与负向排除区的纯本地拆分与词库精准/别名/相似匹配。
- **随机灵感旋钮（`engine/randomizer`）**：支持 `克制 / 平衡 / 实验跨界` 三档发散度与单模块局部摇骰，抽取过程中自动避让同作用域硬冲突，严格保留主体自由文本、负向项与所有已锁定参数。

---

## 五、远期扩展预留接口

- **单/多变量控制实验**：`SelectedParameter.locked`、`PromptConfig.lockedParams` 与 `PromptConfig.experimentMeta`（`ExperimentAxis[]`）已就绪，可直接对接笛卡尔积批量实验矩阵与结果对比视图。
- **模型语法适配器**：`src/engine/adapters/` 支持通过 `registerModelAdapter` 注册特定生图模型语法规则而不改动编译核心。
- **运行时外部词库叠加包**：纯 JSON Schema 与 `createLexiconRegistry()` 天然支持后续扩展运行时导入自定义词库包。
