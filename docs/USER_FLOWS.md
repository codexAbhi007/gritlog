# Gritlog — User Flows & Interaction Architecture

> **Status:** v0.9.0 / DB v11 Implemented Flow (Fade-In Splash → Intro → 7-Step Setup → Generate vs. Make Own Plan → Today + Workouts + Programs + Routines + More)
> **Note:** Active live workouts run inside **`ZenWorkoutModal`** with explicit minimize chevron (`ChevronDown`, no drag glitches), in-place **Pause/Resume**, auto-resume on set check, rest guards on uncompleted sets, circular SVG between-exercise rest timer with slide animations, previous-session `Last:` hints, real-time PR detection, wired `WorkoutSettings` toggles (`expo-keep-awake`, optional RPE, smart superset scroll, auto-rest), and crash-safe `AsyncStorage` recovery + ongoing Android notifications. Non-workout daily logs live in the **`+ Quick Log`** sheet on **`Today`**.

---

## 1. End-to-End Application Flow

```mermaid
flowchart TD
    Launch["App Launch (Android)"] --> Check{"Onboarding Completed? (Local Flag)"}

    Check -->|"No (First Launch)"| Welcome["Welcome Screen (Hero Kinetic Entry)"]
    Welcome -->|"Get Started"| Carousel["Details Entering Carousel"]
    Welcome -.->|"Already on gritlog web? Sign in with Google"| SignIn["Optional Google OAuth Restore"]

    subgraph Carousel["Setup Carousel (Progress Bar + Dot Indicator)"]
        S1["Step 1: Name, Age & Gender"]
        S2["Step 2: Units, Weight, Height, Waist & Week Start"]
        S3["Step 3: Activity Level"]
        S4["Step 4: Primary Goal"]
        S5["Step 5: Focus Areas (Front/Back Body Highlighter, M/F)"]
        S6["Step 6: Health & Joint Limitations (Optional)"]
        S7["Step 7: Target Weight & Milestones"]
        Choice{"Generate Plan or Make Own Plan?"}
        Cal["Plan Calibration Loader (Animated Generation)"]
        S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> Choice
        Choice -->|"Generate Plan"| Cal
    end

    Cal -->|"Opt-In Activate → Enter Gritlog"| Home["Dashboard (Today) + Docked Bottom Nav Bar"]
    Choice -->|"Make My Own Plan"| Home
    SignIn -.->|"Sync & Hydrate"| Home
    Check -->|"Yes (Returning User)"| Home

    Home --> QuickLog["+ Quick Log Sheet (Water, Meal, Body Metrics, opt-in Steps & HR)"]
    Home --> Workouts["Workouts History (Edit/Delete) + Live Workout Logger"]
    Home --> Programs["Programs (Periodized Engine + Custom Phase Chains)"]
    Home --> Routines["Routines & Splits (Active Toggle, Weekly Schedule, Base Templates)"]
    Home --> More["More Sheet (Exercises, Utilities Hub, Calculators, Fuel, Analysis, Settings, Backup)"]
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
   - Avatar + **first name only** + top-right **`+ Quick Log`** pill button (Water, Meal, Body Metrics, plus opt-in Step Count & Heart Rate)
   - Rolling 7-day circle strip + **Action Hero Card** (Active Program/Routine + `START` / `Log Manually` / `Something Else`)
   - **Activity Grid** heatmap (GitHub-style month & weekday labels, interactive accent-titled tooltips opening the shared `WorkoutDetailModal` with single-letter set badges, resetting to today on close) + **Last 7 Days** minutes bar chart
   - Compact **`WORKOUTS` / `WEIGHT` / `HR` (or `BMI`)** accent-titled tiles + **single concentric horseshoe arc dial** (Water / Steps with editable step amount & `ml`/`oz` unit) + **Daily Fuel** progress bars
   - **`Today` → Habits Card** (shown only when ≥ 1 active habit exists, right below Daily Fuel): quick 1-tap check-in / increment + tap to jump straight into **`Utilities → Habit Tracker`** (`DB v11`)
   - **`More → Utilities → Habit Tracker`** (`DB v11`): `All | Daily | Weekly | Quotas` pill filters, single-sheet composer (**`Check-in`** with `Build Routine / Avoid Habit` & `Daily / Multi / Weekly`, or **`Quota`** with non-overlapping units `min / hrs / pages / sessions / times`), curated lifestyle/discipline icons & focus areas (no water/steps/workouts/food duplicates), `STREAK / BEST / 30D RATE` strip, 14-week consistency matrix & scheduled alarm alerts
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
