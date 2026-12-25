import type { ActivityLevel, Gender } from './profile';

export type CalculatorId =
  | 'bmi'
  | 'body_fat'
  | 'bmr'
  | 'ideal_weight'
  | 'lbm'
  | 'one_rm'
  | 'heart_rate';

export const CALCULATOR_TABS: { id: CalculatorId; label: string; short: string }[] = [
  { id: 'bmi', label: 'BMI & Weight', short: 'BMI' },
  { id: 'body_fat', label: 'Body Fat %', short: 'Body Fat' },
  { id: 'bmr', label: 'BMR & Burn', short: 'BMR' },
  { id: 'ideal_weight', label: 'Ideal Weight', short: 'Ideal Wt' },
  { id: 'lbm', label: 'Lean Mass', short: 'Lean Mass' },
  { id: 'one_rm', label: '1-Rep Max', short: '1RM' },
  { id: 'heart_rate', label: 'Heart Rate', short: 'HR Zones' },
];

export const CALCULATOR_GUIDES: Record<
  CalculatorId,
  { title: string; summary: string; formula: string; importance: string }
> = {
  bmi: {
    title: 'Body Mass Index (BMI)',
    summary:
      'A screening ratio of body weight to height used by the WHO to classify adults from underweight to obese.',
    formula: 'BMI = weight (kg) ÷ height (m)²\nBMI Prime = BMI ÷ 25\nPonderal Index = weight (kg) ÷ height (m)³',
    importance:
      'Quickly flags broad weight-related health risk, though muscular lifters can score high without excess fat. Always pair with waist size or body fat %.',
  },
  body_fat: {
    title: 'Body Fat % (U.S. Navy)',
    summary:
      'Estimates total body fat percentage from simple tape measurements — no calipers or DEXA scan required.',
    formula:
      'Male: 495 ÷ (1.0324 − 0.19077·log₁₀(waist − neck) + 0.15456·log₁₀(height)) − 450\nFemale: adds hip circumference to the waist term.',
    importance:
      'Tracks real fat loss vs. muscle retention far more accurately than scale weight or BMI alone.',
  },
  bmr: {
    title: 'Basal Metabolic Rate (BMR)',
    summary:
      'The daily energy your body spends purely at rest to power organs, breathing, and cell repair.',
    formula:
      'Mifflin-St Jeor (default): 10·kg + 6.25·cm − 5·age + (+5 male / −161 female)\nKatch-McArdle (if BF% known): 370 + 21.6·leanMass(kg)',
    importance:
      'Anchors your true baseline energy burn before multiplying by activity level (sedentary 1.2× up to athlete 1.9×).',
  },
  ideal_weight: {
    title: 'Ideal Body Weight',
    summary:
      'Compares four classic height-based equations alongside the healthy WHO BMI range.',
    formula:
      'Base weight at 5 ft + per-inch increment:\nRobinson (1983), Miller (1983), Devine (1974), and Hamwi (1964).',
    importance:
      'Gives a rough population midpoint from height alone — frame size and muscle mass naturally shift your personal sweet spot.',
  },
  lbm: {
    title: 'Lean Body Mass & FFMI',
    summary:
      'Total body weight minus fat mass — muscle, bone, organs, and water — plus your height-normalized muscularity index (FFMI).',
    formula:
      'Uses Boer, James, and Hume equations (or exact weight × (1 − BF%) if body fat is entered).\nFFMI = lean mass (kg) ÷ height (m)²',
    importance:
      'Essential for confirming strength gains come from muscle growth while keeping fat gain in check during cuts or bulks.',
  },
  one_rm: {
    title: 'One-Rep Max (1RM)',
    summary:
      'Estimates the heaviest single clean repetition you could lift from a submaximal working set (1–20 reps).',
    formula:
      'Averages Brzycki (w × 36 ÷ (37 − r)), Epley (w × (1 + r ÷ 30)), and Wathan equations.',
    importance:
      'Lets you safely program % training loads (70–85% hypertrophy, 85–95% strength) and track PR trends without testing risky max singles.',
  },
  heart_rate: {
    title: 'Target Heart Rate Zones',
    summary:
      'Divides cardio intensity into 5 BPM training zones tailored to your age and resting heart rate.',
    formula:
      'Tanaka Max HR = 208 − (0.7 × age)\nKarvonen Zone = RHR + (Max HR − RHR) × intensity%',
    importance:
      'Helps pace workouts intentionally — Zone 2 builds aerobic endurance, while Zones 4–5 target peak cardiovascular power.',
  },
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

/* -------------------------------------------------------------------------- */
/* 1. BMI, BMI Prime, Ponderal Index & Healthy Weight Range                   */
/* -------------------------------------------------------------------------- */

export interface BmiResult {
  bmi: number;
  bmiPrime: number;
  ponderalIndex: number;
  healthyMinKg: number;
  healthyMaxKg: number;
  category: 'Underweight' | 'Normal Weight' | 'Overweight' | 'Obese';
  color: string;
  interpretation: string;
}

export function calcBmi(weightKg: number, heightCm: number): BmiResult | null {
  if (!(weightKg > 0) || !(heightCm > 0)) return null;
  const hM = heightCm / 100;
  const bmi = weightKg / (hM * hM);
  const bmiPrime = bmi / 25;
  const ponderalIndex = weightKg / (hM * hM * hM);
  const healthyMinKg = 18.5 * hM * hM;
  const healthyMaxKg = 24.9 * hM * hM;

  let category: BmiResult['category'] = 'Normal Weight';
  let color = '#34D399';
  let interpretation =
    'Your BMI sits inside the standard healthy range (18.5–24.9). Combine this with waist and strength trends for the full picture.';

  if (bmi < 18.5) {
    category = 'Underweight';
    color = '#38BDF8';
    interpretation =
      'Below the standard healthy range. If unintended, prioritize progressive resistance training and consistent recovery.';
  } else if (bmi >= 25 && bmi < 30) {
    category = 'Overweight';
    color = '#F7B955';
    interpretation =
      'Above the standard cut-off — note that muscular lifters often register here with low body fat. Cross-check with Body Fat % and waist size.';
  } else if (bmi >= 30) {
    category = 'Obese';
    color = '#F43F5E';
    interpretation =
      'In the elevated health-risk bracket by BMI alone. Pair this with waist circumference and steady, sustainable training habits.';
  }

  return {
    bmi: r1(bmi),
    bmiPrime: r2(bmiPrime),
    ponderalIndex: r1(ponderalIndex),
    healthyMinKg: r1(healthyMinKg),
    healthyMaxKg: r1(healthyMaxKg),
    category,
    color,
    interpretation,
  };
}

/* -------------------------------------------------------------------------- */
/* 2. Body Fat % (U.S. Navy Method)                                           */
/* -------------------------------------------------------------------------- */

export interface BodyFatResult {
  bodyFatPct: number;
  fatMassKg: number;
  leanMassKg: number;
  category: 'Essential' | 'Athletes' | 'Fitness' | 'Average' | 'Elevated';
  color: string;
  bands: { label: string; range: string; min: number; max: number; color: string }[];
  interpretation: string;
}

export function calcNavyBodyFat(params: {
  gender: Gender;
  weightKg: number;
  heightCm: number;
  neckCm: number;
  waistCm: number;
  hipCm?: number;
}): BodyFatResult | null {
  const { gender, weightKg, heightCm, neckCm, waistCm, hipCm = 0 } = params;
  const isFemale = gender === 'female';
  if (!(weightKg > 0) || !(heightCm > 0) || !(neckCm > 0) || !(waistCm > 0)) return null;

  let pct = 0;
  if (isFemale) {
    if (!(hipCm > 0) || waistCm + hipCm <= neckCm) return null;
    pct =
      495 /
        (1.29579 -
          0.35004 * Math.log10(waistCm + hipCm - neckCm) +
          0.221 * Math.log10(heightCm)) -
      450;
  } else {
    if (waistCm <= neckCm) return null;
    pct =
      495 /
        (1.0324 -
          0.19077 * Math.log10(waistCm - neckCm) +
          0.15456 * Math.log10(heightCm)) -
      450;
  }

  const clamped = Math.max(3, Math.min(60, pct));
  const fatMassKg = weightKg * (clamped / 100);
  const leanMassKg = weightKg - fatMassKg;

  const bands = isFemale
    ? [
        { label: 'Essential', range: '10–13%', min: 10, max: 14, color: '#38BDF8' },
        { label: 'Athletes', range: '14–20%', min: 14, max: 21, color: '#34D399' },
        { label: 'Fitness', range: '21–24%', min: 21, max: 25, color: '#C8F135' },
        { label: 'Average', range: '25–31%', min: 25, max: 32, color: '#F7B955' },
        { label: 'Elevated', range: '32%+', min: 32, max: 45, color: '#F43F5E' },
      ]
    : [
        { label: 'Essential', range: '2–5%', min: 2, max: 6, color: '#38BDF8' },
        { label: 'Athletes', range: '6–13%', min: 6, max: 14, color: '#34D399' },
        { label: 'Fitness', range: '14–17%', min: 14, max: 18, color: '#C8F135' },
        { label: 'Average', range: '18–24%', min: 18, max: 25, color: '#F7B955' },
        { label: 'Elevated', range: '25%+', min: 25, max: 38, color: '#F43F5E' },
      ];

  let activeBand = bands[bands.length - 1];
  for (const b of bands) {
    if (clamped < b.max) {
      activeBand = b;
      break;
    }
  }

  const interpretationByBand: Record<BodyFatResult['category'], string> = {
    Essential: 'Very low body fat near physiological minimums — difficult to sustain long-term.',
    Athletes: 'Lean, athletic body composition typically seen in competitive athletes.',
    Fitness: 'Defined, sustainable fitness range with strong health markers.',
    Average: 'Typical healthy adult range. Great starting point for body recomposition.',
    Elevated: 'Higher body fat percentage. Steady weekly activity and strength training pay off strongly here.',
  };

  return {
    bodyFatPct: r1(clamped),
    fatMassKg: r1(fatMassKg),
    leanMassKg: r1(leanMassKg),
    category: activeBand.label as BodyFatResult['category'],
    color: activeBand.color,
    bands,
    interpretation: interpretationByBand[activeBand.label as BodyFatResult['category']],
  };
}

/* -------------------------------------------------------------------------- */
/* 3. BMR & Daily Energy Expenditure (Non-food metabolic baseline)            */
/* -------------------------------------------------------------------------- */

export interface BmrResult {
  mifflin: number;
  harris: number;
  katch: number | null;
  tiers: { key: ActivityLevel | 'bmr'; label: string; desc: string; kcal: number }[];
  interpretation: string;
}

export function calcBmr(params: {
  gender: Gender;
  age: number;
  weightKg: number;
  heightCm: number;
  bodyFatPct?: number | null;
}): BmrResult | null {
  const { gender, age, weightKg, heightCm, bodyFatPct } = params;
  if (!(age > 0) || !(weightKg > 0) || !(heightCm > 0)) return null;

  const sexOffset = gender === 'male' ? 5 : gender === 'female' ? -161 : -78;
  const mifflin = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset);

  const harris = Math.round(
    gender === 'female'
      ? 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.33 * age
      : 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age,
  );

  const katch =
    bodyFatPct && bodyFatPct > 2 && bodyFatPct < 60
      ? Math.round(370 + 21.6 * (weightKg * (1 - bodyFatPct / 100)))
      : null;

  const base = katch ?? mifflin;

  const tiers: BmrResult['tiers'] = [
    { key: 'bmr', label: 'Resting (BMR)', desc: 'Complete rest Baseline', kcal: base },
    { key: 'sedentary', label: 'Sedentary', desc: 'Little or no exercise', kcal: Math.round(base * 1.2) },
    { key: 'light', label: 'Lightly Active', desc: '1–3 days / week', kcal: Math.round(base * 1.375) },
    { key: 'moderate', label: 'Moderate', desc: '4–5 days / week', kcal: Math.round(base * 1.55) },
    { key: 'very', label: 'Very Active', desc: '6–7 intense days', kcal: Math.round(base * 1.725) },
    { key: 'athlete', label: 'Athlete', desc: '2×/day or physical job', kcal: Math.round(base * 1.9) },
  ];

  return {
    mifflin,
    harris,
    katch,
    tiers,
    interpretation:
      'BMR is the energy your body burns purely at rest to power organs and breathing. Your total daily burn scales sharply with training frequency and daily steps.',
  };
}

/* -------------------------------------------------------------------------- */
/* 4. Ideal Weight (4 Classic Formulas + Healthy BMI Range)                   */
/* -------------------------------------------------------------------------- */

export interface IdealWeightResult {
  averageKg: number;
  healthyMinKg: number;
  healthyMaxKg: number;
  formulas: { name: string; kg: number }[];
  interpretation: string;
}

export function calcIdealWeight(gender: Gender, heightCm: number): IdealWeightResult | null {
  if (!(heightCm > 0)) return null;
  const inches = heightCm / 2.54;
  const over60 = Math.max(0, inches - 60);
  const isFemale = gender === 'female';

  const robinson = isFemale ? 49 + 1.7 * over60 : 52 + 1.9 * over60;
  const miller = isFemale ? 53.1 + 1.36 * over60 : 56.2 + 1.41 * over60;
  const devine = isFemale ? 45.5 + 2.3 * over60 : 50 + 2.3 * over60;
  const hamwi = isFemale ? 45.5 + 2.2 * over60 : 48 + 2.7 * over60;

  const hM = heightCm / 100;
  const healthyMinKg = 18.5 * hM * hM;
  const healthyMaxKg = 24.9 * hM * hM;

  const formulas = [
    { name: 'Robinson', kg: r1(robinson) },
    { name: 'Miller', kg: r1(miller) },
    { name: 'Devine', kg: r1(devine) },
    { name: 'Hamwi', kg: r1(hamwi) },
  ];
  const averageKg = r1(formulas.reduce((a, f) => a + f.kg, 0) / formulas.length);

  return {
    averageKg,
    healthyMinKg: r1(healthyMinKg),
    healthyMaxKg: r1(healthyMaxKg),
    formulas,
    interpretation:
      'Classical equations estimate a population midpoint from height alone. Treat them as a rough reference band — bone frame and muscle mass shift your true ideal.',
  };
}

/* -------------------------------------------------------------------------- */
/* 5. Lean Body Mass & FFMI                                                   */
/* -------------------------------------------------------------------------- */

export interface LbmResult {
  averageKg: number;
  fatMassKg: number;
  bodyFatPct: number;
  ffmi: number;
  formulas: { name: string; kg: number }[];
  interpretation: string;
}

export function calcLeanBodyMass(
  gender: Gender,
  weightKg: number,
  heightCm: number,
  bodyFatPctOverride?: number | null,
): LbmResult | null {
  if (!(weightKg > 0) || !(heightCm > 0)) return null;
  const isFemale = gender === 'female';

  const boer = isFemale
    ? 0.252 * weightKg + 0.473 * heightCm - 48.3
    : 0.407 * weightKg + 0.267 * heightCm - 19.2;
  const james = isFemale
    ? 1.07 * weightKg - 148 * Math.pow(weightKg / heightCm, 2)
    : 1.1 * weightKg - 128 * Math.pow(weightKg / heightCm, 2);
  const hume = isFemale
    ? 0.29569 * weightKg + 0.41813 * heightCm - 43.2933
    : 0.3281 * weightKg + 0.33929 * heightCm - 29.5336;

  const formulas = [
    { name: 'Boer', kg: r1(Math.max(10, Math.min(weightKg, boer))) },
    { name: 'James', kg: r1(Math.max(10, Math.min(weightKg, james))) },
    { name: 'Hume', kg: r1(Math.max(10, Math.min(weightKg, hume))) },
  ];

  const hasOverride = bodyFatPctOverride && bodyFatPctOverride > 2 && bodyFatPctOverride < 60;
  const averageKg = r1(
    hasOverride
      ? weightKg * (1 - bodyFatPctOverride / 100)
      : formulas.reduce((a, f) => a + f.kg, 0) / formulas.length,
  );
  const fatMassKg = r1(Math.max(0, weightKg - averageKg));
  const bodyFatPct = r1((fatMassKg / weightKg) * 100);
  const hM = heightCm / 100;
  const ffmi = r1(averageKg / (hM * hM));

  let interpretation = `FFMI ${ffmi}: `;
  if (isFemale) {
    interpretation +=
      ffmi < 15
        ? 'light muscular base with plenty of room to grow.'
        : ffmi < 17
          ? 'average active build.'
          : ffmi < 19
            ? 'athletic, visibly muscular frame.'
            : 'advanced strength & muscular development.';
  } else {
    interpretation +=
      ffmi < 18
        ? 'light muscular base with high strength-building potential.'
        : ffmi < 20
          ? 'average fit build.'
          : ffmi < 22
            ? 'above-average, clearly muscular physique.'
            : 'advanced lifter range near natural peak development.';
  }

  return {
    averageKg,
    fatMassKg,
    bodyFatPct,
    ffmi,
    formulas,
    interpretation,
  };
}

/* -------------------------------------------------------------------------- */
/* 6. One-Rep Max (1RM) Estimator                                             */
/* -------------------------------------------------------------------------- */

export interface OneRmResult {
  average: number;
  brzycki: number;
  epley: number;
  wathan: number;
  ranges: { pct: number; estReps: string; load: number; zone: string }[];
  interpretation: string;
}

export function calcOneRepMax(weight: number, reps: number): OneRmResult | null {
  if (!(weight > 0) || !(reps >= 1) || reps > 20) return null;

  if (reps === 1) {
    const w = r1(weight);
    return {
      average: w,
      brzycki: w,
      epley: w,
      wathan: w,
      ranges: buildOneRmRanges(w),
      interpretation: 'Your logged single rep IS your true 1RM — use the percentage table below to program working sets safely.',
    };
  }

  const brzycki = weight * (36 / (37 - reps));
  const epley = weight * (1 + reps / 30);
  const wathan = (100 * weight) / (48.8 + 53.8 * Math.exp(-0.075 * reps));
  const average = (brzycki + epley + wathan) / 3;

  return {
    average: r1(average),
    brzycki: r1(brzycki),
    epley: r1(epley),
    wathan: r1(wathan),
    ranges: buildOneRmRanges(average),
    interpretation:
      'Estimates are most accurate between 2 and 10 clean reps. Use 70–85% for hypertrophy blocks and 85–95% for peak strength work.',
  };
}

function buildOneRmRanges(oneRm: number): OneRmResult['ranges'] {
  const rows = [
    { pct: 100, estReps: '1 rep', zone: 'Max' },
    { pct: 95, estReps: '~2 reps', zone: 'Peak' },
    { pct: 90, estReps: '~3–4 reps', zone: 'Strength' },
    { pct: 85, estReps: '~5–6 reps', zone: 'Strength' },
    { pct: 80, estReps: '~7–8 reps', zone: 'Hypertrophy' },
    { pct: 75, estReps: '~10 reps', zone: 'Hypertrophy' },
    { pct: 70, estReps: '~12 reps', zone: 'Hypertrophy' },
    { pct: 65, estReps: '~15 reps', zone: 'Endurance' },
    { pct: 60, estReps: '~18–20 reps', zone: 'Warmup' },
  ];
  return rows.map((row) => ({
    ...row,
    load: r1((oneRm * row.pct) / 100),
  }));
}

/* -------------------------------------------------------------------------- */
/* 7. Target Heart Rate Zones (Tanaka & Karvonen)                             */
/* -------------------------------------------------------------------------- */

export interface HeartRateResult {
  maxHrClassic: number;
  maxHrTanaka: number;
  zones: {
    zone: string;
    name: string;
    pctLabel: string;
    minBpm: number;
    maxBpm: number;
    color: string;
    desc: string;
  }[];
  interpretation: string;
}

export function calcHeartRateZones(age: number, restingHr = 65): HeartRateResult | null {
  if (!(age >= 10) || age > 110) return null;
  const rhr = Math.max(35, Math.min(120, restingHr || 65));
  const maxHrClassic = Math.round(220 - age);
  const maxHrTanaka = Math.round(208 - 0.7 * age);
  const hrr = Math.max(30, maxHrTanaka - rhr);

  const karvonen = (pct: number) => Math.round(rhr + hrr * pct);

  const zones: HeartRateResult['zones'] = [
    { zone: 'Z1', name: 'Recovery', pctLabel: '50–60%', minBpm: karvonen(0.5), maxBpm: karvonen(0.6), color: '#38BDF8', desc: 'Light walk, warmup, active recovery' },
    { zone: 'Z2', name: 'Aerobic Base', pctLabel: '60–70%', minBpm: karvonen(0.6), maxBpm: karvonen(0.7), color: '#34D399', desc: 'Fat oxidation, endurance foundation' },
    { zone: 'Z3', name: 'Tempo', pctLabel: '70–80%', minBpm: karvonen(0.7), maxBpm: karvonen(0.8), color: '#C8F135', desc: 'Cardiovascular stamina & steady pace' },
    { zone: 'Z4', name: 'Threshold', pctLabel: '80–90%', minBpm: karvonen(0.8), maxBpm: karvonen(0.9), color: '#F7B955', desc: 'Hard intervals, lactate tolerance' },
    { zone: 'Z5', name: 'Peak / VO₂', pctLabel: '90–100%', minBpm: karvonen(0.9), maxBpm: maxHrTanaka, color: '#F43F5E', desc: 'All-out sprints, brief peak bursts' },
  ];

  return {
    maxHrClassic,
    maxHrTanaka,
    zones,
    interpretation:
      'Zones use the Karvonen heart-rate reserve method anchored on the Tanaka Max HR formula. Spend most cardio time in Zone 2 for sustainable conditioning.',
  };
}
