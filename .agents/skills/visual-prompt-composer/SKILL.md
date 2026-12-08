---
name: visual-prompt-composer
description: >-
  Compose structured, conflict-checked visual art prompts and importable `.vps.json`
  configurations using Visual Prompt Studio's 5-layer pure-JSON lexicon (1,565 terms
  across 222 orthogonal dimensions). Activate when the user describes a visual idea,
  scene, character, style, or mood and wants the agent to select canonical lexicon
  entries, bind scopes, check semantic conflicts, or output compiled prompts / `.vps.json`.
---

# Visual Prompt Composer Skill

Use this skill to translate a user's natural-language visual idea into verified, orthogonal lexicon entries from `data/lexicon/`, validate them with the project's real rules engine, and output both ready-to-use prompts and (when helpful) an importable `.vps.json` file.

## Core Principles

1. **Progressive Discovery (Save Context):** Never read all `data/lexicon/*.json` files into context. Query on demand with `npm run lexicon -- ...`.
2. **Zero Hallucinated IDs:** Every `entryId` you output MUST be verified via `find`, `show-dim`, or `build-config`.
3. **Preserve User Free-Text Intent:** Put narrative descriptions (character story, specific props, concrete actions, scene narrative) into `content.subject` / `content.action` / `content.environment`. Use lexicon parameters for structured visual art control—never inject unrequested styles or quality fluff (`masterpiece`, `8k`, etc.).
4. **Use the Right Granularity:**
   - Prefer **high-level concepts** (`granularity: high_level`, e.g., `art-baroque`, `fstyle-semi-real-anime`, `scheme-cinematic`) when they capture the user's holistic aesthetic—do not force-decompose them.
   - Use **`[C]` composite shortcuts** (e.g., `comp-glazed-ceramic`, `comp-pleated-skirt`, `comp-cel-2d`) for common multi-attribute combos.
   - Drill down to **atomic parameters** only where the user wants fine-grained control.
5. **Leverage Scopes for Multi-Part & Cross-Media Scenes:**
   - Built-in scopes: `global`, `subject`, `character`, `face`, `skin`, `hair`, `body`, `outfit`, `accessories`, `props`, `background`, `environment`.
   - When mixing media (e.g., 3D subject + watercolor background), set `primaryMedium: "mixed_media"` (or primary medium + `auxiliaryMedia: [{ medium, scopeId }]`) and bind media/material parameters to their respective scopes.

---

## Standard 4-Step Workflow

### Step 1: Decompose the User's Idea into the 5 Layers
Map the request cleanly before searching:
- **Content (`content`):** Free-text `subject` / `action` / `environment` / `negativeFreeText`, plus structured garments, poses, expressions, or weather if explicitly requested.
- **Art Direction (`art_direction`):** Movements, regional traditions, anime/illustration lineages, worldviews, fashion aesthetics, overall mood.
- **Form & Structure (`form_structure`):** Representation level, facial stylization style (`facial_stylization_style`), proportions, silhouette, detail density.
- **Visual Expression (`visual_expression`):** Primary/auxiliary media, painting/printmaking/3D/photo techniques, base materials, surface gloss/roughness/optics, or composite shortcuts.
- **Presentation (`composition_presentation`):** Lighting scheme/sources, color palette/grading, composition, camera angle/focal length/DOF, presentation format, aspect ratio.

### Step 2: Query Canonical Entry IDs via Local CLI
Run targeted lookups inside `visual-prompt-studio/`:

```bash
# 1. Search by Chinese/English keyword, alias, or concept
npm run lexicon -- find <keyword>

# 2. Browse dimension catalog for a specific layer when unsure what exists
# Layers: content | art_direction | form_structure | visual_expression | composition_presentation
npm run lexicon -- list-dims <layer>

# 3. Inspect every option and explanation inside a specific dimension
npm run lexicon -- show-dim <dimensionId>
```

Append `--json` to any of the above commands when you want compact machine-readable output.

### Step 3: Validate & Compile via the Real Project Engine
Pass your structured selection JSON into `build-config` (via stdin or a temp file) to validate every `entryId`, check all declarative conflict/dependency rules, compile deterministically, and optionally write an importable `.vps.json` file:

```bash
npm run lexicon -- build-config --format structured --lang bilingual --out ./my-recipe.vps.json <<'EOF'
{
  "name": "示例方案名称",
  "primaryMedium": "mixed_media",
  "auxiliaryMedia": [
    { "medium": "cg_3d", "scopeId": "subject" },
    { "medium": "painting_2d", "scopeId": "background" }
  ],
  "content": {
    "subject": "一位神态沉静的东方女性人物",
    "action": "微微侧首",
    "environment": "午后古典庭院",
    "negativeFreeText": ["杂乱水印"]
  },
  "parameters": [
    { "entryId": "comp-hyperreal-char-render", "scopeId": "subject", "intensity": "strong" },
    { "entryId": "comp-glazed-ceramic", "scopeId": "skin", "intensity": "strong" },
    { "entryId": "mat-linen", "scopeId": "outfit" },
    { "entryId": "comp-impressionist-oil", "scopeId": "background" },
    { "entryId": "scheme-soft-diffuse", "scopeId": "global" },
    { "entryId": "ar-3-4", "scopeId": "global" }
  ]
}
EOF
```

Supported flags:
- `--format`: `structured` (default) | `keywords` | `natural` | `json`
- `--lang`: `bilingual` (default) | `zh` | `en` | `zh_subject_en_terms`
- `--out <path.vps.json>`: Optional path to save a ready-to-import Visual Prompt Studio configuration envelope (only write a file to disk if the user asked for an exported file, or save inside the workspace clearly and mention the path).
- `--json`: Return structured JSON containing validation diagnostics, compiled text, and envelope.

### Step 4: Resolve Any Blocking Conflicts & Present Clearly
1. Inspect the diagnostics returned by `build-config`.
   - Fix any `ERROR` diagnostics (e.g., same-scope `[S]`/`[O]` exclusivity clash, orthographic projection + focal length clash, or high-key + low-key clash) by adjusting scope or picking one coherent option.
   - Acknowledge intentional experimental `WARNING`s (e.g., cross-movement tension) only if the user explicitly wants that contrast.
2. Present to the user:
   - A concise grouped list of the **selected canonical entries** (`中文 / English`, `entryId`, `@scope`, intensity);
   - The **compiled prompt(s)** in the user's preferred format & language;
   - If generated, the clickable path to the `.vps.json` file (which they can load directly via the Studio UI's「导入」button for visual tweaking).
