# PreMailCheck: Brand Guidelines

**Version:** 1.0 (Locked)  
**Date:** 30 December 2026 (IST)  
**Founder:** Dineshkumar Manoharan (Dinesh / zwodden)  
**Domain:** `premailcheck.com`  
**Tagline:** *Every campaign deserves a preflight.*  
**Repository:** `github.com/zwodden/premailcheck`

**Public website:** `https://zwodden.github.io/premailcheck/`

---

> **How to use this document with other AI agents:**  
> Paste or attach this entire file at the start of any new chat. Every AI agent reading this file should immediately adopt the locked **PreMailCheck brand system (Graphite + Warm Paper + Emerald + Geist)**, tone of voice, compliance guardrails, and templates defined below.

---

## A. Brand Foundation & Core Identity
- **Product Name:** `PreMailCheck` (always CamelCase in prose; never *Pre-Mail Check* or *Premailcheck*).
- **Tagline:** *Every campaign deserves a preflight.*
- **Mission:** Prevent avoidable campaign mistakes before they reach real recipients.
- **Positioning:** A privacy-first, local-first, explainable pre-send QA platform for marketing operations, email developers, and agencies.
- **Business Model:** MIT-licensed free local core + optional paid cloud services.
- **Brand Archetype:** **The Precision Instrument** — calm, editorial, trustworthy, engineered, and quiet so the *email and its findings* always take center stage.
- **Guardrails:**
  - Never use employer or client data, logos, or internal templates.
  - Never guarantee perfect rendering, 100% inbox placement, or legal compliance.
  - Never trigger purchases, DNS changes, or repository edits without explicit founder approval.
  - Preserve `mail-gauge` CLI, rule IDs, and report schemas until an approved migration.

---

## B. Locked Color System
90% of any layout should remain calm neutrals (`#FAF9F6`, `#FFFFFF`, `#111827`). Color is reserved strictly for meaning—primary CTAs and semantic status signals.

### Core Brand & Neutral Palette
| Role | CSS Token | Hex | RGB | CMYK (approx.) | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Primary Ink** | `--pmc-ink` | `#111827` | `17, 24, 39` | `85, 76, 56, 70` | Headings, primary text, dark slides, dark UI |
| **Warm Paper Canvas** | `--pmc-canvas` | `#FAF9F6` | `250, 249, 246` | `1, 1, 2, 0` | Main page, doc, PDF & slide light background |
| **Card Surface** | `--pmc-surface` | `#FFFFFF` | `255, 255, 255` | `0, 0, 0, 0` | Email preview cards, finding panels, inputs |
| **Subtle Surface** | `--pmc-surface-alt` | `#F3F2EE` | `243, 242, 238` | `4, 3, 5, 0` | Table headers, code block headers, sidebars |
| **Hairline Border** | `--pmc-border` | `#E5E5E0` | `229, 229, 224` | `9, 7, 10, 0` | `1px solid` dividers & card borders |
| **Muted Text** | `--pmc-muted` | `#57534E` | `87, 83, 78` | `60, 56, 61, 34` | Secondary copy, captions, metadata |
| **Emerald Accent (Light UI)** | `--pmc-accent` | `#059669` | `5, 150, 105` | `82, 16, 71, 2` | Primary links, badges, accents on light |
| **Emerald Bright (Dark UI)** | `--pmc-accent-bright` | `#34D399` | `52, 211, 153` | `66, 0, 53, 0` | Primary CTAs, icons, highlights on dark |

### Semantic Status Colors (Always pair with an icon or text label)
| Status | Text / Icon Hex | Soft Background Tint | Border Hex | Meaning |
| :--- | :--- | :--- | :--- | :--- |
| **Pass / Success** | `#047857` | `#ECFDF5` | `#A7F3D0` | Verified checks and passing rules |
| **Warning / Potential Issue** | `#92400E` | `#FFFBEB` | `#FDE68A` | Uncertain risks needing human review |
| **Blocking / Error** | `#B91C1C` | `#FEF2F2` | `#FECACA` | Critical defects blocking send |

---

## C. Typography System
Both fonts are free and open-source (Google Fonts).
- **UI, Headings & Body:** **`Geist`** (fallback: `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`)
- **Code, Rule IDs & Metadata:** **`Geist Mono`** (fallback: `ui-monospace, SFMono-Regular, monospace`)
- **Wordmark Treatment:** `PreMailCheck` set in **Geist SemiBold (`600`)**, tracking `-0.025em`.

### Web & App Type Scale (16px Base)
| Element | Size | Weight | Line Height | Tracking | Font |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Display / Hero H1 | `48px` (`3rem`) | `700` Bold | `1.10` | `-0.03em` | Geist |
| Section H2 | `32px` (`2rem`) | `600` SemiBold | `1.20` | `-0.02em` | Geist |
| Card / Panel H3 | `20px` (`1.25rem`) | `600` SemiBold | `1.30` | `-0.01em` | Geist |
| Body | `16px` (`1rem`) | `400` Regular | `1.60` | `0em` | Geist |
| UI / Table / Button | `14px` (`0.875rem`) | `500` Medium | `1.40` | `0em` | Geist |
| Caption / Rule ID | `12px` (`0.75rem`) | `500` Medium | `1.30` | `+0.02em` | Geist Mono |

### Ready-to-Use CSS `:root` Tokens
```css
:root {
  --pmc-ink: #111827;
  --pmc-canvas: #FAF9F6;
  --pmc-surface: #FFFFFF;
  --pmc-surface-alt: #F3F2EE;
  --pmc-border: #E5E5E0;
  --pmc-muted: #57534E;
  --pmc-accent: #059669;
  --pmc-accent-bright: #34D399;
  --pmc-success: #047857;
  --pmc-success-bg: #ECFDF5;
  --pmc-warning: #92400E;
  --pmc-warning-bg: #FFFBEB;
  --pmc-error: #B91C1C;
  --pmc-error-bg: #FEF2F2;
  --pmc-font-sans: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --pmc-font-mono: "Geist Mono", ui-monospace, SFMono-Regular, monospace;
  --pmc-radius-sm: 6px;
  --pmc-radius-md: 10px;
  --pmc-radius-pill: 9999px;
}
```

---

## D. Logo System & SVG Assets
**Concept (V2):** An unbroken rounded envelope outline with the emerald preflight checkmark integrated inside the envelope. The mark replaces the former circular badge. The locked palette remains unchanged.

### Light Background SVG Mark (`#111827` + `#059669`)
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -70 320 320" fill="none" role="img" aria-label="PreMailCheck">
    <!-- Unbroken rounded rectangle envelope -->
    <rect x="0" y="0" width="280" height="180" rx="24" stroke="#111827" stroke-width="20" stroke-linejoin="round"/>
    <!-- Left upper flap line -->
    <path d="M7 7L91 85" stroke="#111827" stroke-width="20" stroke-linecap="round"/>
    <!-- Bottom folds -->
    <path d="M7 173L85 102M273 173L189 97" stroke="#111827" stroke-width="20" stroke-linecap="round"/>
    <!-- Emerald checkmark contained inside, hitting the inner top-right corner boundary -->
    <path d="M91 85L133 125L265 14" stroke="#059669" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/>
  
</svg>
```

### Dark Background SVG Mark (`#FFFFFF` + `#34D399`)
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -70 320 320" fill="none" role="img" aria-label="PreMailCheck">
    <!-- Unbroken rounded rectangle envelope -->
    <rect x="0" y="0" width="280" height="180" rx="24" stroke="#FFFFFF" stroke-width="20" stroke-linejoin="round"/>
    <!-- Left upper flap line -->
    <path d="M7 7L91 85" stroke="#FFFFFF" stroke-width="20" stroke-linecap="round"/>
    <!-- Bottom folds -->
    <path d="M7 173L85 102M273 173L189 97" stroke="#FFFFFF" stroke-width="20" stroke-linecap="round"/>
    <!-- Emerald checkmark contained inside, hitting the inner top-right corner boundary -->
    <path d="M91 85L133 125L265 14" stroke="#34D399" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/>
  
</svg>
```

**Clearspace & Minimum Size:**
- Keep at least `0.5×` the icon height as empty clearspace on all four sides.
- Minimum digital size: `16×16px` (favicon) or `24×24px` (UI header).
- Minimum horizontal wordmark width: `110px` digital / `28mm` print.

---

## E. Voice, Tone & Messaging Rules
- **Tone:** Direct, calm, practical, and honest. Write like a senior marketing operations architect giving a quick peer review.
- **Say:** *"Potential issue"*, *"Observed evidence"*, *"Recommended fix"*, *"Check locally without sign-in"*.
- **Avoid:** *"Guaranteed inbox placement"*, *"100% Outlook proof"*, *"Legally compliant"*, *"AI-powered magic"*.
- **Formatting:** Use crisp sentences, active verbs, and monospace for rule IDs (`PMC-IMG-004`), ESP tokens (`{{lead.First Name}}`), and file extensions (`.eml`, `.html`).

---

## F. Presentation / PPT Template Specs (`16:9` — `1280×720` or `13.33×7.5 in`)
- **Title & Closing Slides (Dark):** Background `#111827`, Title `#FFFFFF` (`Geist Bold 56–68pt`), Subtitle/Tagline `#34D399` (`24pt`), Metadata `#9CA3AF` (`14–16pt`).
- **Content Slides (Light):** Background `#FAF9F6`, Section Kicker `#059669` (`Geist Mono 12pt uppercase`), Slide Title `#111827` (`Geist SemiBold 32–36pt`), Body `#57534E` (`Geist Regular 16–18pt`), Cards `#FFFFFF` with `1px solid #E5E5E0` border and `10px` radius.
- **Margins:** `64px` top/bottom, `80px` left/right.
- **Footer:** Left: `PreMailCheck · premailcheck.com` (`10pt #57534E`) | Right: Slide Number (`Geist Mono 10pt #57534E`).

---

## G. PDF & Word Document (SOP / Report) Template Specs (`A4` / `US Letter`)
- **Page Background:** `#FFFFFF` (print-friendly) with `#FAF9F6` callout boxes.
- **Margins:** `20mm` (`0.8 in`) on all sides.
- **Header:** Left: Small logo + `PreMailCheck` | Right: Document ID & version in `Geist Mono 9pt #57534E`, bottom hairline `0.75pt solid #E5E5E0`.
- **Hierarchy:**
  - Document Title: `Geist Bold 24pt #111827`
  - H1: `Geist SemiBold 16pt #111827` (with subtle bottom border `#E5E5E0`)
  - H2: `Geist SemiBold 12.5pt #059669`
  - Body: `Geist Regular 10pt #111827` (`1.55` line height)
  - Tables: Header `#F3F2EE` with `Geist SemiBold 9pt #111827`; rows separated by `0.5pt solid #E5E5E0`.
  - Code / Evidence Blocks: `#F3F2EE` fill, `Geist Mono 8.5pt #111827`, `6px` radius.
- **Fallback for Word/Office if Geist isn't installed:** Use `Segoe UI` (headings/body) and `Consolas` (code/rule IDs).

---

## H. Standard Operating Procedure (SOP) Structure Template
Every PreMailCheck SOP should follow this exact 7-part minimal structure:
1. **Header Block:** SOP ID (`PMC-SOP-XXX`), Version, Owner, Last Reviewed Date, Status (`Draft` / `Approved`).
2. **Purpose:** One sentence explaining why this procedure exists.
3. **Scope & Guardrails:** What is covered and what is explicitly *not* authorized (e.g., no production sends, no PII upload).
4. **Prerequisites:** Required tools, inputs, or access level.
5. **Step-by-Step Procedure:** Numbered, concise actions with clear Pass/Fail checkpoints.
6. **Verification & Evidence:** Exact artifact, log, or report exported to prove completion.
7. **Rollback / Escalation:** What to do if a check fails or an error occurs.

---

## I. Imagery, Photography & AI Image Prompt Guide
- **Visual Style:** Clean, minimal, architectural, flat-lit or soft-daylight scenes on warm off-white (`#FAF9F6`) or deep graphite (`#111827`) surfaces.
- **Avoid:** Neon cyberpunk colors, cartoon robots, cluttered stock photos of smiling office teams, or glowing blue holograms.
- **Reusable AI Image Prompt Formula:**
  > *Minimal editorial product visual for PreMailCheck, precision instrument aesthetic, warm off-white `#FAF9F6` background, crisp `#FFFFFF` geometric email card with subtle `#E5E5E0` hairline border, tiny `#059669` emerald checkmark indicator, `#111827` graphite typography accent lines, generous negative space, flat natural studio lighting, ultra-clean vector-inspired realism, no neon, no clutter, no watermarks.*
- **Social / Dark Variant:** Swap background to `#111827` deep graphite and checkmark accent to `#34D399` bright emerald.

---

## J. Posters, Social Media & Marketing Asset Specs
- **LinkedIn / X Post Graphic:** `1200×628px` (landscape) or `1080×1080px` (square). Use `#FAF9F6` background with one bold `#111827` headline (max 8 words), one crisp UI snippet card (`#FFFFFF`), and `#059669` emerald tag (`PREMAILCHECK`).
- **Event / Meetup Poster (`A3` / `A2` / `1080×1920px` Story):**
  - Top 20%: Logo + `premailcheck.com`
  - Middle 50%: Massive bold headline (*"Every campaign deserves a preflight."*) + minimal envelope/check graphic or clean before/after email defect visual.
  - Bottom 30%: 3 short proof points + QR code (`#111827` on `#FFFFFF` with quiet border) pointing to `premailcheck.com/check`.
- **GitHub Social Preview:** `1280×640px`, dark `#111827` background, left-aligned wordmark + tagline in `#34D399`, subtle terminal-style preflight output card on the right.

---

## Implementation and licensing

The public brand is PreMailCheck. Keep the legacy package and command names, configuration keys, rule IDs, JSON/SARIF identifiers, and storage keys stable until an approved migration. Self-host the licensed Geist and Geist Mono fonts. No external font requests or analytics are required. For standalone HTML reports, use installed Geist and system fallbacks. The legacy PDF writer uses built-in Helvetica pending a Unicode-capable export update.
