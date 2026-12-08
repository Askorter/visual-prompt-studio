# Visual Prompt Studio

**English** | [简体中文](./README.zh-CN.md)

A **local-first, model-agnostic** visual art prompt workbench.  
Unifies 2D painting, graphic art, printmaking, 3D CG, physical sculpture, photography, and character/garment/environment design into a structured visual parameter system—built for **precise creation, art learning, and controlled visual experimentation**.

> No login, no backend, zero external API calls. Runs completely offline in your browser.

---

## Key Features

- **Progressive Dual-Mode Workbench**: Starts in a calm **Quick Workbench** (8 core modules + 7 creation workspaces) for effortless daily creation; switch to **Pro Research Mode** in one click to access all 222 orthogonal control dimensions and 1,565 curated bilingual visual art terms.
- **Scoped Cross-Media Control**: Bind distinct media and materials to separate regions of an entity scope tree (e.g., `skin → glazed ceramic`, `outfit → linen`, `accessories → brushed metal`, `subject → hyperrealistic 3D`, `background → Impressionist oil painting`), with support for custom scopes.
- **Modular Style Presets & Inspiration Randomizer**: Apply presets globally or locally to specific scopes with live diff previews and locked-parameter protection; use the 3-level **Inspiration Randomizer** (`Coherent` / `Balanced` / `Wild`) or per-module dice to explore conflict-free combinations while preserving locked choices.
- **Local Prompt Reverse-Parser**: Paste existing Chinese, English, or mixed prompts (with weights, scope prefixes, and negative clauses) to automatically split free-text subjects and match structured lexicon entries—100% locally.
- **Deterministic Multi-Format Compiler & Built-in Art Glossary**: Compiles deterministically into 4 formats (`Keywords`, `Structured`, `Natural Language`, `JSON`) × 4 languages (`ZH`, `EN`, `Bilingual`, `ZH Subject + EN Terms`). All 1,565 entries include hand-authored art concept explanations and expected visual effects.
- **Agent-Native Skill & CLI**: Ships with [AGENTS.md](./AGENTS.md) and a project-scoped skill ([`.agents/skills/visual-prompt-composer/SKILL.md`](./.agents/skills/visual-prompt-composer/SKILL.md)), allowing AI coding agents to query real lexicon IDs on demand, validate semantic conflicts, and compile importable `.vps.json` configs directly from your natural-language ideas.

---

## Quick Start

Requires Node.js 18+.

```bash
# Install dependencies
npm install

# Start local dev server
npm run dev
```

### Common Commands

```bash
npm run typecheck           # Strict TypeScript check
npm test                    # Run automated test suite (41 tests)
npm run build               # Production build

# Local pure-JSON lexicon & Agent CLI
npm run lexicon -- stats                  # View layer & granularity statistics
npm run lexicon -- list-dims form_structure  # Browse control dimensions by layer
npm run lexicon -- show-dim lighting_scheme  # Inspect all options & concepts in one dimension
npm run lexicon -- find cel               # Search across all JSON lexicon files
npm run lexicon -- validate               # Validate JSON schema & referential integrity
npm run lexicon -- build-config           # Validate & compile JSON spec via the real engine
npm run lexicon -- export-csv             # Export UTF-8 CSV for Excel / Numbers review
```

---

## Project Structure

```text
visual-prompt-studio/
├── AGENTS.md            # Project rules & lexicon discipline for AI coding agents
├── .agents/skills/      # Project-scoped `visual-prompt-composer` Agent Skill
├── data/lexicon/        # Pure JSON lexicon assets (9 modules + categories.json + JSON Schema)
├── scripts/             # Zero-dependency lexicon search, validation & CSV export CLI
├── src/
│   ├── domain/          # Domain types, Zod schemas & entity scope tree model
│   ├── lexicon/         # JSON lexicon loader, legacy v1.x migration & search registry
│   ├── interaction/     # Progressive view config (quick modules, workspaces, priority, modular presets)
│   ├── engine/          # Declarative rules engine, deterministic compiler, prompt parser & randomizer
│   ├── storage/         # IndexedDB persistence & versioned JSON import/export
│   ├── store/           # Zustand state store with config-level undo/redo
│   └── components/      # Quick Workbench, Pro Mode & non-blocking drawers/modals
└── docs/                # System architecture & lexicon authoring guide
```

---

## Documentation

- **Architecture & Design Spec**: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- **Lexicon Authoring & Governance Guide**: [docs/LEXICON_GUIDE.md](./docs/LEXICON_GUIDE.md)
