# Visual Prompt Studio

[English](./README.md) | **简体中文**

一个 **Local-First、模型无关** 的统一视觉艺术提示词工作台。  
将二维绘画、平面图形、版画印刷、三维 CG、实体雕塑、摄影艺术与角色/服装/环境设计整合为一套结构化的视觉参数系统，兼顾**精准创作、艺术概念学习与可控变量研究**。

> 无需登录、无后端服务、零外部 API 依赖，打开浏览器即可离线完整运行。

---

## 核心功能

- **渐进式双模式工作台**：默认提供简洁的「快捷工作台」（8 大核心模块 + 7 套创作场景工作空间），日常创作几步即可完成；需要精细控制时一键切入「专业研究模式」，访问全部 222 个正交控制维度与 1,565 条中英文视觉术语。
- **跨作用域精细绑定**：支持将不同表现媒介与材质绑定至不同实体区域（例如：`角色皮肤 → 釉面陶瓷`、`服装 → 亚麻`、`配饰 → 拉丝金属`、`主体 → 超写实三维`、`背景 → 印象派油画`），并支持自定义作用域节点。
- **模块化预设 & 随机灵感旋钮**：支持全局或局部作用域叠加风格预设（带实时差异预览与锁定保护）；内置三档发散度的「随机灵感」旋钮与单模块局部摇骰，自动避让硬冲突并保留已锁定参数。
- **文本提示词反解析导入**：直接粘贴现有中英文混合提示词（支持权重、作用域前缀与负向排除区），纯本地拆解为主体描述与可编辑的系统词条。
- **确定性多格式编译 & 艺术概念学习**：支持 4 种格式（关键词 / 结构化 / 自然语言 / JSON）× 4 种语言（中文 / English / 中英双语 / 中文主体+英文术语）；全部 1,565 个词条均配备人工撰写的艺术概念解释与预期视觉效果。
- **Agent 原生感知（`AGENTS.md` + Skill + CLI）**：内置 [AGENTS.md](./AGENTS.md) 与项目级技能 [`.agents/skills/visual-prompt-composer/SKILL.md`](./.agents/skills/visual-prompt-composer/SKILL.md)，让 AI Agent 能按需检索真实词库 ID、跑规则冲突校验，并直接根据你的自然语言想法编译出提示词与可导入工作台的 `.vps.json`。

---

## 快速开始

需要 Node.js 18+。

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev
```

### 常用命令

```bash
npm run typecheck           # 严格 TypeScript 类型检查
npm test                    # 运行自动化测试（41 项）
npm run build               # 生产环境构建

# 本地纯 JSON 词库与 Agent CLI
npm run lexicon -- stats                    # 查看词库分层与粒度统计
npm run lexicon -- list-dims form_structure # 按层浏览控制维度目录
npm run lexicon -- show-dim lighting_scheme # 查看单维度的全部选项与概念解释
npm run lexicon -- find 赛璐璐               # 跨文件快速定位词条所在 JSON 与维度
npm run lexicon -- validate                 # 校验全部 JSON 结构与引用完整性
npm run lexicon -- build-config             # 调用真实引擎校验并编译 Agent 生成的配置
npm run lexicon -- export-csv               # 导出 UTF-8 CSV 供 Excel / Numbers 审校
```

---

## 项目结构

```text
visual-prompt-studio/
├── AGENTS.md            # 面向 AI Agent 的项目规范与词库使用纪律
├── .agents/skills/      # 项目级 `visual-prompt-composer` 选词编排技能
├── data/lexicon/        # 纯 JSON 词库知识资产（9 个模块 + categories.json + JSON Schema）
├── scripts/             # 本地词库检索、校验与导出 CLI 工具
├── src/
│   ├── domain/          # 领域类型、Zod Schema、实体树作用域模型
│   ├── lexicon/         # JSON 词库加载器、旧版 ID 兼容映射、索引检索
│   ├── interaction/     # 交互视图配置层（快捷模块、工作空间、动态优先级、模块预设）
│   ├── engine/          # 规则校验引擎、确定性编译引擎、提示词反解析器、随机灵感引擎
│   ├── storage/         # IndexedDB 本地持久化与版本化 JSON 导入/导出
│   ├── store/           # Zustand 状态管理（含配置级撤销/重做）
│   └── components/      # 快捷工作台、专业模式与各类非阻塞抽屉/弹窗
└── docs/                # 系统架构方案与词库维护规范
```

---

## 文档导航

- **系统架构与设计方案**：[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- **词库结构与维护指南**：[docs/LEXICON_GUIDE.md](./docs/LEXICON_GUIDE.md)
