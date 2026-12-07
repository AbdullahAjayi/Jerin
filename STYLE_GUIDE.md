# STYLE_GUIDE.md — Jerin Design System & Aesthetic Contract

> **Strict Build Contract:** Every UI component, layout, modal, input, and state in this project must adhere strictly to this document. No generic SaaS styling, no default unstyled primitives, and no purple/blue gradient templates are permitted.

---

## 1. Aesthetic Thesis

Jerin is a physical-grade, mobile-first utility designed to feel like a precision Swiss-Japanese digital notepad and ledger clipboard. When opened from a chaotic WhatsApp group on a spotty mobile connection, it communicates instant clarity, calm authority, and high legibility. The interface evokes warm, tactile stone paper, deep sumi carbon ink, ruled ledger lines, and a singular, authoritative sealing-wax vermilion accent. It is fast, tactile, and purposeful—every interaction feels deliberate and grounded.

---

## 2. Color Tokens

The color palette is deliberately physical: warm, non-sterile off-white surfaces, deep soot-black text, subtle warm-gray hairline rules, and a high-contrast vermilion stamp.

### Surface & Ink Tokens (Tailwind & CSS Variables)
| Token Name | CSS Variable | Hex Code | Purpose |
| :--- | :--- | :--- | :--- |
| `surface-canvas` | `--canvas` | `#FBF9F5` | Main document canvas (warm stone/paper) |
| `surface-card` | `--card` | `#FFFFFF` | Elevated sheets, cards, and modal panels |
| `surface-subtle` | `--subtle` | `#F4F0E8` | Secondary surfaces, input backgrounds, row hover |
| `surface-active` | `--active` | `#EDE7DC` | Pressed states, selected tags, subtle pills |
| `border-hairline` | `--border` | `#E6E1D6` | Primary dividers and 1px borders |
| `border-strong` | `--border-strong`| `#CEC7B8` | Focused inputs, emphasized containers |
| `ink-primary` | `--ink-primary` | `#191716` | Headings, primary names, high-contrast labels |
| `ink-secondary` | `--ink-secondary`| `#635F5A` | Descriptions, metadata, ledger numbers |
| `ink-tertiary` | `--ink-tertiary` | `#969188` | Placeholders, inactive icons, timestamps |

### Utility Accent (The "Stamp")
| Token Name | CSS Variable | Hex Code | Purpose |
| :--- | :--- | :--- | :--- |
| `accent-vermilion` | `--vermilion` | `#C83E23` | Primary CTA buttons, active state indicators |
| `accent-hover` | `--vermilion-hover`| `#B0341B` | Button hover and active press |
| `accent-surface` | `--vermilion-soft` | `#FDF1EE` | Highlighted own-entry background tint |
| `accent-border` | `--vermilion-border`| `#F7C7BD` | Highlighted own-entry hairline border |

### Restrained Semantic Status Tokens
| State | Text Color | Surface Tint | Border Color |
| :--- | :--- | :--- | :--- |
| **Open** | `#166534` (Deep Forest) | `#F0FDF4` (Mint Tint) | `#BBF7D0` |
| **Full** | `#9A3412` (Burnt Ochre) | `#FFF7ED` (Warm Amber) | `#FED7AA` |
| **Closed / Expired** | `#4B5563` (Slate Ash) | `#F3F4F6` (Cool Gray) | `#E5E7EB` |
| **Destructive / Error**| `#991B1B` (Crimson Ink) | `#FEF2F2` (Rose Wash) | `#FECACA` |

---

## 3. Typography System

The typography is built around high-contrast hierarchy: sharp human sans for readability paired with rigorous tabular monospace for the ledger index, access codes, and live counters.

### Font Pairing
- **Primary Text:** `Geist Sans`, system-ui, `-apple-system`, `sans-serif`
  - Crisp, neutral, high x-height for rapid mobile scanning.
- **Ledger Numerals & Codes:** `Geist Mono`, `ui-monospace`, `monospace`
  - Enforced with `tabular-nums` so numbers always align vertically.

### Type Scale & Hierarchy
- **Header Title:** `text-2xl font-bold tracking-tight text-[var(--ink-primary)] leading-tight` (Desktop: `text-3xl`)
- **Section Heading:** `text-sm font-semibold uppercase tracking-wider text-[var(--ink-secondary)]`
- **Body & Entry Names:** `text-[16px] font-medium text-[var(--ink-primary)] leading-snug` (prevents iOS auto-zoom)
- **Metadata & Subtext:** `text-xs text-[var(--ink-secondary)] font-normal`
- **Ledger Number:** `font-mono text-xs font-semibold tabular-nums text-[var(--ink-secondary)]`
- **Access Code Display:** `font-mono text-xl font-bold tracking-widest text-[var(--ink-primary)]`

---

## 4. Layout & Spacing Rules

- **Container Constraint:** Mobile-first single-column container max-width: `max-w-lg` (512px) centered horizontally on all screen sizes (`mx-auto px-4 py-6 sm:py-10`).
- **Surface Elevation:**
  - Standard Card: `bg-white border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(25,23,22,0.04)]`
  - Crisp, flat sheets—never deep diffuse drop-shadows.
- **Hairline Dividers:** `border-b border-[#E6E1D6]` (1px crisp dividing lines between ledger rows).
- **Interactive Targets:** Every tap target (button, link, entry removal button, copy trigger) is strictly minimum `44px` tall/wide to guarantee frictionless mobile tapping.
- **Button Tactile Motion:** `transition-transform duration-100 active:scale-[0.99] active:translate-y-[0.5px]`.

---

## 5. Component Specifications

### A. List Header
- Displays list title in deep sumi ink with crisp line wrapping.
- Optional description displayed directly underneath in secondary ink (`text-sm leading-relaxed`).
- Includes a top bar with the Jerin minimalist logo mark/home link and a live Status Pill.

### B. Status Pill
- Compact, pill-shaped badge: `px-2.5 py-0.5 rounded-full text-xs font-semibold border flex items-center gap-1.5`.
- Contains a 6px solid dot indicator:
  - Open: Green pulsating or solid dot `#16A34A`
  - Full: Orange solid dot `#EA580C`
  - Closed: Gray dot `#6B7280`
- Displays capacity count in monospace: e.g., `18 / 30 names` or `18 names`.

### C. Numbered Entry Row
- Structured as a horizontal ledger row:
  - **Index Column:** Fixed width `w-8 sm:w-10 text-right pr-3 font-mono text-xs text-[var(--ink-tertiary)] select-none tabular-nums`.
  - **Name Column:** `flex-1 font-medium text-[16px] text-[var(--ink-primary)] break-words py-3`.
  - **Action Column:** If the entry was added by the current browser device (`is_own = true`), shows a subtle, high-legibility "Remove" button (`text-xs text-stone-500 hover:text-red-700 p-2 min-h-[44px] flex items-center`).
  - **Own Entry Tint:** Light tinted background `bg-[#FDF8F6]` with a subtle left border highlight `border-l-2 border-[#C83E23]` for immediate personal recognition.

### D. Add-Name Input Bar
- Fixed or prominently positioned above the list with zero scrolling hunting.
- Features a clean, accessible input (`h-12 text-base px-3.5 bg-white border border-[#CEC7B8] rounded-lg focus:border-[#C83E23] focus:ring-1 focus:ring-[#C83E23] outline-none`).
- Accompanied by a bold primary button:
  - `bg-[#C83E23] hover:bg-[#B0341B] text-white font-semibold px-5 h-12 rounded-lg shadow-sm flex items-center justify-center gap-2`.
  - Disabled state during submission: `opacity-60 cursor-not-allowed` with inline micro-spinner and text: "Adding...".

### E. WhatsApp Action Bar & Share Drawer
- Prominent one-tap primary utilities:
  1. **Share to WhatsApp** (`bg-[#25D366] hover:bg-[#20BA5A] text-white font-medium h-11 px-4 rounded-lg flex items-center justify-center gap-2`).
  2. **Copy Link** (`bg-white border border-[#E6E1D6] text-[var(--ink-primary)] hover:bg-[#F4F0E8] h-11 px-4 rounded-lg font-medium`).
  3. **Copy Formatted List** (`bg-[#F4F0E8] hover:bg-[#EDE7DC] text-[var(--ink-primary)] border border-transparent h-11 px-4 rounded-lg font-mono text-xs font-semibold`).
- Tactile feedback: Instant tooltip or banner "Copied to clipboard!" with a 2-second timeout.

### F. Access Code Gate
- Clean, focused sheet with a short explanation: "This list is protected. Enter the access code to join."
- Monospaced, uppercase, letter-spaced input (`tracking-widest uppercase font-mono text-center text-xl h-14`).
- Helpful error message if incorrect with auto-clear and auto-focus.

### G. Empty States
- When a list has 0 entries:
  - Display an understated ledger notepad graphic or icon.
  - Heading: "No names added yet."
  - Microcopy: "Be the first to add your name above, or share the link to get started."

### H. Inline Feedback Banners
- Non-intrusive alert box above input:
  - Error: Light crimson background, dark red text, crisp 1px red border.
  - Info / Full: Light amber background with clear message: "This list has reached its limit of X names."

---

## 6. Anti-Patterns Checklist (Strictly Banned)

- ❌ **No AI sparkles, magic wands, or generative icons** (Jerin is a physical-grade, deterministic utility notepad, not an AI tool).
- ❌ **No purple or indigo gradients** (No `bg-gradient-to-r from-purple-500 to-indigo-600`).
- ❌ **No dark mode by default** (The tactile physical paper notepad identity is primary and light).
- ❌ **No glassmorphism or fuzzy blurs** (`backdrop-blur-md`, heavy opacity washes).
- ❌ **No generic marketing fluff** (No "Hero section", "Testimonials", "Pricing cards", "Features 3-column grid").
- ❌ **No unstyled raw browser alerts** (No `window.alert` or `window.prompt`).
- ❌ **No tiny tap targets** (No sub-44px links or icon-only buttons without adequate tap padding).
- ❌ **No unconstrained containers** (No wide tables spanning 1200px across a mobile screen).
- ❌ **No font mismatching** (No mixing serif with decorative display fonts; stick strictly to Geist Sans + Geist Mono).
- ❌ **No gap-prone numbering** (Never display database row IDs as item numbers).
