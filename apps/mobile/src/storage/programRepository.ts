import { getDatabase } from '../db/database';
import { createClientId, getLocalDateString } from '../domain/exercise';
import type { EquipmentAccess, ExperienceLevel, FitnessGoal } from '../domain/profile';
import {
  buildProgramBlueprint,
  CONTRAINDICATIONS,
  getActiveProgramPosition,
  type ActiveProgramPosition,
  type EngineInput,
  type Program,
  type ProgramPhase,
} from '../domain/programEngine';
import {
  getTodayWeekdayKey,
  type PlannedSet,
  type Routine,
  type RoutineDay,
  type WeekdayKey,
  type WeeklySchedule,
} from '../domain/routine';
import { listRoutines, saveRoutine } from './routineRepository';

interface ProgramRow {
  id: string;
  name: string;
  description: string | null;
  is_active: number;
  source: string;
  goal: string;
  experience_level: string;
  equipment_access: string;
  days_per_week: number;
  start_local_date: string;
  total_weeks: number;
  version: number;
  created_at: string;
  updated_at: string;
}

interface ProgramPhaseRow {
  id: string;
  program_id: string;
  routine_id: string;
  phase_name: string;
  phase_order: number;
  duration_weeks: number;
  target_rir: string | null;
  volume_multiplier: number;
  rep_range_hint: string | null;
  routine_name: string | null;
}

export async function listPrograms(): Promise<Program[]> {
  const db = await getDatabase();
  const [pRows, phRows, routines] = await Promise.all([
    db.getAllAsync<ProgramRow>(
      'SELECT * FROM programs WHERE deleted_at IS NULL ORDER BY is_active DESC, updated_at DESC',
    ),
    db.getAllAsync<ProgramPhaseRow>(
      `SELECT pp.*, r.name AS routine_name
       FROM program_phases pp
       LEFT JOIN routines r ON r.id = pp.routine_id
       WHERE pp.deleted_at IS NULL
       ORDER BY pp.phase_order ASC`,
    ),
    listRoutines(),
  ]);

  if (pRows.length === 0) return [];
  const routineMap = new Map<string, Routine>(routines.map((r) => [r.id, r]));

  const phasesByProg = new Map<string, ProgramPhase[]>();
  for (const ph of phRows) {
    const item: ProgramPhase = {
      id: ph.id,
      programId: ph.program_id,
      routineId: ph.routine_id,
      routineName: ph.routine_name ?? routineMap.get(ph.routine_id)?.name ?? 'Routine',
      phaseName: ph.phase_name,
      phaseOrder: ph.phase_order,
      durationWeeks: ph.duration_weeks,
      targetRir: ph.target_rir ?? '1–2 RIR',
      volumeMultiplier: ph.volume_multiplier ?? 1,
      repRangeHint: ph.rep_range_hint ?? '8–12',
      routine: routineMap.get(ph.routine_id),
    };
    const arr = phasesByProg.get(ph.program_id) ?? [];
    arr.push(item);
    phasesByProg.set(ph.program_id, arr);
  }

  return pRows.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description ?? '',
    isActive: p.is_active === 1,
    source: p.source === 'custom' ? 'custom' : 'engine',
    goal: (p.goal || 'build_muscle') as FitnessGoal,
    experienceLevel: (p.experience_level || 'beginner') as ExperienceLevel,
    equipmentAccess: (p.equipment_access || 'full_gym') as EquipmentAccess,
    daysPerWeek: p.days_per_week ?? 4,
    startLocalDate: p.start_local_date,
    totalWeeks: p.total_weeks ?? 8,
    phases: phasesByProg.get(p.id) ?? [],
    version: p.version,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  }));
}

export async function getActiveProgram(): Promise<ActiveProgramPosition | null> {
  const all = await listPrograms();
  const active = all.find((p) => p.isActive);
  if (!active || active.phases.length === 0) return null;
  return getActiveProgramPosition(active);
}

export interface ProgramRoutineLink {
  programId: string;
  programName: string;
  programSource: 'engine' | 'custom';
  phaseName: string;
  isProgramActive: boolean;
}

/**
 * Maps routineId -> owning Program metadata for all non-deleted program phases.
 * Used to hide engine-generated phase routines from the standalone Routines tab
 * and lock custom/base routines while they belong to a Program.
 */
export async function getProgramRoutineLinkMap(): Promise<Record<string, ProgramRoutineLink>> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  // Backfill programs created before source='engine' was persisted explicitly
  await db.runAsync(
    `UPDATE programs SET source = 'engine'
     WHERE source = 'custom'
       AND description LIKE '%with joint-safe exercise selection.%'`,
  );

  // Soft-delete orphaned auto-generated phase routines left behind by older deleted engine programs
  await db.runAsync(
    `UPDATE routines SET deleted_at = ?, is_active = 0
     WHERE deleted_at IS NULL
       AND description LIKE '% wk phase · %'
       AND id NOT IN (
         SELECT pp.routine_id FROM program_phases pp
         INNER JOIN programs p ON p.id = pp.program_id
         WHERE pp.deleted_at IS NULL AND p.deleted_at IS NULL
       )`,
    [now],
  );

  const rows = await db.getAllAsync<{
    routine_id: string;
    program_id: string;
    program_name: string;
    program_source: string;
    phase_name: string;
    is_active: number;
  }>(
    `SELECT pp.routine_id, p.id AS program_id, p.name AS program_name,
            p.source AS program_source, pp.phase_name, p.is_active
     FROM program_phases pp
     INNER JOIN programs p ON p.id = pp.program_id
     WHERE pp.deleted_at IS NULL AND p.deleted_at IS NULL`,
  );
  const map: Record<string, ProgramRoutineLink> = {};
  for (const r of rows) {
    map[r.routine_id] = {
      programId: r.program_id,
      programName: r.program_name,
      programSource: r.program_source === 'custom' ? 'custom' : 'engine',
      phaseName: r.phase_name,
      isProgramActive: r.is_active === 1,
    };
  }
  return map;
}

export async function setActiveProgram(programId: string, active: boolean): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    if (active) {
      await db.runAsync(
        "UPDATE routines SET is_active = 0, updated_at = ?, sync_status = 'pending' WHERE is_active = 1 AND deleted_at IS NULL",
        [now],
      );
      await db.runAsync(
        "UPDATE programs SET is_active = 0, updated_at = ?, sync_status = 'pending' WHERE deleted_at IS NULL",
        [now],
      );
      await db.runAsync(
        "UPDATE programs SET is_active = 1, start_local_date = ?, updated_at = ?, version = version + 1, sync_status = 'pending' WHERE id = ?",
        [getLocalDateString(), now, programId],
      );
    } else {
      await db.runAsync(
        "UPDATE programs SET is_active = 0, updated_at = ?, version = version + 1, sync_status = 'pending' WHERE id = ?",
        [now, programId],
      );
    }
  });
}

export async function softDeleteProgram(programId: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const prog = await db.getFirstAsync<{ source: string }>(
      'SELECT source FROM programs WHERE id = ?',
      [programId],
    );
    // Clean up auto-generated phase routines when deleting an engine program
    // (never delete user-created custom or base routines)
    if (prog?.source === 'engine') {
      await db.runAsync(
        `UPDATE routines SET is_active = 0, deleted_at = ?, updated_at = ?, sync_status = 'pending'
         WHERE id IN (SELECT routine_id FROM program_phases WHERE program_id = ? AND deleted_at IS NULL)`,
        [now, now, programId],
      );
    }
    await db.runAsync(
      "UPDATE programs SET is_active = 0, deleted_at = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
      [now, now, programId],
    );
    await db.runAsync(
      'UPDATE program_phases SET deleted_at = ? WHERE program_id = ?',
      [now, programId],
    );
  });
}

export interface SaveCustomProgramInput {
  name: string;
  description?: string;
  source?: 'engine' | 'custom';
  goal: FitnessGoal;
  experienceLevel: ExperienceLevel;
  equipmentAccess: EquipmentAccess;
  daysPerWeek: number;
  isActive: boolean;
  phases: {
    phaseName: string;
    routineId: string;
    durationWeeks: number;
    targetRir: string;
    repRangeHint: string;
    volumeMultiplier: number;
  }[];
}

export async function saveCustomProgram(input: SaveCustomProgramInput): Promise<string> {
  const db = await getDatabase();
  const id = createClientId('prg');
  const now = new Date().toISOString();
  const totalWeeks = input.phases.reduce((a, p) => a + Math.max(1, p.durationWeeks), 0);

  await db.withTransactionAsync(async () => {
    if (input.isActive) {
      await db.runAsync(
        "UPDATE routines SET is_active = 0, updated_at = ? WHERE is_active = 1 AND deleted_at IS NULL",
        [now],
      );
      await db.runAsync(
        "UPDATE programs SET is_active = 0, updated_at = ? WHERE deleted_at IS NULL",
        [now],
      );
    }
    await db.runAsync(
      `INSERT INTO programs (
        id, name, description, is_active, source, goal, experience_level,
        equipment_access, days_per_week, start_local_date, total_weeks,
        version, sync_status, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'local_only', ?, ?, NULL)`,
      [
        id,
        input.name.trim(),
        input.description?.trim() || null,
        input.isActive ? 1 : 0,
        input.source ?? 'custom',
        input.goal,
        input.experienceLevel,
        input.equipmentAccess,
        input.daysPerWeek,
        getLocalDateString(),
        Math.max(1, totalWeeks),
        now,
        now,
      ],
    );

    for (let i = 0; i < input.phases.length; i++) {
      const ph = input.phases[i];
      await db.runAsync(
        `INSERT INTO program_phases (
          id, program_id, routine_id, phase_name, phase_order, duration_weeks,
          target_rir, volume_multiplier, rep_range_hint, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          createClientId('ph'),
          id,
          ph.routineId,
          ph.phaseName.trim() || `Phase ${i + 1}`,
          i,
          Math.max(1, ph.durationWeeks),
          ph.targetRir || '1–2 RIR',
          ph.volumeMultiplier || 1.0,
          ph.repRangeHint || '8–12',
        ],
      );
    }
  });

  return id;
}

/* --------------------- Expert Rule-Based Generator --------------------- */

interface ExMatchRow {
  id: string;
  name: string;
  muscle_group: string;
  equipment: string | null;
}

function isEquipmentAllowed(eq: string | null, access: EquipmentAccess): boolean {
  if (access === 'full_gym') return true;
  const low = (eq ?? '').toLowerCase();
  if (access === 'bodyweight') {
    return low === '' || low.includes('body only') || low.includes('bodyweight') || low.includes('none');
  }
  // dumbbells / home
  return (
    low === '' ||
    low.includes('dumbbell') ||
    low.includes('body only') ||
    low.includes('bands') ||
    low.includes('kettlebell')
  );
}

async function ensureFallbackExercise(name: string, muscleGroup: string): Promise<string> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM exercises WHERE name = ? COLLATE NOCASE AND deleted_at IS NULL LIMIT 1',
    [name],
  );
  if (existing) return existing.id;

  const id = createClientId('ex');
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO exercises (
      id, name, muscle_group, primary_muscles_json, secondary_muscles_json,
      equipment, level, force, mechanic, category,
      tracking_type, is_pin_loaded, machine_brand, default_load_mode,
      images_json, instructions_json, form_notes, source, version, sync_status,
      created_at, updated_at, deleted_at
    ) VALUES (?, ?, ?, '[]', '[]', 'body only', 'beginner', NULL, NULL, 'strength',
      'weight_reps', 0, NULL, 'weight', '[]', '[]', 'Auto-created by Gritlog Program Engine',
      'custom', 1, 'local_only', ?, ?, NULL)`,
    [id, name, muscleGroup, now, now],
  );
  return id;
}

export async function generateAndSaveProgram(
  input: EngineInput,
  options?: { activate?: boolean; onStage?: (stageLabel: string) => void },
): Promise<string> {
  const db = await getDatabase();
  const blueprint = buildProgramBlueprint(input);
  const activate = options?.activate ?? true;

  options?.onStage?.('Filtering 897 offline exercises for safety & equipment…');

  const allEx = await db.getAllAsync<ExMatchRow>(
    'SELECT id, name, muscle_group, equipment FROM exercises WHERE deleted_at IS NULL',
  );

  const blockedWords: string[] = [];
  for (const lim of input.healthLimitations) {
    const words = CONTRAINDICATIONS[lim];
    if (words) blockedWords.push(...words);
  }

  const safePool = allEx.filter((ex) => {
    if (!isEquipmentAllowed(ex.equipment, input.equipment)) return false;
    const n = ex.name.toLowerCase();
    return !blockedWords.some((w) => n.includes(w));
  });

  const pickExerciseId = async (
    muscleGroup: string,
    keywords: string[],
    fallbackName: string,
    used: Set<string>,
  ): Promise<string> => {
    const muscleMatches = safePool.filter((e) => e.muscle_group === muscleGroup && !used.has(e.id));
    for (const kw of keywords) {
      const hit = muscleMatches.find((e) => e.name.toLowerCase().includes(kw));
      if (hit) {
        used.add(hit.id);
        return hit.id;
      }
    }
    if (muscleMatches.length > 0) {
      used.add(muscleMatches[0].id);
      return muscleMatches[0].id;
    }
    const createdId = await ensureFallbackExercise(fallbackName, muscleGroup);
    used.add(createdId);
    return createdId;
  };

  // Resolve exact exercise slots once so progressions stay consistent across phases
  options?.onStage?.(`Designing ${blueprint.splitName} split structure…`);
  const resolvedDays: {
    title: string;
    focusAreas: string;
    slots: { exerciseId: string; baseSets: number }[];
  }[] = [];

  for (const dt of blueprint.dayTemplates) {
    const used = new Set<string>();
    const resolvedSlots: { exerciseId: string; baseSets: number }[] = [];
    for (const slot of dt.slots) {
      const exerciseId = await pickExerciseId(
        slot.muscleGroup,
        slot.preferredKeywords,
        slot.fallbackName,
        used,
      );
      resolvedSlots.push({ exerciseId, baseSets: slot.baseSets });
    }
    resolvedDays.push({ title: dt.title, focusAreas: dt.focusAreas, slots: resolvedSlots });
  }

  // Create one real editable Routine per periodization phase
  options?.onStage?.(`Building ${blueprint.phases.length} periodized phases…`);
  const createdPhases: {
    phaseName: string;
    routineId: string;
    durationWeeks: number;
    targetRir: string;
    volumeMultiplier: number;
    repRangeHint: string;
  }[] = [];

  for (let pIdx = 0; pIdx < blueprint.phases.length; pIdx++) {
    const ph = blueprint.phases[pIdx];
    const tmpDayIds = resolvedDays.map((_, idx) => `tmp_pd_${pIdx}_${idx}`);
    const weeklySchedule: WeeklySchedule = {};
    blueprint.scheduleKeys.forEach((wk, i) => {
      if (tmpDayIds[i]) weeklySchedule[wk] = tmpDayIds[i];
    });

    const routineId = await saveRoutine({
      name: `${blueprint.splitName} · ${ph.phaseName}`,
      description: `${ph.durationWeeks} wk phase · ${ph.repMin}–${ph.repMax} reps · ${ph.targetRir}`,
      isActive: false,
      restEnabled: true,
      restBetweenSetsSec: input.goal === 'get_stronger' ? 150 : 90,
      restBetweenExercisesSec: 120,
      weeklySchedule,
      source: 'template',
      days: resolvedDays.map((d, dIdx) => ({
        id: tmpDayIds[dIdx],
        title: d.title,
        focusAreas: d.focusAreas,
        exercises: d.slots.map((slot, sIdx) => {
          const workingCount = Math.max(1, Math.min(5, slot.baseSets + ph.setAdjust));
          const sets: PlannedSet[] = Array.from({ length: workingCount }).map((_, j) => ({
            id: createClientId('ps'),
            targetLoad: '',
            targetLoadMode: 'weight',
            targetReps: ph.repMin,
            targetRepsMax: ph.repMax,
            targetTimeSec: '60',
            targetDistanceM: '500',
            setType: j === 0 && sIdx === 0 && workingCount >= 3 ? 'warmup' : 'normal',
          }));
          return {
            id: `tmp_pe_${pIdx}_${dIdx}_${sIdx}`,
            exerciseId: slot.exerciseId,
            sets,
          };
        }),
      })),
    });

    createdPhases.push({
      phaseName: ph.phaseName,
      routineId,
      durationWeeks: ph.durationWeeks,
      targetRir: ph.targetRir,
      volumeMultiplier: ph.volumeMultiplier,
      repRangeHint: `${ph.repMin}–${ph.repMax} reps`,
    });
  }

  options?.onStage?.('Activating program & locking schedule…');
  return saveCustomProgram({
    name: blueprint.programName,
    description: blueprint.description,
    source: 'engine',
    goal: input.goal,
    experienceLevel: input.experience,
    equipmentAccess: input.equipment,
    daysPerWeek: input.daysPerWeek,
    isActive: activate,
    phases: createdPhases,
  });
}

/* --------------------- Today Unified Resolver --------------------- */

export async function getTodayProgramOrRoutine(): Promise<{
  programPos: ActiveProgramPosition | null;
  routine: Routine | null;
  day: RoutineDay | null;
  weekday: WeekdayKey;
}> {
  const weekday = getTodayWeekdayKey();
  const progPos = await getActiveProgram();
  if (progPos?.currentPhase?.routine) {
    const routine = progPos.currentPhase.routine;
    const dayId = routine.weeklySchedule[weekday] ?? null;
    const day = dayId ? routine.days.find((d) => d.id === dayId) ?? null : null;
    return { programPos: progPos, routine, day, weekday };
  }

  const routines = await listRoutines();
  const activeRoutine = routines.find((r) => r.isActive) ?? null;
  if (!activeRoutine) {
    return { programPos: null, routine: null, day: null, weekday };
  }
  const dayId = activeRoutine.weeklySchedule[weekday] ?? null;
  const day = dayId ? activeRoutine.days.find((d) => d.id === dayId) ?? null : null;
  return { programPos: null, routine: activeRoutine, day, weekday };
}

/* --------------------- Rule-Based Auto-Progression --------------------- */

export interface ProgressionSuggestion {
  exerciseId: string;
  exerciseName: string;
  lastLoadDisplay: string;
  suggestionText: string;
  reason: string;
}

export async function getProgressionSuggestions(
  routine: Routine,
  unitSystem: 'metric' | 'imperial',
): Promise<ProgressionSuggestion[]> {
  const db = await getDatabase();
  const unit = unitSystem === 'imperial' ? 'lb' : 'kg';
  const step = unitSystem === 'imperial' ? 5 : 2.5;
  const suggestions: ProgressionSuggestion[] = [];
  const seen = new Set<string>();

  for (const day of routine.days) {
    for (const item of day.exercises) {
      if (seen.has(item.exerciseId)) continue;
      seen.add(item.exerciseId);

      const targetMax = parseInt(
        item.sets[item.sets.length - 1]?.targetRepsMax ||
          item.sets[item.sets.length - 1]?.targetReps ||
          '10',
        10,
      );

      const lastLog = await db.getFirstAsync<{
        weight_grams: number | null;
        pin_number: number | null;
        reps: number | null;
        load_mode: string | null;
      }>(
        `SELECT weight_grams, pin_number, reps, load_mode
         FROM exercise_logs
         WHERE exercise_id = ? AND deleted_at IS NULL AND completed = 1
         ORDER BY performed_at_utc DESC LIMIT 1`,
        [item.exerciseId],
      );
      if (!lastLog || !lastLog.reps) continue;

      if (lastLog.reps >= targetMax) {
        if (lastLog.load_mode === 'pin' && lastLog.pin_number !== null) {
          suggestions.push({
            exerciseId: item.exerciseId,
            exerciseName: item.exercise.name,
            lastLoadDisplay: `Pin ${lastLog.pin_number} × ${lastLog.reps}`,
            suggestionText: `Try Pin ${lastLog.pin_number + 1}`,
            reason: `Hit ${lastLog.reps}/${targetMax} target reps`,
          });
        } else if (lastLog.weight_grams) {
          const val =
            unitSystem === 'imperial'
              ? Math.round(lastLog.weight_grams / 453.59237)
              : Math.round((lastLog.weight_grams / 1000) * 10) / 10;
          suggestions.push({
            exerciseId: item.exerciseId,
            exerciseName: item.exercise.name,
            lastLoadDisplay: `${val} ${unit} × ${lastLog.reps}`,
            suggestionText: `Try ${val + step} ${unit}`,
            reason: `Hit ${lastLog.reps}/${targetMax} target reps`,
          });
        }
      }
    }
  }
  return suggestions;
}
