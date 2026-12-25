# Gritlog — Design System & Motion Language

> **Brand Direction:** *Chalk & Iron* — Industrial athletic minimalism. Tactile matte surfaces, crisp bone-white typography, high-visibility acid volt accents, and razor-sharp tabular numbers. Built to feel like precision hardware, **not** a generic AI-generated purple SaaS template.

---

## 1. Color System

### Dark Theme (Default — Gym Floor / OLED-First)

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg-canvas` | `#0B0C0B` | Root app & web background (warm matte iron black) |
| `--bg-surface` | `#141614` | Primary cards, bottom sheets, rows |
| `--bg-elevated` | `#1D201D` | Active inputs, modals, segmented pill containers |
| `--border-subtle` | `#262A26` | Hairline 1px dividers & card rims |
| `--border-strong` | `#393F39` | Focused inputs, active card outlines |
| `--ink-primary` | `#F3F1EA` | Headlines & primary text (Gym Chalk — warm, low-glare) |
| `--ink-secondary` | `#9FA49B` | Supporting copy, labels, axis ticks |
| `--ink-muted` | `#666B63` | Hints, placeholders, disabled states |
| `--accent-volt` | `#C8F135` | Primary CTA, active progress, completed sets, focus rings |
| `--accent-volt-ink` | `#0B0C0B` | Text/icons rendered *on top* of Volt (`~14.5:1` contrast) |
| `--accent-volt-soft` | `rgba(200, 241, 53, 0.12)` | Subtle active badge/pill wash |
| `--signal-burn` | `#FF5A36` | PR badges, active rest timer urgency, streaks, calorie overage |
| `--signal-burn-soft` | `rgba(255, 90, 54, 0.14)` | Subtle alert/PR wash |

### Macro & Data Visualization Palette
Harmonized specifically against `#0B0C0B` / `#141614`:

| Metric | Hex | Label |
| :--- | :--- | :--- |
| Protein | `#5CE1E6` | Cryo Cyan |
| Carbs | `#F7B955` | Amber Oats |
| Fat | `#FF7A8A` | Coral Berry |
| Hydration | `#6EA8FE` | Glacier Blue |
| Volume / Strength | `#C8F135` | Volt |

### Alternate Light Theme ("Paper & Chalk" — Implemented via `ThemeContext`)

Users can now customize both **Appearance** (`System` / `Light` / `Dark`) and **Accent Color** (20 curated swatches starting with default Acid Volt `#C8F135`) inside **Profile & Settings** — persisted locally in AsyncStorage. Each swatch carries a tuned darker 3D button bevel lip and WCAG-safe contrast ink.

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F4F2EC` | Warm unbleached paper |
| `--bg-surface` | `#FFFFFF` | Elevated crisp card |
| `--bg-elevated` | `#EAE7DF` | Subtle wells & segmented rails |
| `--border-subtle` | `#DDD9CE` | Hairline borders |
| `--ink-primary` | `#111311` | Primary text |
| `--ink-secondary` | `#555952` | Supporting text |
| `--accent-primary` | `#111311` | Solid ink button with `#C8F135` active indicators |
| `--signal-burn` | `#E04724` | PR / urgency accent tuned for light background contrast |

### Anti-Slop Visual Rules
- **NO** purple/indigo/pink mesh gradients.
- **NO** heavy blurred drop shadows or nested glassmorphism everywhere. Use **tonal elevation + 1px hairline rims** instead.
- **NO** excessive emoji clutter inside data cards; prefer crisp monochrome vector icons (e.g., `lucide-react` / `lucide-react-native`).
- **One focal accent per viewport.** Let Volt earn attention by staying rare and decisive.

---

## 2. Typography

| Role | Family (Mobile / Web) | Weight / Tracking | Notes |
| :--- | :--- | :--- | :--- |
| **Display / Hero** | Space Grotesk (or Bricolage Grotesque) | 600–700 / `-0.03em` to `-0.04em` | Confident, architectural, tight leading (`1.0–1.1`) |
| **UI / Body** | Inter / System Sans fallback | 400–600 / `-0.01em` | Legible at small gym-screen distances |
| **Numeric / Data / Labels** | JetBrains Mono | 500–700 / `+0.04em` uppercase micro-labels | **Always** enable `tabular-nums` (`font-variant-numeric: tabular-nums`) on weights, reps, timers, calories, and steps |

---

## 3. Spacing, Radius & Touch Ergonomics
- **Grid:** Strict `4px` base scale (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64`).
- **Card Radius:** `16px`–`20px` outer cards, `12px` inputs/buttons, `9999px` pills only for status chips and segmented switches.
- **Android Touch Targets:** Minimum `48 × 48 dp` interactive hit area (especially important with sweaty hands or gym straps!).
- **Safe Margins:** `20px` horizontal screen padding on mobile; max content width `1120px` on web marketing pages.

---

## 4. Motion Language — "Weighted Spring Physics"

The motion signature should feel **mechanical, decisive, and tactile** — like calibrated steel plates locking onto a bar. Avoid floaty ease-in-out web fades and cartoonish rubber bounce.

### Physics Presets (Target for Reanimated v3/v4 & CSS/Motion)
| Preset | Parameters | Usage |
| :--- | :--- | :--- |
| **Snap (Micro-press)** | `mass: 0.6, stiffness: 460, damping: 32` | Button press (`scale: 0.965`), toggle switch, pill selection |
| **Lock (Carousel / Layout)** | `mass: 0.85, stiffness: 320, damping: 28` | Onboarding step transitions, progress rail stretch, card expand |
| **Drop (Heavy Reveal)** | `mass: 1.0, stiffness: 260, damping: 26` | Bottom sheets, PR banner entrance, Welcome hero mark |
| **Crisp Exit** | `duration: 160ms, cubic-bezier(0.32, 0, 0.67, 0)` | Dismissals, departing carousel text (exits faster than entrances!) |

### Signature Punchy Interactions
1. **Kinetic Progress Rail:** Top bar during onboarding doesn't just jump width — the active segment stretches forward like tensioned elastic before locking cleanly into the next step.
2. **Staggered Masked Typography:** Headlines slide upward out of an invisible clip mask (`translateY: 18 -> 0`, `opacity: 0 -> 1`, 45ms stagger) — sharp, editorial, zero lag.
3. **Tactile Ruler Haptics:** On height/weight selection, every tick emits a subtle Android haptic tick (`Haptics.selectionAsync()`) while bold tabular digits smoothly tick into place.
4. **Set Completion "Lock-In":** Checking off a gym set flashes a hairline Volt border sweep, gives a crisp medium haptic pulse, and collapses the rest timer pill into view.
5. **Reduced Motion Compliance:** Always honor OS `prefers-reduced-motion` / `AccessibilityInfo.isReduceMotionEnabled`, degrading spatial slides into subtle 120ms opacity transitions.
