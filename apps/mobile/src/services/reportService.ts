import {
  EncodingType,
  StorageAccessFramework,
  writeAsStringAsync,
} from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import { Platform } from 'react-native';

import { GOAL_LABELS, kgToLb, round1, type UserProfile } from '../domain/profile';
import type {
  AnalysisRange,
  BodyMetricsEntry,
  DerivedPhysiology,
  MuscleDistributionItem,
} from '../storage/analysisRepository';

function esc(raw: string | number | null | undefined): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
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

export async function exportBrandedAnalysisReport(params: {
  profile: UserProfile;
  accentHex: string;
  range: AnalysisRange;
  latest: DerivedPhysiology;
  entries: BodyMetricsEntry[];
  volumeStats: {
    totalSessions: number;
    totalVolumeKg: number;
    totalSets: number;
    totalDurationMin: number;
  };
  muscles: MuscleDistributionItem[];
}): Promise<{ fileName: string; folderName: string } | null> {
  const { profile, accentHex, range, latest, entries, volumeStats, muscles } = params;
  const isImp = profile.unitSystem === 'imperial';
  const wUnit = isImp ? 'lb' : 'kg';
  const fmtW = (kg: number) => `${round1(isImp ? kgToLb(kg) : kg)} ${wUnit}`;
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ') || 'Athlete';
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `gritlog-report-${dateStamp}`;

  const muscleRows =
    muscles.length === 0
      ? `<tr><td colspan="3" style="color:#666B63;">No logged sets in selected range.</td></tr>`
      : muscles
          .map(
            (m) => `<tr>
              <td style="text-transform:capitalize;">${esc(m.muscleGroup.replace('_', ' '))}</td>
              <td>${esc(m.sets)}</td>
              <td>${esc(m.pct)}%</td>
            </tr>`,
          )
          .join('');

  const logRows = entries
    .slice()
    .reverse()
    .slice(0, 25)
    .map(
      (e) => `<tr>
        <td>${esc(e.localDate)}</td>
        <td>${esc(fmtW(e.weightKg))}</td>
        <td>${
          e.bodyFatType === 'average'
            ? e.bodyFatPct !== null
              ? `${esc(e.bodyFatPct)}%`
              : 'Est.'
            : [
                e.bodyFatPct !== null ? `${esc(e.bodyFatPct)}% Sub` : null,
                e.visceralFat !== null ? `Visc ${esc(e.visceralFat)}` : null,
              ]
                .filter(Boolean)
                .join(' / ') || 'Est.'
        }</td>
        <td>${esc(e.bodyFatType === 'average' ? 'Average' : 'Sub + Visc')}</td>
        <td>${esc(e.notes ?? '')}</td>
      </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>gritlog Analysis Report</title>
<style>
  @page { margin: 24px; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: sans-serif; background: #FFFFFF; color: #111311; padding: 16px; }
  .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #111311; padding-bottom: 12px; margin-bottom: 18px; }
  .brand { display: flex; align-items: center; gap: 10px; font-size: 22px; font-weight: 700; }
  .mark { width: 26px; height: 26px; border-radius: 7px; background: ${esc(accentHex)}; color: #0B0C0B; text-align: center; line-height: 26px; font-weight: 800; font-size: 16px; }
  .meta { color: #555A53; font-size: 11px; text-align: right; line-height: 1.45; }
  .kpi-grid { width: 100%; border-collapse: separate; border-spacing: 8px; margin: 0 -8px 16px; }
  .kpi { background: #F6F7F5; border: 1px solid #DDE0DA; border-radius: 8px; padding: 11px; width: 33.3%; }
  .kpi-label { font-size: 9px; color: #666B63; letter-spacing: 0.7px; text-transform: uppercase; margin-bottom: 3px; }
  .kpi-val { font-size: 18px; font-weight: 700; color: #111311; }
  .kpi-sub { font-size: 10px; color: #4A5047; margin-top: 2px; }
  h2 { font-size: 11px; letter-spacing: 0.7px; text-transform: uppercase; color: #4A5047; margin: 18px 0 8px; }
  table.data { width: 100%; border-collapse: collapse; border: 1px solid #DDE0DA; }
  table.data th, table.data td { padding: 8px 10px; font-size: 11.5px; text-align: left; border-bottom: 1px solid #E6E8E4; }
  table.data th { color: #4A5047; font-size: 9.5px; letter-spacing: 0.5px; text-transform: uppercase; background: #F2F3F0; }
  .foot { margin-top: 22px; color: #7C8279; font-size: 10px; text-align: center; border-top: 1px solid #E6E8E4; padding-top: 10px; }
</style>
</head>
<body>
  <div class="head">
    <div class="brand">
      <div class="mark">G</div>
      <span>gritlog</span>
    </div>
    <div class="meta">
      <div><strong>${esc(fullName)}</strong> · ${esc(GOAL_LABELS[profile.goal])}</div>
      <div>Analysis Report · Range: ${esc(range)} · ${esc(dateStamp)}</div>
    </div>
  </div>

  <table class="kpi-grid">
    <tr>
      <td class="kpi"><div class="kpi-label">Weight</div><div class="kpi-val">${esc(fmtW(latest.weightKg))}</div><div class="kpi-sub">Ideal ${esc(fmtW(latest.idealWeightKg))}</div></td>
      <td class="kpi"><div class="kpi-label">Body Fat</div><div class="kpi-val">${esc(latest.bodyFatPct)}%</div><div class="kpi-sub">Fat ${esc(fmtW(latest.fatMassKg))}</div></td>
      <td class="kpi"><div class="kpi-label">Lean Mass</div><div class="kpi-val">${esc(fmtW(latest.leanMassKg))}</div><div class="kpi-sub">FFMI ${esc(latest.ffmi)}</div></td>
    </tr>
    <tr>
      <td class="kpi"><div class="kpi-label">BMI</div><div class="kpi-val">${esc(latest.bmi)}</div><div class="kpi-sub">${esc(latest.bmiCategory)}</div></td>
      <td class="kpi"><div class="kpi-label">Resting BMR</div><div class="kpi-val">${esc(latest.bmr)} kcal</div><div class="kpi-sub">Water ${esc(latest.bodyWaterPct)}%</div></td>
      <td class="kpi"><div class="kpi-label">Body Score</div><div class="kpi-val">${esc(latest.bodyScore)} / 100</div><div class="kpi-sub">Bone ${esc(fmtW(latest.boneMassKg))}</div></td>
    </tr>
  </table>

  <h2>Training Summary (${esc(range)})</h2>
  <table class="data">
    <tr><th>Sessions</th><th>Total Sets</th><th>Total Volume</th><th>Training Time</th></tr>
    <tr>
      <td>${esc(volumeStats.totalSessions)}</td>
      <td>${esc(volumeStats.totalSets)}</td>
      <td>${esc(fmtW(volumeStats.totalVolumeKg))}</td>
      <td>${esc(volumeStats.totalDurationMin)} min</td>
    </tr>
  </table>

  <h2>Muscle Distribution</h2>
  <table class="data">
    <tr><th>Muscle Group</th><th>Completed Sets</th><th>Share</th></tr>
    ${muscleRows}
  </table>

  <h2>Body Composition Logs</h2>
  <table class="data">
    <tr><th>Date</th><th>Weight</th><th>Body Fat</th><th>Type</th><th>Notes</th></tr>
    ${logRows || '<tr><td colspan="5" style="color:#666B63;">No entries logged yet.</td></tr>'}
  </table>

  <div class="foot">gritlog · Offline-First Fitness OS · Generated on device (${esc(dateStamp)})</div>
</body>
</html>`;

  if (Platform.OS !== 'android') {
    await Print.printAsync({ html });
    return { fileName: `${fileName}.pdf`, folderName: 'Print / Files' };
  }

  // 1. Ask user which folder to save directly into (e.g. Downloads)
  const perms = await StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!perms.granted || !perms.directoryUri) {
    return null;
  }

  // 2. Render real PDF with base64 (avoids SDK 58 File.arrayBuffer() hang on Android)
  const result = await withTimeout(
    Print.printToFileAsync({ html, base64: true }),
    15000,
    'PDF generation',
  );

  if (!result.base64) {
    // Fallback to native Android Print/Save-as-PDF UI if base64 wasn't returned
    await Print.printAsync({ html });
    return { fileName: `${fileName}.pdf`, folderName: 'Downloads (Save as PDF)' };
  }

  // 3. Create & write PDF directly into chosen folder via SAF
  const destUri = await withTimeout(
    StorageAccessFramework.createFileAsync(perms.directoryUri, fileName, 'application/pdf'),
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

  return {
    fileName: `${fileName}.pdf`,
    folderName,
  };
}
