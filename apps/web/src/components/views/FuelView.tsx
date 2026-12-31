'use client';

import { Copy, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { GritDialog } from '@/components/GritDialog';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { getLocalDateString, makeId, SEED_FOODS } from '@/lib/constants';
import type { FoodRow } from '@/lib/types';

export function FuelView() {
  const { workspace, saveCustomFood, saveMeal, deleteMeal, addMealItem, deleteMealItem, showToast } = useWorkspace();
  const [date, setDate] = useState(getLocalDateString());
  const [mealName, setMealName] = useState('Meal');
  const [foodQuery, setFoodQuery] = useState('');
  const [addFoodOpen, setAddFoodOpen] = useState(false);
  const [activeMealId, setActiveMealId] = useState<string | null>(null);

  const [cfName, setCfName] = useState('');
  const [cfServe, setCfServe] = useState('100g');
  const [cfCal, setCfCal] = useState('');
  const [cfPro, setCfPro] = useState('');
  const [cfCarb, setCfCarb] = useState('');
  const [cfFat, setCfFat] = useState('');

  const allFoods = useMemo<FoodRow[]>(() => {
    const custom = workspace.customFoods.filter((f) => !f.deletedAt);
    const seed = SEED_FOODS.map((f) => ({ ...f, version: 1, createdAt: '', updatedAt: '', deletedAt: null }));
    return [...custom, ...seed];
  }, [workspace.customFoods]);

  const meals = useMemo(
    () => workspace.meals.filter((m) => !m.deletedAt && m.localDate === date).sort((a, b) => a.mealTimeHhmm.localeCompare(b.mealTimeHhmm)),
    [workspace.meals, date],
  );
  const mealItems = useMemo(() => workspace.mealItems.filter((mi) => !mi.deletedAt), [workspace.mealItems]);

  const totals = useMemo(() => {
    const ids = new Set(meals.map((m) => m.id));
    return mealItems
      .filter((mi) => ids.has(mi.mealId))
      .reduce(
        (acc, it) => ({
          calories: acc.calories + it.calories,
          proteinG: acc.proteinG + it.proteinG,
          carbsG: acc.carbsG + it.carbsG,
          fatG: acc.fatG + it.fatG,
        }),
        { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
      );
  }, [meals, mealItems]);

  const trend7 = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + (i - 6));
      const key = getLocalDateString(d);
      const ids = new Set(workspace.meals.filter((m) => !m.deletedAt && m.localDate === key).map((m) => m.id));
      const cal = mealItems.filter((mi) => ids.has(mi.mealId)).reduce((a, b) => a + b.calories, 0);
      return { key, label: key.slice(5), cal };
    });
  }, [workspace.meals, mealItems]);
  const maxCal = Math.max(workspace.profile.targets.dailyCalories, ...trend7.map((t) => t.cal), 1);

  const handleCreateMeal = () => {
    const id = makeId('meal');
    const now = new Date().toISOString();
    saveMeal({
      id,
      localDate: date,
      name: mealName.trim() || 'Meal',
      tag: null,
      mealTimeHhmm: new Date().toTimeString().slice(0, 5),
      notes: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    setActiveMealId(id);
    setMealName('Snack');
  };

  const handleCopyPrevDay = () => {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() - 1);
    const prevKey = getLocalDateString(d);
    const prevMeals = workspace.meals.filter((m) => !m.deletedAt && m.localDate === prevKey);
    if (prevMeals.length === 0) {
      showToast('No meals found on previous day.');
      return;
    }
    const now = new Date().toISOString();
    for (const pm of prevMeals) {
      const newMealId = makeId('meal');
      saveMeal({ ...pm, id: newMealId, localDate: date, createdAt: now, updatedAt: now, version: 1 });
      const items = mealItems.filter((mi) => mi.mealId === pm.id);
      for (const it of items) {
        addMealItem({ ...it, id: makeId('mi'), mealId: newMealId, createdAt: now });
      }
    }
    showToast(`Copied ${prevMeals.length} meal(s) from ${prevKey}.`);
  };

  const handleSaveCustomFood = () => {
    if (!cfName.trim()) return;
    const now = new Date().toISOString();
    saveCustomFood({
      id: makeId('food'),
      name: cfName.trim(),
      servingLabel: cfServe.trim() || '1 serving',
      calories: Math.round(parseFloat(cfCal) || 0),
      proteinG: parseFloat(cfPro) || 0,
      carbsG: parseFloat(cfCarb) || 0,
      fatG: parseFloat(cfFat) || 0,
      source: 'custom',
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    setAddFoodOpen(false);
    setCfName(''); setCfCal(''); setCfPro(''); setCfCarb(''); setCfFat('');
    showToast('Custom food saved.');
  };

  const matchedFoods = useMemo(() => {
    const q = foodQuery.trim().toLowerCase();
    return allFoods.filter((f) => !q || f.name.toLowerCase().includes(q)).slice(0, 12);
  }, [allFoods, foodQuery]);

  const { targets } = workspace.profile;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Fuel &amp; Macros</h1>
          <p className="text-xs text-ink-muted">30 everyday staples + custom foods synced across devices.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs text-ink" />
          <button type="button" onClick={handleCopyPrevDay} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs font-semibold text-ink-secondary hover:border-line-strong">
            <Copy className="h-3.5 w-3.5" />
            Copy Prev
          </button>
          <button type="button" onClick={() => setAddFoodOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-volt px-3.5 py-2 font-display text-xs font-bold text-volt-ink">
            <Plus className="h-3.5 w-3.5" />
            Custom Food
          </button>
        </div>
      </div>

      {/* Macro Summary */}
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: 'Calories', val: Math.round(totals.calories), target: targets.dailyCalories, unit: 'kcal' },
          { label: 'Protein', val: Math.round(totals.proteinG), target: targets.proteinGrams, unit: 'g' },
          { label: 'Carbs', val: Math.round(totals.carbsG), target: targets.carbsGrams, unit: 'g' },
          { label: 'Fat', val: Math.round(totals.fatG), target: targets.fatGrams, unit: 'g' },
        ].map((m) => (
          <div key={m.label} className="rounded-2xl border border-line bg-surface p-4">
            <p className="font-mono text-[10px] font-bold text-volt uppercase">{m.label}</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums">
              {m.val} <span className="font-mono text-xs font-normal text-ink-muted">/ {m.target}{m.unit}</span>
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated">
              <div className="h-full rounded-full bg-volt" style={{ width: `${Math.min(100, Math.round((m.val / Math.max(1, m.target)) * 100))}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-7">
          <div className="flex gap-2">
            <input value={mealName} onChange={(e) => setMealName(e.target.value)} placeholder="Meal name (Breakfast, Lunch…)" className="flex-1 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink" />
            <button type="button" onClick={handleCreateMeal} className="rounded-xl bg-volt px-4 font-display text-xs font-bold text-volt-ink">
              + Add Meal
            </button>
          </div>

          {meals.map((m) => {
            const items = mealItems.filter((mi) => mi.mealId === m.id);
            const mCal = items.reduce((a, b) => a + b.calories, 0);
            const isActive = activeMealId === m.id;
            return (
              <div key={m.id} className={`rounded-2xl border bg-surface p-4 ${isActive ? 'border-volt' : 'border-line'}`}>
                <div className="flex items-center justify-between gap-2">
                  <button type="button" onClick={() => setActiveMealId(m.id)} className="text-left">
                    <p className="font-display text-base font-bold">{m.name}</p>
                    <p className="font-mono text-[11px] text-ink-muted tabular-nums">{m.mealTimeHhmm} · {Math.round(mCal)} kcal</p>
                  </button>
                  <button type="button" onClick={() => deleteMeal(m.id)} className="text-error"><Trash2 className="h-4 w-4" /></button>
                </div>
                <div className="mt-2.5 space-y-1.5">
                  {items.map((it) => (
                    <div key={it.id} className="flex items-center justify-between rounded-lg bg-elevated px-3 py-2 text-xs">
                      <span>{it.name} <span className="text-ink-muted">({it.servings}×)</span></span>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="text-volt">{Math.round(it.calories)} kcal</span>
                        <button type="button" onClick={() => deleteMealItem(it.id)} className="text-ink-muted hover:text-error">×</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Food Library Picker + 7-Day Trend */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="mb-2 font-mono text-[10px] font-bold text-volt uppercase">
              Add Food {activeMealId ? 'to Selected Meal' : '(Click a Meal First)'}
            </p>
            <div className="mb-2.5 flex items-center gap-2 rounded-lg border border-line bg-elevated px-3 py-2">
              <Search className="h-3.5 w-3.5 text-ink-muted" />
              <input value={foodQuery} onChange={(e) => setFoodQuery(e.target.value)} placeholder="Search foods…" className="w-full bg-transparent text-xs text-ink focus:outline-none" />
            </div>
            <div className="max-h-72 space-y-1.5 overflow-y-auto">
              {matchedFoods.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    const targetMeal = activeMealId ?? meals[0]?.id;
                    if (!targetMeal) {
                      showToast('Create a meal first.');
                      return;
                    }
                    addMealItem({
                      id: makeId('mi'),
                      mealId: targetMeal,
                      foodId: f.id,
                      name: f.name,
                      servingLabel: f.servingLabel,
                      servings: 1,
                      calories: f.calories,
                      proteinG: f.proteinG,
                      carbsG: f.carbsG,
                      fatG: f.fatG,
                      createdAt: new Date().toISOString(),
                      deletedAt: null,
                    });
                    showToast(`Added ${f.name}.`);
                  }}
                  className="flex w-full items-center justify-between rounded-lg bg-elevated px-3 py-2 text-left text-xs hover:border-volt"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold">{f.name}</p>
                    <p className="font-mono text-[10px] text-ink-muted">P {f.proteinG} · C {f.carbsG} · F {f.fatG}</p>
                  </div>
                  <span className="font-mono font-bold text-volt tabular-nums">{f.calories}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="mb-3 font-mono text-[10px] font-bold text-ink-muted uppercase">7-Day Calories</p>
            <div className="grid h-24 grid-cols-7 items-end gap-2">
              {trend7.map((t) => (
                <div key={t.key} className="flex h-full flex-col items-center justify-end gap-1">
                  <div className="flex w-full flex-1 items-end rounded bg-elevated p-0.5">
                    <div className="w-full rounded-sm bg-volt" style={{ height: `${t.cal > 0 ? Math.max(8, Math.round((t.cal / maxCal) * 100)) : 0}%` }} />
                  </div>
                  <span className="font-mono text-[9px] text-ink-muted">{t.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <GritDialog open={addFoodOpen} title="Add Custom Food" onClose={() => setAddFoodOpen(false)}>
        <div className="flex flex-col gap-3">
          <input value={cfName} onChange={(e) => setCfName(e.target.value)} placeholder="Food name" className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink" />
          <input value={cfServe} onChange={(e) => setCfServe(e.target.value)} placeholder="Serving label (e.g. 1 scoop)" className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <input type="number" value={cfCal} onChange={(e) => setCfCal(e.target.value)} placeholder="kcal" className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" />
            <input type="number" value={cfPro} onChange={(e) => setCfPro(e.target.value)} placeholder="P (g)" className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" />
            <input type="number" value={cfCarb} onChange={(e) => setCfCarb(e.target.value)} placeholder="C (g)" className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" />
            <input type="number" value={cfFat} onChange={(e) => setCfFat(e.target.value)} placeholder="F (g)" className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink" />
          </div>
          <button type="button" onClick={handleSaveCustomFood} className="min-h-11 rounded-xl bg-volt font-display text-sm font-bold text-volt-ink">
            Save Food
          </button>
        </div>
      </GritDialog>
    </div>
  );
}
