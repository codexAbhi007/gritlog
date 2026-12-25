import { Directory, File } from 'expo-file-system';
import * as Print from 'expo-print';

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
        <td>${e.bodyFatPct !== null ? `${esc(e.bodyFatPct)}%` : 'Est.'}</td>
        <td>${e.steps !== null ? esc(e.steps.toLocaleString()) : '—'}</td>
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
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #FFFFFF; color: #111311; padding: 18px; }
  .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #111311; padding-bottom: 14px; margin-bottom: 20px; }
  .brand { display: flex; align-items: center; gap: 10px; font-size: 22px; font-weight: 700; letter-spacing: -0.5px; }
  .meta { color: #555A53; font-size: 11px; text-align: right; line-height: 1.5; }
  .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 20px; }
  .kpi { background: #F6F7F5; border: 1px solid #DDE0DA; border-radius: 10px; padding: 12px; }
  .kpi-label { font-size: 9.5px; color: #666B63; letter-spacing: 0.7px; text-transform: uppercase; margin-bottom: 4px; }
  .kpi-val { font-size: 19px; font-weight: 600; color: #111311; }
  .kpi-sub { font-size: 10.5px; color: #4A5047; margin-top: 2px; }
  h2 { font-size: 11px; letter-spacing: 0.8px; text-transform: uppercase; color: #4A5047; margin: 20px 0 8px; }
  table { width: 100%; border-collapse: collapse; border: 1px solid #DDE0DA; border-radius: 8px; overflow: hidden; }
  th, td { padding: 8px 10px; font-size: 11.5px; text-align: left; border-bottom: 1px solid #E6E8E4; }
  th { color: #4A5047; font-size: 9.5px; letter-spacing: 0.6px; text-transform: uppercase; background: #F2F3F0; }
  tr:last-child td { border-bottom: none; }
  .bar { height: 4px; width: 48px; background: ${esc(accentHex)}; border-radius: 2px; margin-top: 4px; }
  .foot { margin-top: 24px; color: #7C8279; font-size: 10px; text-align: center; border-top: 1px solid #E6E8E4; padding-top: 10px; }
</style>
</head>
<body>
  <div class="head">
    <div class="brand">
      <svg width="26" height="26" viewBox="0 0 36 36" fill="none">
        <rect width="36" height="36" rx="8" fill="${esc(accentHex)}" />
        <path d="M18 9C13.03 9 9 13.03 9 18C9 22.97 13.03 27 18 27C22.97 27 27 22.97 27 18H19" stroke="#0B0C0B" stroke-width="3.2" stroke-linecap="square"/>
      </svg>
      <span>gritlog</span>
    </div>
    <div class="meta">
      <div><strong>${esc(fullName)}</strong> · ${esc(GOAL_LABELS[profile.goal])}</div>
      <div>Analysis Report · Range: ${esc(range)} · ${esc(dateStamp)}</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi"><div class="kpi-label">Weight</div><div class="kpi-val">${esc(fmtW(latest.weightKg))}</div><div class="kpi-sub">Ideal ${esc(fmtW(latest.idealWeightKg))}</div></div>
    <div class="kpi"><div class="kpi-label">Body Fat</div><div class="kpi-val">${esc(latest.bodyFatPct)}%</div><div class="kpi-sub">Fat ${esc(fmtW(latest.fatMassKg))}</div></div>
    <div class="kpi"><div class="kpi-label">Lean Mass</div><div class="kpi-val">${esc(fmtW(latest.leanMassKg))}</div><div class="kpi-sub">FFMI ${esc(latest.ffmi)}</div></div>
    <div class="kpi"><div class="kpi-label">BMI</div><div class="kpi-val">${esc(latest.bmi)}</div><div class="kpi-sub">${esc(latest.bmiCategory)}</div></div>
    <div class="kpi"><div class="kpi-label">Resting BMR</div><div class="kpi-val">${esc(latest.bmr)} kcal</div><div class="kpi-sub">Water ${esc(latest.bodyWaterPct)}%</div></div>
    <div class="kpi"><div class="kpi-label">Body Score</div><div class="kpi-val">${esc(latest.bodyScore)} / 100</div><div class="kpi-sub">Bone ${esc(fmtW(latest.boneMassKg))}</div></div>
  </div>

  <h2>Training Summary (${esc(range)})</h2>
  <table>
    <tr><th>Sessions</th><th>Total Sets</th><th>Total Volume</th><th>Training Time</th></tr>
    <tr>
      <td>${esc(volumeStats.totalSessions)}</td>
      <td>${esc(volumeStats.totalSets)}</td>
      <td>${esc(fmtW(volumeStats.totalVolumeKg))}</td>
      <td>${esc(volumeStats.totalDurationMin)} min</td>
    </tr>
  </table>

  <h2>Muscle Distribution</h2>
  <table>
    <tr><th>Muscle Group</th><th>Completed Sets</th><th>Share</th></tr>
    ${muscleRows}
  </table>

  <h2>Body Composition Logs</h2>
  <table>
    <tr><th>Date</th><th>Weight</th><th>Body Fat</th><th>Steps</th><th>Notes</th></tr>
    ${logRows || '<tr><td colspan="5" style="color:#666B63;">No entries logged yet.</td></tr>'}
  </table>

  <div class="foot">gritlog · Offline-First Fitness OS · Generated on device (${esc(dateStamp)})</div>
</body>
</html>`;

  // 1. Render real native PDF file locally via expo-print
  const { uri: tempPdfUri } = await Print.printToFileAsync({ html });
  const fileName = `gritlog-report-${dateStamp}.pdf`;

  // 2. Ask user which folder to save directly into (e.g. Downloads) — NO share sheet!
  let targetDir: Directory;
  try {
    targetDir = await Directory.pickDirectoryAsync();
  } catch {
    // User canceled the folder picker
    return null;
  }

  const destFile = targetDir.createFile(fileName, 'application/pdf');
  const tempPdf = new File(tempPdfUri);
  const bytes = new Uint8Array(await tempPdf.arrayBuffer());
  destFile.write(bytes);

  return {
    fileName,
    folderName: targetDir.name || 'selected folder',
  };
}
