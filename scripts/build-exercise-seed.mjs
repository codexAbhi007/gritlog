import fs from 'node:fs';
import path from 'node:path';

const rawPath = path.resolve('apps/mobile/assets/data/exercises.raw.json');
const outPath = path.resolve('apps/mobile/assets/data/exercises.seed.json');

const raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));

function mapMuscleGroup(primary) {
  const m = (primary || '').toLowerCase();
  if (m === 'chest') return 'chest';
  if (m === 'lats' || m === 'middle back' || m === 'lower back' || m === 'traps') return 'back';
  if (m === 'shoulders') return 'shoulders';
  if (m === 'biceps' || m === 'triceps' || m === 'forearms') return 'arms';
  if (m === 'abdominals') return 'abs';
  if (m === 'quadriceps' || m === 'hamstrings' || m === 'calves' || m === 'adductors' || m === 'abductors') return 'legs';
  if (m === 'glutes') return 'glutes';
  if (m === 'neck') return 'neck';
  return 'full_body';
}

function inferTrackingType(ex) {
  const name = (ex.name || '').toLowerCase();
  const cat = (ex.category || '').toLowerCase();
  const equip = (ex.equipment || '').toLowerCase();

  // Distance + Time cardio
  if (
    /running|jogging|treadmill|cycling|biking|rowing|elliptical|swimming|sprint|stairmaster|walking|hiking|air bike/.test(
      name,
    ) ||
    (cat === 'cardio' && !/jump|burpee|jack|mountain|rope/.test(name))
  ) {
    return 'distance_time';
  }

  // Time only holds & stretches
  if (
    cat === 'stretching' ||
    /\bplank\b|wall sit|dead hang|l-sit|hollow hold|static hold|isometric/.test(name)
  ) {
    return equip === 'weighted' || name.includes('weighted') ? 'weight_time' : 'time_only';
  }

  // Weighted carries
  if (/farmer|suitcase carry|yoke walk|sled push|sled pull|prowler/.test(name)) {
    return 'weight_distance';
  }

  // Bodyweight reps only
  if (equip === 'body only' || equip === '' || !ex.equipment) {
    return 'reps_only';
  }

  return 'weight_reps';
}

function inferPinLoaded(ex) {
  const name = (ex.name || '').toLowerCase();
  const equip = (ex.equipment || '').toLowerCase();
  // Cable stations & selectorized gym machines commonly have pin stacks
  return equip === 'machine' || equip === 'cable' || /cable |pulldown|pec deck|leg extension|leg curl|ab crunch machine|chest press machine|lat pulldown/.test(name);
}

const seed = raw.map((ex) => ({
  id: ex.id,
  name: ex.name,
  muscleGroup: mapMuscleGroup(ex.primaryMuscles?.[0]),
  primaryMuscles: Array.isArray(ex.primaryMuscles) ? ex.primaryMuscles : [],
  secondaryMuscles: Array.isArray(ex.secondaryMuscles) ? ex.secondaryMuscles : [],
  equipment: ex.equipment ?? null,
  level: ex.level ?? null,
  force: ex.force ?? null,
  mechanic: ex.mechanic ?? null,
  category: ex.category ?? null,
  trackingType: inferTrackingType(ex),
  isPinLoaded: inferPinLoaded(ex),
  images: Array.isArray(ex.images) ? ex.images : [],
  instructions: Array.isArray(ex.instructions) ? ex.instructions : [],
}));

fs.writeFileSync(outPath, JSON.stringify(seed), 'utf8');
fs.rmSync(rawPath, { force: true });

const stats = fs.statSync(outPath);
const byTrack = {};
let pinCount = 0;
for (const e of seed) {
  byTrack[e.trackingType] = (byTrack[e.trackingType] || 0) + 1;
  if (e.isPinLoaded) pinCount++;
}

console.log(
  JSON.stringify(
    {
      count: seed.length,
      sizeKB: Math.round((stats.size / 1024) * 10) / 10,
      pinLoadedCount: pinCount,
      byTrackingType: byTrack,
    },
    null,
    2,
  ),
);
