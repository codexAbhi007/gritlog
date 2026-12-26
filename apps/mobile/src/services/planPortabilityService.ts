import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import {
  EncodingType,
  StorageAccessFramework,
  writeAsStringAsync,
} from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { getDatabase } from '../db/database';
import {
  createClientId,
  type Exercise,
  type ExerciseMuscleGroup,
  type LoadMode,
  type TrackingType,
} from '../domain/exercise';
import {
  EXPERIENCE_LABELS,
  GOAL_LABELS,
  type EquipmentAccess,
  type ExperienceLevel,
  type FitnessGoal,
} from '../domain/profile';
import type { Program } from '../domain/programEngine';
import {
  formatRestLabel,
  WEEKDAY_LABELS,
  type PlannedSet,
  type Routine,
  type WeekdayKey,
  type WeeklySchedule,
} from '../domain/routine';
import { saveCustomProgram } from '../storage/programRepository';
import { saveRoutine } from '../storage/routineRepository';

/* --------------------------- Portable JSON Types --------------------------- */

interface PortableExerciseMeta {
  id: string;
  name: string;
  muscleGroup: ExerciseMuscleGroup;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string | null;
  trackingType: TrackingType;
  isPinLoaded: boolean;
  defaultLoadMode: LoadMode;
  formNotes: string | null;
}

interface PortableRoutineExercise {
  exercise: PortableExerciseMeta;
  sets: PlannedSet[];
  notes: string | null;
  customRestSec: number | null;
  supersetGroup: string | null;
}

interface PortableRoutineDay {
  key: string; // stable reference key for weeklySchedule mapping
  title: string;
  focusAreas: string;
  exercises: PortableRoutineExercise[];
}

export interface PortableRoutinePayload {
  format: 'gritlog-routine';
  schemaVersion: 1;
  exportedAtUtc: string;
  routine: {
    name: string;
    description: string;
    restEnabled: boolean;
    restBetweenSetsSec: number;
    restBetweenExercisesSec: number;
    weeklySchedule: Partial<Record<WeekdayKey, string | null>>;
    days: PortableRoutineDay[];
  };
}

export interface PortableProgramPayload {
  format: 'gritlog-program';
  schemaVersion: 1;
  exportedAtUtc: string;
  program: {
    name: string;
    description: string;
    source: 'engine' | 'custom';
    goal: FitnessGoal;
    experienceLevel: ExperienceLevel;
    equipmentAccess: EquipmentAccess;
    daysPerWeek: number;
    phases: {
      phaseName: string;
      durationWeeks: number;
      targetRir: string;
      volumeMultiplier: number;
      repRangeHint: string;
      routine: PortableRoutinePayload['routine'];
    }[];
  };
}

/* -------------------------------- Helpers -------------------------------- */

function esc(raw: string | number | null | undefined): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function slugifyFilePart(name: string, fallback: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return cleaned || fallback;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error(`${label} timed out. Please try again.`)), ms);
    promise.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (err) => {
        clearTimeout(id);
        reject(err);
      },
    );
  });
}

function formatSetsSummary(sets: PlannedSet[]): string {
  if (!sets.length) return '—';
  const count = sets.length;
  const first = sets.find((s) => s.setType === 'normal') ?? sets[0];
  if (first.targetTimeSec && !first.targetReps) {
    return `${count} × ${first.targetTimeSec}s`;
  }
  const repStr = first.targetRepsMax
    ? `${first.targetReps}–${first.targetRepsMax}`
    : first.targetReps || '';
  const loadStr = first.targetLoad
    ? first.targetLoadMode === 'pin'
      ? ` @ Pin ${first.targetLoad}`
      : ` @ ${first.targetLoad}`
    : '';
  return `${count} set${count > 1 ? 's' : ''}${repStr ? ` × ${repStr} reps` : ''}${loadStr}`;
}

function toPortableRoutine(routine: Routine): PortableRoutinePayload['routine'] {
  const dayKeyById = new Map<string, string>();
  const days: PortableRoutineDay[] = routine.days.map((d, idx) => {
    const key = `day_${idx}`;
    dayKeyById.set(d.id, key);
    return {
      key,
      title: d.title,
      focusAreas: d.focusAreas,
      exercises: d.exercises.map((item) => ({
        exercise: {
          id: item.exercise.id,
          name: item.exercise.name,
          muscleGroup: item.exercise.muscleGroup,
          primaryMuscles: item.exercise.primaryMuscles ?? [],
          secondaryMuscles: item.exercise.secondaryMuscles ?? [],
          equipment: item.exercise.equipment ?? null,
          trackingType: item.exercise.trackingType ?? 'weight_reps',
          isPinLoaded: Boolean(item.exercise.isPinLoaded),
          defaultLoadMode: item.exercise.defaultLoadMode ?? 'weight',
          formNotes: item.exercise.formNotes ?? null,
        },
        sets: item.sets.map((s) => ({ ...s })),
        notes: item.notes ?? null,
        customRestSec: item.customRestSec ?? null,
        supersetGroup: item.supersetGroup ?? null,
      })),
    };
  });

  const weeklySchedule: Partial<Record<WeekdayKey, string | null>> = {};
  for (const [wk, dayId] of Object.entries(routine.weeklySchedule) as [WeekdayKey, string | null][]) {
    weeklySchedule[wk] = dayId ? dayKeyById.get(dayId) ?? null : null;
  }

  return {
    name: routine.name,
    description: routine.description ?? '',
    restEnabled: Boolean(routine.restEnabled),
    restBetweenSetsSec: routine.restBetweenSetsSec ?? 90,
    restBetweenExercisesSec: routine.restBetweenExercisesSec ?? 120,
    weeklySchedule,
    days,
  };
}

async function savePdfToFolder(
  html: string,
  fileNameBase: string,
): Promise<{ fileName: string; folderName: string } | null> {
  if (Platform.OS !== 'android') {
    await Print.printAsync({ html });
    return { fileName: `${fileNameBase}.pdf`, folderName: 'Print / Files' };
  }

  const perms = await StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!perms.granted || !perms.directoryUri) {
    return null;
  }

  const result = await withTimeout(
    Print.printToFileAsync({ html, base64: true }),
    18000,
    'PDF generation',
  );

  if (!result.base64) {
    await Print.printAsync({ html });
    return { fileName: `${fileNameBase}.pdf`, folderName: 'Downloads (Save as PDF)' };
  }

  const destUri = await withTimeout(
    StorageAccessFramework.createFileAsync(perms.directoryUri, fileNameBase, 'application/pdf'),
    10000,
    'Creating PDF file',
  );

  await withTimeout(
    writeAsStringAsync(destUri, result.base64, { encoding: EncodingType.Base64 }),
    12000,
    'Writing PDF file',
  );

  const decoded = decodeURIComponent(perms.directoryUri);
  const folderName = decoded.split(':').pop() || 'selected folder';
  return { fileName: `${fileNameBase}.pdf`, folderName };
}

function buildRoutineDaysHtml(routine: Routine): string {
  const days = routine.days ?? [];
  if (days.length === 0) {
    return `<p style="color:#666B63;font-size:12px;">No workout days configured.</p>`;
  }

  return days
    .map((day) => {
      const exRows =
        day.exercises.length === 0
          ? `<tr><td colspan="4" style="color:#666B63;">No exercises added.</td></tr>`
          : day.exercises
              .map((item) => {
                const notesParts: string[] = [];
                if (item.supersetGroup) notesParts.push(`Superset ${item.supersetGroup}`);
                if (item.customRestSec !== null) notesParts.push(`Rest ${formatRestLabel(item.customRestSec)}`);
                if (item.notes) notesParts.push(item.notes);
                const meta = [
                  item.exercise.muscleGroup.replace('_', ' '),
                  item.exercise.equipment,
                ]
                  .filter(Boolean)
                  .join(' · ');

                return `<tr>
                  <td><strong>${esc(item.exercise.name)}</strong><div style="font-size:10px;color:#666B63;text-transform:capitalize;">${esc(meta)}</div></td>
                  <td>${esc(formatSetsSummary(item.sets))}</td>
                  <td>${item.customRestSec !== null ? esc(formatRestLabel(item.customRestSec)) : routine.restEnabled ? esc(formatRestLabel(routine.restBetweenSetsSec)) : 'OFF'}</td>
                  <td>${esc(notesParts.join(' · ') || '—')}</td>
                </tr>`;
              })
              .join('');

      return `<div class="day-card">
        <div class="day-head">
          <span class="day-title">${esc(day.title)}</span>
          ${day.focusAreas ? `<span class="day-focus">${esc(day.focusAreas)}</span>` : ''}
        </div>
        <table class="data">
          <tr><th style="width:40%;">Exercise</th><th style="width:24%;">Sets × Target</th><th style="width:12%;">Rest</th><th style="width:24%;">Notes</th></tr>
          ${exRows}
        </table>
      </div>`;
    })
    .join('');
}

function pdfStyles(accentHex: string): string {
  return `
  @page { margin: 22px; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: sans-serif; background: #FFFFFF; color: #111311; padding: 14px; }
  .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #111311; padding-bottom: 12px; margin-bottom: 16px; }
  .brand { display: flex; align-items: center; gap: 9px; font-size: 21px; font-weight: 700; }
  .mark { width: 26px; height: 26px; border-radius: 7px; background: ${esc(accentHex)}; color: #0B0C0B; text-align: center; line-height: 26px; font-weight: 800; font-size: 16px; }
  .meta { color: #555A53; font-size: 10.5px; text-align: right; line-height: 1.45; }
  .title { font-size: 20px; font-weight: 700; margin: 0 0 4px; color: #111311; }
  .desc { font-size: 11.5px; color: #555A53; margin: 0 0 12px; line-height: 1.45; }
  .pill-row { margin-bottom: 14px; }
  .pill { display: inline-block; background: #F2F3F0; border: 1px solid #DDE0DA; border-radius: 6px; padding: 4px 8px; font-size: 10px; color: #3A3F38; margin-right: 6px; margin-bottom: 4px; }
  h2 { font-size: 10.5px; letter-spacing: 0.7px; text-transform: uppercase; color: #4A5047; margin: 16px 0 8px; }
  .sched { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  .sched td { border: 1px solid #DDE0DA; padding: 6px 5px; text-align: center; font-size: 10px; width: 14.28%; vertical-align: top; }
  .sched .wk { font-weight: 700; font-size: 9px; color: #555A53; margin-bottom: 2px; }
  .sched .on { background: #F6F7F5; color: #111311; font-weight: 600; }
  .sched .off { color: #8A9087; }
  .day-card { margin-bottom: 14px; page-break-inside: avoid; }
  .day-head { display: flex; justify-content: space-between; align-items: baseline; background: #F2F3F0; border: 1px solid #DDE0DA; border-bottom: none; padding: 7px 10px; border-radius: 6px 6px 0 0; }
  .day-title { font-weight: 700; font-size: 12.5px; color: #111311; }
  .day-focus { font-size: 10px; color: #555A53; }
  .phase-banner { background: #111311; color: #FFFFFF; padding: 8px 11px; border-radius: 6px; margin: 18px 0 10px; page-break-after: avoid; }
  .phase-banner strong { font-size: 13px; }
  .phase-banner span { font-size: 10.5px; color: #D5D9D2; margin-left: 8px; }
  table.data { width: 100%; border-collapse: collapse; border: 1px solid #DDE0DA; }
  table.data th, table.data td { padding: 7px 9px; font-size: 11px; text-align: left; border-bottom: 1px solid #E6E8E4; vertical-align: top; }
  table.data th { color: #4A5047; font-size: 9px; letter-spacing: 0.45px; text-transform: uppercase; background: #FAFBFA; }
  .foot { margin-top: 22px; color: #7C8279; font-size: 9.5px; text-align: center; border-top: 1px solid #E6E8E4; padding-top: 10px; }`;
}

/* ----------------------------- PDF Exports ----------------------------- */

export async function exportRoutinePdf(
  routine: Routine,
  accentHex: string,
): Promise<{ fileName: string; folderName: string } | null> {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileNameBase = `gritlog-routine-${slugifyFilePart(routine.name, 'routine')}-${dateStamp}`;
  const weekKeys: WeekdayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

  const schedCells = weekKeys
    .map((wk) => {
      const id = routine.weeklySchedule[wk] ?? null;
      const day = id ? routine.days.find((d) => d.id === id) : null;
      return `<td class="${day ? 'on' : 'off'}"><div class="wk">${WEEKDAY_LABELS[wk].short}</div><div>${esc(day ? day.title : 'Rest')}</div></td>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(routine.name)} — gritlog</title>
<style>${pdfStyles(accentHex)}</style>
</head>
<body>
  <div class="head">
    <div class="brand"><div class="mark">G</div><span>gritlog</span></div>
    <div class="meta"><div><strong>Routine Sheet</strong></div><div>Exported ${esc(dateStamp)}</div></div>
  </div>
  <div class="title">${esc(routine.name)}</div>
  ${routine.description ? `<p class="desc">${esc(routine.description)}</p>` : ''}
  <div class="pill-row">
    <span class="pill">${routine.days.length} Training Day${routine.days.length === 1 ? '' : 's'}</span>
    <span class="pill">Rest Between Sets: ${esc(routine.restEnabled ? formatRestLabel(routine.restBetweenSetsSec) : 'OFF')}</span>
    <span class="pill">Rest Between Exercises: ${esc(routine.restEnabled ? formatRestLabel(routine.restBetweenExercisesSec) : 'OFF')}</span>
  </div>
  <h2>Weekly Schedule</h2>
  <table class="sched"><tr>${schedCells}</tr></table>
  <h2>Workout Days</h2>
  ${buildRoutineDaysHtml(routine)}
  <div class="foot">gritlog · Offline-First Fitness OS · ${esc(dateStamp)}</div>
</body>
</html>`;

  return savePdfToFolder(html, fileNameBase);
}

export async function exportProgramPdf(
  program: Program,
  accentHex: string,
): Promise<{ fileName: string; folderName: string } | null> {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileNameBase = `gritlog-program-${slugifyFilePart(program.name, 'program')}-${dateStamp}`;
  const totalWeeks = program.phases.reduce((a, p) => a + Math.max(1, p.durationWeeks), 0);

  const overviewRows = program.phases
    .map(
      (ph, idx) => `<tr>
        <td>${idx + 1}</td>
        <td><strong>${esc(ph.phaseName)}</strong></td>
        <td>${esc(ph.routineName)}</td>
        <td>${esc(ph.durationWeeks)} wk${ph.durationWeeks > 1 ? 's' : ''}</td>
        <td>${esc(ph.repRangeHint)}</td>
        <td>${esc(ph.targetRir)}</td>
      </tr>`,
    )
    .join('');

  const phaseSections = program.phases
    .map((ph, idx) => {
      const routineHtml = ph.routine
        ? buildRoutineDaysHtml(ph.routine)
        : `<p style="color:#666B63;font-size:11.5px;">Routine details unavailable.</p>`;
      return `<div class="phase-banner">
        <strong>Phase ${idx + 1}: ${esc(ph.phaseName)}</strong>
        <span>${esc(ph.routineName)} · ${esc(ph.durationWeeks)} wk${ph.durationWeeks > 1 ? 's' : ''} · ${esc(ph.repRangeHint)} · ${esc(ph.targetRir)}</span>
      </div>${routineHtml}`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(program.name)} — gritlog</title>
<style>${pdfStyles(accentHex)}</style>
</head>
<body>
  <div class="head">
    <div class="brand"><div class="mark">G</div><span>gritlog</span></div>
    <div class="meta"><div><strong>Training Program</strong></div><div>Exported ${esc(dateStamp)}</div></div>
  </div>
  <div class="title">${esc(program.name)}</div>
  ${program.description ? `<p class="desc">${esc(program.description)}</p>` : ''}
  <div class="pill-row">
    <span class="pill">Goal: ${esc(GOAL_LABELS[program.goal])}</span>
    <span class="pill">Level: ${esc(EXPERIENCE_LABELS[program.experienceLevel])}</span>
    <span class="pill">${esc(program.daysPerWeek)} days / week</span>
    <span class="pill">${esc(totalWeeks)} weeks total</span>
  </div>
  <h2>Phase Overview</h2>
  <table class="data">
    <tr><th>#</th><th>Phase</th><th>Routine</th><th>Duration</th><th>Rep Range</th><th>Intensity</th></tr>
    ${overviewRows}
  </table>
  ${phaseSections}
  <div class="foot">gritlog · Offline-First Fitness OS · ${esc(dateStamp)}</div>
</body>
</html>`;

  return savePdfToFolder(html, fileNameBase);
}

/* ----------------------------- JSON Exports ----------------------------- */

export async function exportRoutineJson(routine: Routine): Promise<{ fileName: string }> {
  const payload: PortableRoutinePayload = {
    format: 'gritlog-routine',
    schemaVersion: 1,
    exportedAtUtc: new Date().toISOString(),
    routine: toPortableRoutine(routine),
  };
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `gritlog-routine-${slugifyFilePart(routine.name, 'routine')}-${dateStamp}.json`;
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(JSON.stringify(payload, null, 2));

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: `Export ${routine.name}`,
      UTI: 'public.json',
    });
  }
  return { fileName };
}

export async function exportProgramJson(program: Program): Promise<{ fileName: string }> {
  const phases = program.phases
    .filter((ph) => Boolean(ph.routine))
    .map((ph) => ({
      phaseName: ph.phaseName,
      durationWeeks: Math.max(1, ph.durationWeeks),
      targetRir: ph.targetRir || '1–2 RIR',
      volumeMultiplier: ph.volumeMultiplier || 1,
      repRangeHint: ph.repRangeHint || '8–12',
      routine: toPortableRoutine(ph.routine as Routine),
    }));

  const payload: PortableProgramPayload = {
    format: 'gritlog-program',
    schemaVersion: 1,
    exportedAtUtc: new Date().toISOString(),
    program: {
      name: program.name,
      description: program.description ?? '',
      source: program.source === 'engine' ? 'engine' : 'custom',
      goal: program.goal,
      experienceLevel: program.experienceLevel,
      equipmentAccess: program.equipmentAccess,
      daysPerWeek: program.daysPerWeek,
      phases,
    },
  };

  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `gritlog-program-${slugifyFilePart(program.name, 'program')}-${dateStamp}.json`;
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(JSON.stringify(payload, null, 2));

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: `Export ${program.name}`,
      UTI: 'public.json',
    });
  }
  return { fileName };
}

/* ----------------------------- JSON Imports ----------------------------- */

async function resolveOrCreateExercise(meta: PortableExerciseMeta): Promise<string> {
  const db = await getDatabase();
  const byId = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM exercises WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [meta.id],
  );
  if (byId) return byId.id;

  const byName = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM exercises WHERE name = ? COLLATE NOCASE AND deleted_at IS NULL LIMIT 1',
    [meta.name],
  );
  if (byName) return byName.id;

  const newId = createClientId('ex');
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO exercises (
      id, name, muscle_group, primary_muscles_json, secondary_muscles_json,
      equipment, level, force, mechanic, category,
      tracking_type, is_pin_loaded, machine_brand, default_load_mode,
      images_json, instructions_json, form_notes, source, version, sync_status,
      created_at, updated_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, 'strength',
      ?, ?, NULL, ?, '[]', '[]', ?, 'custom', 1, 'local_only', ?, ?, NULL)`,
    [
      newId,
      meta.name.trim(),
      meta.muscleGroup || 'other',
      JSON.stringify(meta.primaryMuscles ?? []),
      JSON.stringify(meta.secondaryMuscles ?? []),
      meta.equipment ?? null,
      meta.trackingType || 'weight_reps',
      meta.isPinLoaded ? 1 : 0,
      meta.defaultLoadMode === 'pin' ? 'pin' : 'weight',
      meta.formNotes ?? 'Imported with routine',
      now,
      now,
    ],
  );
  return newId;
}

async function importPortableRoutineData(
  data: PortableRoutinePayload['routine'],
  source: 'custom' | 'template' = 'custom',
): Promise<string> {
  const tmpIdByKey = new Map<string, string>();
  const days = [];

  for (let i = 0; i < data.days.length; i++) {
    const d = data.days[i];
    const tmpDayId = `tmp_imp_${i}_${Date.now().toString(36)}`;
    tmpIdByKey.set(d.key, tmpDayId);

    const exercises = [];
    for (const item of d.exercises ?? []) {
      const exerciseId = await resolveOrCreateExercise(item.exercise);
      exercises.push({
        id: createClientId('rex'),
        exerciseId,
        sets: (item.sets ?? []).map((s, idx) => ({
          ...s,
          id: `ps_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        })),
        notes: item.notes ?? null,
        customRestSec: item.customRestSec ?? null,
        supersetGroup: item.supersetGroup ?? null,
      });
    }

    days.push({
      id: tmpDayId,
      title: d.title?.trim() || `Day ${i + 1}`,
      focusAreas: d.focusAreas ?? '',
      exercises,
    });
  }

  const weeklySchedule: WeeklySchedule = {};
  for (const [wk, key] of Object.entries(data.weeklySchedule ?? {}) as [WeekdayKey, string | null][]) {
    weeklySchedule[wk] = key ? tmpIdByKey.get(key) ?? null : null;
  }

  return saveRoutine({
    name: data.name.trim(),
    description: data.description ?? '',
    isActive: false, // Never silently override user's active routine/program
    restEnabled: Boolean(data.restEnabled),
    restBetweenSetsSec: data.restBetweenSetsSec ?? 90,
    restBetweenExercisesSec: data.restBetweenExercisesSec ?? 120,
    weeklySchedule,
    days,
    source,
  });
}

async function pickJsonText(): Promise<{ text: string; fileName: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  const text = await file.text();
  return { text, fileName: asset.name ?? 'file.json' };
}

export async function pickAndImportRoutine(): Promise<{ name: string; dayCount: number } | null> {
  const picked = await pickJsonText();
  if (!picked) return null;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(picked.text) as Record<string, unknown>;
  } catch {
    throw new Error('Could not read this file. Make sure it is a valid JSON file.');
  }

  if (parsed.format !== 'gritlog-routine' || !parsed.routine) {
    if (parsed.format === 'gritlog-program') {
      throw new Error('This is a Program file. Import it from the Programs tab instead.');
    }
    if (parsed.format === 'gritlog-backup') {
      throw new Error('This is a full backup file. Restore it from Settings → Backup & Restore.');
    }
    throw new Error('Invalid routine file format.');
  }

  const data = (parsed as unknown as PortableRoutinePayload).routine;
  if (!data.name || !Array.isArray(data.days)) {
    throw new Error('Routine file is missing a name or days list.');
  }

  await importPortableRoutineData(data, 'custom');
  return { name: data.name, dayCount: data.days.length };
}

export async function pickAndImportProgram(): Promise<{ name: string; phaseCount: number } | null> {
  const picked = await pickJsonText();
  if (!picked) return null;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(picked.text) as Record<string, unknown>;
  } catch {
    throw new Error('Could not read this file. Make sure it is a valid JSON file.');
  }

  if (parsed.format !== 'gritlog-program' || !parsed.program) {
    if (parsed.format === 'gritlog-routine') {
      throw new Error('This is a Routine file. Import it from the Routines tab instead.');
    }
    if (parsed.format === 'gritlog-backup') {
      throw new Error('This is a full backup file. Restore it from Settings → Backup & Restore.');
    }
    throw new Error('Invalid program file format.');
  }

  const data = (parsed as unknown as PortableProgramPayload).program;
  if (!data.name || !Array.isArray(data.phases) || data.phases.length === 0) {
    throw new Error('Program file is missing a name or phases list.');
  }

  const createdPhases = [];
  for (const ph of data.phases) {
    const routineId = await importPortableRoutineData(ph.routine, 'custom');
    createdPhases.push({
      phaseName: ph.phaseName || 'Phase',
      routineId,
      durationWeeks: Math.max(1, ph.durationWeeks || 4),
      targetRir: ph.targetRir || '1–2 RIR',
      repRangeHint: ph.repRangeHint || '8–12',
      volumeMultiplier: ph.volumeMultiplier || 1,
    });
  }

  await saveCustomProgram({
    name: data.name.trim(),
    description: data.description ?? '',
    source: data.source === 'engine' ? 'engine' : 'custom',
    goal: data.goal || 'build_muscle',
    experienceLevel: data.experienceLevel || 'beginner',
    equipmentAccess: data.equipmentAccess || 'full_gym',
    daysPerWeek: Math.max(1, data.daysPerWeek || 4),
    isActive: false, // Never silently override user's active routine/program
    phases: createdPhases,
  });

  return { name: data.name, phaseCount: createdPhases.length };
}

export type { Exercise };
