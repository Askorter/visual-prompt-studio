# Visual Prompt Studio · 系统架构说明

本文档说明 **Visual Prompt Studio**（Phase 1）的分层架构、核心数据流、确定性编译管线以及面向后续阶段（Phase 2/3）的预留扩展点。

---

## 一、总体分层与解耦原则

系统严格遵循**领域层 → 数据层 → 纯函数引擎层 → 持久化与状态层 → 纯数据驱动视图层**的单向依赖结构，严禁在 UI 组件中硬编码任何词条、规则或编译逻辑：

```text
+-------------------------------------------------------------------+
|  UI Layer (src/components/*)                                      |
|  TopToolbar | LeftSidebar | CenterWorkspace | RightInspector      |
|  ConceptDetailDrawer | HistoryDrawer                              |
+---------------------------------+---------------------------------+
                                  | reads state / dispatches actions
                                  v
+-------------------------------------------------------------------+
|  State & Persistence (src/store/*, src/storage/*)                 |
|  Zustand Store (Undo/Redo, UI View State decoupled from Config)   |
|  IndexedDB via `idb` (localStorage fallback) + JSON Envelope      |
+-----------------+-------------------------------+-----------------+
                  |                               |
                  v                               v
+---------------------------------+  +------------------------------+
|  Declarative Rules Engine       |  |  Deterministic Compiler      |
|  (src/engine/rules/*)           |  |  (src/engine/compiler/*)     |
|  validatePromptConfig()         |  |  compilePrompt()             |
|  checkStrictModeAddition()      |  |  + ModelAdapter Interface    |
+-----------------+---------------+  +--------------+---------------+
                  |                                 |
                  +----------------+----------------+
                                   v
+-------------------------------------------------------------------+
|  Lexicon Registry & Data (src/lexicon/*)                          |
|  Categories + 5 Modular Layer Datasets + Search + Integrity Check |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|  Domain Layer (src/domain/*)                                      |
|  TypeScript Strict Types | Zod Schemas | Entity Scope Tree Model  |
+-------------------------------------------------------------------+
```

---

## 二、核心模块职责

### 1. 领域模型与作用域树（`src/domain/`）
- **`types.ts`**：定义 `PromptConfig`、`LexiconEntry`、`ScopeNode`、`SelectedParameter`、`ValidationReport`、`CompileResult` 等全量强类型接口，以及版本号常量 `SCHEMA_VERSION` / `LEXICON_VERSION`。
- **`schemas.ts`**：基于 Zod 对词库数据、工作台配置、导入导出信封（`SerializedConfigEnvelope`）进行运行时结构校验。
- **`scopeTree.ts`**：实现树状实体作用域模型，提供祖先/后代遍历、路径展示、自定义作用域创建与父级适用性继承逻辑（`isScopeApplicable`）。

### 2. 纯数据驱动知识库（`src/lexicon/`）
- 词条按五层拆分为独立模块（`layer1Content.ts` ~ `layer5Presentation.ts`），单一事实源保证同一概念只有唯一实体，同时支持通过 `secondaryCategoryIds` 挂载至多个分类视图。
- `createLexiconRegistry()` 构建 O(1) 索引表、支持中英文/拼音别名/标签多词检索、媒介适用性计算与渐进式披露过滤（`core` / `pro`）。
- `validateLexiconDataset()` 执行双重校验：Zod 字段结构校验 + 引用完整性校验（查重 ID、检查分类层级匹配、检查语义关系指针有效性）。

### 3. 声明式规则与冲突检测引擎（`src/engine/rules/`）
- **零硬编码规则对**：所有冲突、重叠、依赖与适用性均由词条元数据（`controlDimension`、`exclusiveInScope`、`conflictSeverity`、`applicableMedia`、`applicableScopes`、`relations`、`ambiguityNote`）动态推导。
- 严格区分**同作用域物理/结构冲突**与**跨作用域共存 / 艺术流派实验性张力**（`isExperimentalTension`）：
  - 同一 `controlDimension` 在不同作用域下互不报错（如陶瓷皮肤 + 亚麻服装 + 拉丝金属配饰）。
  - 艺术方向层（Layer 2）不同流派混搭标记为“实验性风格张力”，即使在严格模式下也不一刀切阻止。
- 每条诊断可附带声明式 `DiagnosticAction`，供 UI 一键执行修复（添加依赖、改绑作用域、声明辅助媒介、移除冲突项）。

### 4. 确定性提示词编译引擎（`src/engine/compiler/`）
纯函数签名：`compilePrompt(config, lexicon, options) -> CompileResult`。

编译管线：
1. **作用域树 DFS 排序**：建立稳定的父子遍历序号。
2. **有效参数解析**：分离正向/负向项，按作用域对应的有效媒介优先取 `mediaVariants`，否则取 `entry.prompt`。
3. **确定性规范排序**：按 `layerOrder → scopeOrder → categoryOrder → entry.id` 排序，与用户点击添加顺序完全无关，保证跨次运行与跨设备还原后逐字符一致。
4. **去重与适配器修饰**：经 `PromptModelAdapter` 处理 `subtle` / `normal` / `strong` 强度与排除区格式。
5. **多模式与多语言渲染**：支持 `keywords` / `structured` / `natural`（本地槽位语法组装器）/ `json` 与 `zh` / `en` / `bilingual` / `zh_subject_en_terms`。
6. **无注入保证**：当配置为空或仅含自由主体时，绝不自动补充任何画风、镜头或画质词。

### 5. 模型适配器扩展层（`src/engine/adapters/`）
- 定义 `PromptModelAdapter` 接口（`formatIntensity`、`formatNegativeBlock`）及注册表 `registerModelAdapter`。
- Phase 1 默认内置 `universalModelAdapter`，后续可扩展特定生图模型语法适配器而无需改动编译核心。

### 6. 本地持久化与状态解耦（`src/storage/`、`src/store/`）
- **配置状态与视图状态彻底解耦**：`compileOptions`（输出格式、输出语言、权重开关）与导航/搜索状态独立于 `PromptConfig`，切换输出语言或格式绝不修改配置数据，也不会污染撤销/重做栈。
- **IndexedDB + localStorage 双层兜底**：主存储使用 `idb` 写入 `visual-prompt-studio-db`（`workspace` 与 `history` 两个 Object Store），环境受限时自动回退至 `localStorage` 与内存态。

---

## 三、远期阶段预留接口（Phase 2 / Phase 3）

在 `src/domain/types.ts` 与 `src/domain/schemas.ts` 中已预留以下扩展点，确保后续演进无需破坏性重构：

- **实验变量锁定**：每个 `SelectedParameter` 已具备 `locked: boolean` 状态（UI 可切换锁定），`PromptConfig` 已预留 `lockedParams?: LockedParams`。
- **控制变量实验矩阵**：`PromptConfig` 已预留 `experimentMeta?: ExperimentMeta`（包含多轴候选词条 `ExperimentAxis[]`），可直接对接三阶段的笛卡尔积批量生成与图像对比视图。
- **模型语法适配器**：`src/engine/adapters/` 支持运行时注册新适配器并在 `CompileOptions.adapterId` 中选择。
- **多版本迁移**：所有导出 JSON 均携带 `schemaVersion` 与 `lexiconVersion`，导入器 `importConfigFromJson` 已预留版本差异检测与兼容提示通道。
