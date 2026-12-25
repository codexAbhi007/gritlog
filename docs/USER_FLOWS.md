# Gritlog — User Flows & Interaction Architecture

> **Status:** v0.4.0 Implemented Flow (Intro → 7-Step Setup → Today + Workouts + Routines + Exercises + More)
> **Note:** Active set-logging lives inside the dedicated **Active Workout Modal** (launched from `Today`, `Routines`, or `Workouts`). Completed sessions persist atomically to `workout_sessions` + `exercise_logs`. Routines now include **Universal Rest Timers** (OFF / 0s default), **Custom Per-Exercise Rest & Notes**, **`REPS` ↔ `REP RANGE`**, **`Select Set Type` sheet**, **`⋮` Exercise Options** (Move, Replace, Superset, Remove), and a built-in **Gym & Routine Guide** (`ⓘ`).

---

## 1. End-to-End Application Flow

```mermaid
flowchart TD
    Launch["App Launch (Android)"] --> Check{"Onboarding Completed? (Local Flag)"}

    Check -->|"No (First Launch)"| Welcome["Welcome Screen (Hero Kinetic Entry)"]
    Welcome -->|"Get Started"| Carousel["Details Entering Carousel"]
    Welcome -.->|"Later: I have an account"| SignIn["Optional Sign-In (Future)"]

    subgraph Carousel["Setup Carousel (Progress Bar + Dot Indicator)"]
        S1["Step 1: Name, Age & Gender"]
        S2["Step 2: Units, Weight, Height, Waist & Week Start"]
        S3["Step 3: Activity Level"]
        S4["Step 4: Primary Goal"]
        S5["Step 5: Focus Areas (Body-Part Multi-Select)"]
        S6["Step 6: Health & Joint Limitations (Optional)"]
        S7["Step 7: Target Weight & Milestones"]
        Cal["Plan Calibration Loader (Animated Calculation)"]
        S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> Cal
    end

    Cal -->|"Start Gritlog (Persist Locally)"| Home["Dashboard (Today) + Persistent Bottom Nav Bar"]
    SignIn -.->|"Sync & Hydrate"| Home
    Check -->|"Yes (Returning User)"| Home

    Home --> Workouts["Workouts History + Live Active Workout Logger"]
    Home --> Routines["Routines & Splits (Active Toggle, Weekly Schedule, Base Templates)"]
    Home --> Exercises["Exercises Library (897 Offline + Custom + Pin-Loaded)"]
    Home --> More["More Sheet (Fuel, Stats, Profile/Settings, Roadmap)"]
```

---

## 2. Screen-by-Screen Onboarding Carousel Specification

Every step uses **one focused decision per screen**, keyboard-safe layout, thumb-friendly bottom actions, back navigation without losing inputs, and haptic feedback on discrete selections.

### Screen 0 — Welcome Screen
- **Purpose:** Instant brand impression — confident, athletic, minimalist, zero clutter.
- **Visuals:** Dark matte iron canvas (`#0B0C0B`), animated typographic reveal of `gritlog` wordmark, crisp kinetic accent line, subtle geometric background rhythm (no generic stock gym photos or cheesy purple blobs).
- **Primary Action:** `GET STARTED` (Volt accent button, micro-press scale + haptic medium impact).
- **Secondary Action (Future):** `Sign in to sync` (muted ghost link, clearly marked optional — never blocks entry).
- **Microcopy:** *"Local-first. Zero noise. Log every rep and gram."*

### Step 1 — Identity & Personal Details
- **Progress Indicator:** Segmented kinetic rail (`1 / 6`) that stretches smoothly via spring physics.
- **Inputs:**
  - Preferred name / nickname (required, inline validation)
  - Gender / biological sex selector (pill cards — *Male, Female, Non-binary / Prefer not to say*; explain briefly why biological baseline helps optional BMR estimation, with respectful neutral fallback)
  - Date of birth / age wheel or quick numeric input (optional toggle if user prefers to skip exact DOB)
- **UX Detail:** Auto-focus name gently; clear keyboard dismissal; `Next` button illuminates with volt accent as soon as required fields are valid.

### Step 2 — Body Metrics (Height, Weight & Units)
- **Unit Toggle:** Snappy segmented pill (`KG / CM` vs `LB / FT·IN`) at top — switching animates values immediately and preserves underlying canonical precision.
- **Inputs:**
  - **Height:** Horizontal/vertical precision ruler slider (with crisp haptic ticks every unit) + tap-to-type fallback.
  - **Current Weight:** Tactile ruler or bold tabular-nums stepper (`±0.1` / `±1.0`).
  - **Optional:** Body fat % estimate (explicitly skippable with `"Skip"` pill).
- **Micro-animation:** Live silhouette / metric readout counter smoothly interpolates numeric values without jitter (`tabular-nums`).

### Step 3 — Primary Fitness Goal
- **Selection:** Large tactile stacked cards with bold icon + 1-line outcome:
  - `Build Muscle` (Hypertrophy / lean bulk)
  - `Lose Fat` (Cut / preserve strength)
  - `Get Stronger` (Strength / PR focus)
  - `Maintain & Recomp` (Body recomposition)
  - `General Fitness` (Consistency & conditioning)
- **Conditional Sub-control:** If *Lose Fat* or *Build Muscle* is chosen, slide in a sleek **target weight** & **pace** selector (Steady / Balanced / Aggressive) using layout spring animation.

### Step 4 — Activity Level & Training Experience
- **Activity Level** (outside the gym — used for TDEE estimation):
  - Sedentary / Lightly Active / Moderately Active / Very Active / Athlete
- **Training Experience:**
  - Beginner (< 1 yr) / Intermediate (1–3 yrs) / Advanced (3+ yrs)
- **UX Detail:** Concise everyday descriptions (e.g., *"Desk job + occasional walks"* instead of vague academic jargon).

### Step 5 — Training Rhythm & Nutrition Focus
- **Weekly Training Days:** Tactile 1–7 dot/pill selector (default highlights `4 days / wk`).
- **Preferred Tracking Mode** (multi-select or quick toggle):
  - Strength / Gym workouts
  - Calories & Macros
  - Water / Hydration
  - Body Weight & Measurements
- **Why this matters:** Keeps the Home dashboard minimal by surfacing *only* what the user actually cares about.

### Step 6 — Plan Calibration Summary ("Lock It In")
- **Purpose:** Rewarding payoff moment before entering the app.
- **Animated Reveal:** Brief calibrated pulse/count-up (~500–700 ms, skippable) revealing editable starting targets:
  - Daily Calorie Target (`kcal`, computed transparently with Mifflin-St Jeor baseline when sufficient info is provided, clearly labelled *Estimate — editable anytime*)
  - Protein / Carbs / Fat breakdown bar
  - Weekly gym goal (`4 sessions / week`)
- **Action:** `ENTER GRITLOG` — persists onboarding profile locally, flips `hasCompletedOnboarding = true`, and transitions into Home with a crisp horizontal push / shared accent handoff.
- **Privacy Note:** Subtle single-line badge: *"Stored privately on this device. No account required."*

---

## 3. Core Daily Loop Flows (Post-Onboarding)

1. **Today (Home Command Center):**
   - Greeting (`Good morning, <Name>`) + date strip + streak pill
   - **Action Hero Card:** Next scheduled workout (`START SESSION`) or active workout resume bar
   - **Fuel Ring / Linear Macro Bar:** Remaining kcal + Protein / Carbs / Fat quick progress
   - **Quick-Add Dock:** One-tap `+ Log Weight`, `+ Add Meal`, `+ Water`
2. **Active Gym Session Flow:**
   - Pick template or start empty session -> add exercises -> log sets with previous-session ghost values -> swipe to complete set -> haptic pop + automatic non-intrusive rest timer bar -> PR detection confetti-free kinetic flash -> finish summary card (volume, duration, PRs).
3. **Nutrition Logging Flow:**
   - Meals grouped cleanly (Breakfast, Lunch, Dinner, Snacks) -> search local/custom foods or instant `Quick Add kcal/P/C/F` -> copy yesterday's meal -> instant live recalc of daily remaining macros.
4. **Progress & Analytics Flow:**
   - Consistency heatmap, lift e1RM curves, bodyweight moving average (smooth trend vs daily noise), PR timeline.
5. **Optional Account & Web Sync Flow (Future Milestone):**
   - User opens Settings -> `Cloud Sync & Web Dashboard` -> chooses optional sign-in -> explicit explanation that local history will be backed up -> background batched upload -> generates link to view progress on Next.js web dashboard (`gritlog` on Vercel).

---

## 4. Edge Cases & UX Safeguards
- **Interrupted Onboarding:** Persist draft carousel inputs locally after each step so an accidental app close resumes seamlessly.
- **Skipped Optional Fields:** If user skips age/DOB or body fat %, compute safe manual-first targets or prompt them to set a custom calorie goal on Step 6 without crashing or blocking.
- **Validation Tone:** Short, direct, calm copy (*"Enter a valid height between 100–250 cm"*), never robotic error codes.
- **Keyboard & Android Back Button:** Intercept Android hardware back inside the carousel to step backwards (`Step N -> Step N-1`) rather than closing the app unexpectedly.
- **Reduced Motion:** If OS reduced motion is enabled, convert slide/spring transitions into crisp instant cross-fades (< 150 ms).
