# AGENTS.md — Visual Prompt Studio

This repository is **Visual Prompt Studio**, a local-first, model-agnostic visual art prompt workbench backed by a pure-JSON 5-layer visual art lexicon (`data/lexicon/`, 45 categories, 222 control dimensions, 1,565 entries).

## Repository Map

- `data/lexicon/*.json` — Canonical pure-JSON lexicon assets (source of truth; validated by `lexicon-module.schema.json`)
- `scripts/lexicon-cli.mjs` — Local CLI for searching, inspecting, validating, compiling, and exporting the lexicon
- `src/domain/` — Strict TypeScript types, Zod schemas, entity scope tree (`global`, `subject`, `character`, `face`, `skin`, `hair`, `body`, `outfit`, `accessories`, `props`, `background`, `environment`)
- `src/lexicon/` — JSON hydration loader, legacy v1.x ID map, search registry
- `src/interaction/` — Progressive UI view config layer (8 quick modules, 7 workspaces, dynamic priority, modular presets)
- `src/engine/` — Pure functional rules engine, deterministic prompt compiler (4 formats × 4 languages), local prompt reverse-parser, and inspiration randomizer
- `src/components/` — React 19 + Tailwind CSS v4 studio UI

## Working with the Lexicon (Mandatory Rules for Agents)

1. **Never invent or guess entry IDs.** Always verify canonical IDs via `npm run lexicon -- find <keyword>`, `list-dims`, or `show-dim <dimId>`.
2. **Respect 5-layer orthogonality:**
   - `content` (Layer 1): What exists in the scene (subject, character traits, hair, face anatomy, garments, pose, expression, environment).
   - `art_direction` (Layer 2): High-level aesthetic movements, traditions, animation/illustration lineages, worldviews, fashion aesthetics, mood. Keep high-level terms intact—do not decompose them.
   - `form_structure` (Layer 3): Representation level, shape language, proportions, facial stylization styles, complexity/detail.
   - `visual_expression` (Layer 4): Media, painting/printmaking/3D/photo techniques, production processes (`isProductionProcess`), base materials, coatings, surface optics, and `[C]` composite shortcuts.
   - `composition_presentation` (Layer 5): Light sources, lighting schemes, reusable base colors, color palettes/grading, composition, camera/projection/lens, post-FX, purpose, format, aspect ratio.
3. **Use scopes for multi-material or cross-media intent.** Bind distinct materials or expressions to separate scopes (`skin`, `outfit`, `accessories`, `subject`, `background`, etc.) rather than putting conflicting terms on `global`.
4. **Never inject unsolicited quality/style buzzwords** (e.g., `masterpiece`, `8k`, `best quality`) and never emit literal `"Mixed media"` filler text when `primaryMedium` is `mixed_media`.
5. **When editing `data/lexicon/*.json`:**
   - Every entry must keep concise `promptZh` (≤ 24 chars), honest `reviewStatus` (`pending_review` unless image-generation tested), and genuine non-boilerplate `concept` & `visualEffect` explanations.
   - Always run `npm run lexicon -- validate` and `npm test` after lexicon changes.

## Composing Visual Prompts from User Ideas

When the user asks you to select lexicon entries, compose a structured visual prompt, or generate an importable `.vps.json` recipe from a creative idea, activate and follow the project skill:

- `.agents/skills/visual-prompt-composer/SKILL.md`
