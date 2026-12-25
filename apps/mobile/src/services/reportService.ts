import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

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
}): Promise<string> {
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
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>gritlog Analysis Report — ${esc(fullName)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #0B0C0B; color: #F3F1EA; padding: 32px 24px; }
  .wrap { max-width: 820px; margin: 0 auto; }
  .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #262A26; padding-bottom: 18px; margin-bottom: 22px; }
  .brand { display: flex; align-items: center; gap: 10px; font-size: 22px; letter-spacing: -0.6px; }
  .meta { color: #9FA49B; font-size: 12px; text-align: right; }
  .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 22px; }
  .kpi { background: #141614; border: 1px solid #262A26; border-radius: 12px; padding: 14px; }
  .kpi-label { font-size: 10px; color: #9FA49B; letter-spacing: 0.8px; text-transform: uppercase; margin-bottom: 6px; }
  .kpi-val { font-size: 22px; color: #F3F1EA; }
  .kpi-sub { font-size: 11px; color: ${esc(accentHex)}; margin-top: 3px; }
  h2 { font-size: 13px; letter-spacing: 0.8px; text-transform: uppercase; color: #9FA49B; margin: 24px 0 10px; }
  table { width: 100%; border-collapse: collapse; background: #141614; border: 1px solid #262A26; border-radius: 10px; overflow: hidden; }
  th, td { padding: 10px 12px; font-size: 12.5px; text-align: left; border-bottom: 1px solid #262A26; }
  th { color: #9FA49B; font-size: 10.5px; letter-spacing: 0.6px; text-transform: uppercase; background: #1D201D; }
  tr:last-child td { border-bottom: none; }
  .foot { margin-top: 28px; color: #666B63; font-size: 11px; text-align: center; }
  @media print {
    body { background: #fff; color: #111; padding: 16px; }
    .kpi, table { background: #f8f8f8; border-color: #ddd; }
    th { background: #eee; color: #333; }
    .kpi-val { color: #111; }
  }
</style>
</head>
<body>
  <div class="wrap">
    <div class="head">
      <div class="brand">
        <svg width="28" height="28" viewBox="0 0 36 36" fill="none">
          <rect width="36" height="36" rx="9" fill="${esc(accentHex)}" />
          <path d="M18 9C13.03 9 9 13.03 9 18C9 22.97 13.03 27 18 27C22.97 27 27 22.97 27 18H19" stroke="#0B0C0B" stroke-width="3.2" stroke-linecap="square"/>
        </svg>
        <span>gritlog</span>
      </div>
      <div class="meta">
        <div>${esc(fullName)} · ${esc(GOAL_LABELS[profile.goal])}</div>
        <div>Range: ${esc(range)} · Generated ${esc(dateStamp)}</div>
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

    <div class="foot">gritlog · Offline-First Fitness OS · Open in browser &amp; Print to save as PDF</div>
  </div>
</body>
</html>`;

  const fileName = `gritlog-report-${dateStamp}.html`;
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(html);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/html',
      dialogTitle: 'Export Gritlog Analysis Report',
    });
  }
  return fileName;
}
