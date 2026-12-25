import * as Haptics from 'expo-haptics';
import {
  Activity,
  Dumbbell,
  Flame,
  Gauge,
  Heart,
  Info,
  RotateCcw,
  Ruler,
  Scale,
  Timer,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import {
  calcBmi,
  calcBmr,
  calcHeartRateZones,
  calcIdealWeight,
  calcLeanBodyMass,
  calcNavyBodyFat,
  calcOneRepMax,
  calcPace,
  CALCULATOR_TABS,
  formatDurationHms,
  type CalculatorId,
} from '../../domain/calculators';
import {
  cmToIn,
  inToCm,
  kgToLb,
  lbToKg,
  round1,
  type Gender,
  type UserProfile,
} from '../../domain/profile';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import {
  BmiGaugeChart,
  HorizontalBarList,
  SegmentedRangeBar,
  StackedMassBar,
} from './CalculatorCharts';

const CALC_ICONS: Record<CalculatorId, typeof Scale> = {
  bmi: Scale,
  body_fat: Ruler,
  bmr: Flame,
  ideal_weight: Activity,
  lbm: Gauge,
  one_rm: Dumbbell,
  heart_rate: Heart,
  pace: Timer,
};

interface CalculatorsScreenProps {
  profile: UserProfile;
}

export function CalculatorsScreen({ profile }: CalculatorsScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const isImperial = profile.unitSystem === 'imperial';
  const weightUnit = isImperial ? 'lb' : 'kg';
  const lengthUnit = isImperial ? 'in' : 'cm';

  const [activeId, setActiveId] = useState<CalculatorId>('bmi');

  // Shared pre-filled inputs from UserProfile
  const defaultWeight = String(round1(isImperial ? kgToLb(profile.weightKg) : profile.weightKg));
  const defaultHeight = String(
    isImperial ? round1(cmToIn(profile.heightCm)) : Math.round(profile.heightCm),
  );
  const defaultWaist = profile.waistCm
    ? String(round1(isImperial ? cmToIn(profile.waistCm) : profile.waistCm))
    : isImperial
      ? '33'
      : '84';

  const [gender, setGender] = useState<Gender>(profile.gender);
  const [ageStr, setAgeStr] = useState(String(profile.age));
  const [weightStr, setWeightStr] = useState(defaultWeight);
  const [heightStr, setHeightStr] = useState(defaultHeight);
  const [neckStr, setNeckStr] = useState(isImperial ? '15' : '38');
  const [waistStr, setWaistStr] = useState(defaultWaist);
  const [hipStr, setHipStr] = useState(isImperial ? '38' : '96');
  const [bfOverrideStr, setBfOverrideStr] = useState('');

  // 1RM inputs
  const [liftWeightStr, setLiftWeightStr] = useState(isImperial ? '185' : '80');
  const [liftRepsStr, setLiftRepsStr] = useState('5');

  // Heart rate inputs
  const [restingHrStr, setRestingHrStr] = useState('64');

  // Pace inputs
  const [distanceStr, setDistanceStr] = useState('5');
  const [paceMinStr, setPaceMinStr] = useState('27');
  const [paceSecStr, setPaceSecStr] = useState('30');

  // Keep calculator inputs automatically synced whenever profile body metrics or unitSystem change
  const prevUnitRef = useRef(profile.unitSystem);
  useEffect(() => {
    setGender(profile.gender);
    setAgeStr(String(profile.age));
    setWeightStr(defaultWeight);
    setHeightStr(defaultHeight);
    setWaistStr(defaultWaist);

    if (prevUnitRef.current !== profile.unitSystem) {
      const toMetric = profile.unitSystem === 'metric';
      setNeckStr((cur) => {
        const v = parseFloat(cur);
        return Number.isNaN(v) ? cur : String(round1(toMetric ? inToCm(v) : cmToIn(v)));
      });
      setHipStr((cur) => {
        const v = parseFloat(cur);
        return Number.isNaN(v) ? cur : String(round1(toMetric ? inToCm(v) : cmToIn(v)));
      });
      setLiftWeightStr((cur) => {
        const v = parseFloat(cur);
        return Number.isNaN(v) ? cur : String(round1(toMetric ? lbToKg(v) : kgToLb(v)));
      });
      setDistanceStr((cur) => {
        const v = parseFloat(cur);
        return Number.isNaN(v) ? cur : String(round1(toMetric ? v * 1.609344 : v / 1.609344));
      });
      prevUnitRef.current = profile.unitSystem;
    }
  }, [
    profile.gender,
    profile.age,
    profile.weightKg,
    profile.heightCm,
    profile.waistCm,
    profile.unitSystem,
    defaultWeight,
    defaultHeight,
    defaultWaist,
  ]);

  const toKg = (s: string) => {
    const v = parseFloat(s);
    if (Number.isNaN(v)) return 0;
    return isImperial ? lbToKg(v) : v;
  };
  const toCm = (s: string) => {
    const v = parseFloat(s);
    if (Number.isNaN(v)) return 0;
    return isImperial ? inToCm(v) : v;
  };
  const dispWeight = (kg: number) => round1(isImperial ? kgToLb(kg) : kg);

  const weightKg = toKg(weightStr);
  const heightCm = toCm(heightStr);
  const age = parseInt(ageStr, 10) || 0;
  const bfOverride = parseFloat(bfOverrideStr);

  const bmiRes = useMemo(() => calcBmi(weightKg, heightCm), [weightKg, heightCm]);
  const bfRes = useMemo(
    () =>
      calcNavyBodyFat({
        gender,
        weightKg,
        heightCm,
        neckCm: toCm(neckStr),
        waistCm: toCm(waistStr),
        hipCm: toCm(hipStr),
      }),
    [gender, weightKg, heightCm, neckStr, waistStr, hipStr, isImperial],
  );
  const bmrRes = useMemo(
    () =>
      calcBmr({
        gender,
        age,
        weightKg,
        heightCm,
        bodyFatPct: !Number.isNaN(bfOverride) && bfOverride > 0 ? bfOverride : bfRes?.bodyFatPct,
      }),
    [gender, age, weightKg, heightCm, bfOverride, bfRes],
  );
  const idealRes = useMemo(() => calcIdealWeight(gender, heightCm), [gender, heightCm]);
  const lbmRes = useMemo(
    () =>
      calcLeanBodyMass(
        gender,
        weightKg,
        heightCm,
        !Number.isNaN(bfOverride) && bfOverride > 0 ? bfOverride : null,
      ),
    [gender, weightKg, heightCm, bfOverride],
  );
  const oneRmRes = useMemo(
    () => calcOneRepMax(parseFloat(liftWeightStr) || 0, parseInt(liftRepsStr, 10) || 0),
    [liftWeightStr, liftRepsStr],
  );
  const hrRes = useMemo(
    () => calcHeartRateZones(age, parseInt(restingHrStr, 10) || 64),
    [age, restingHrStr],
  );
  const paceRes = useMemo(() => {
    const rawDist = parseFloat(distanceStr) || 0;
    const distKm = isImperial ? rawDist * 1.609344 : rawDist;
    const totalSec = (parseInt(paceMinStr, 10) || 0) * 60 + (parseInt(paceSecStr, 10) || 0);
    return calcPace(distKm, totalSec);
  }, [distanceStr, paceMinStr, paceSecStr, isImperial]);

  const resetToProfile = () => {
    void Haptics.selectionAsync();
    setGender(profile.gender);
    setAgeStr(String(profile.age));
    setWeightStr(defaultWeight);
    setHeightStr(defaultHeight);
    setWaistStr(defaultWaist);
    setBfOverrideStr('');
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.bgCanvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Horizontal Calculator Selector Pills */}
      <View style={styles.tabBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBar}
        >
          {CALCULATOR_TABS.map((tab) => {
            const Icon = CALC_ICONS[tab.id];
            const active = tab.id === activeId;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setActiveId(tab.id);
                }}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Icon
                  size={14}
                  color={active ? palette.accentInk : palette.inkSecondary}
                  strokeWidth={2.4}
                />
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {tab.short}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* 1. BMI & HEALTHY WEIGHT */}
        {activeId === 'bmi' && (
          <Animated.View key="bmi" entering={FadeInDown.duration(220)} style={styles.stack}>
            <SectionCard
              title="BMI & Healthy Weight"
              subtitle="WHO classification, BMI Prime, Ponderal Index, and healthy range."
              badge={bmiRes?.category}
              badgeColor={bmiRes?.color}
              onReset={resetToProfile}
            >
              <View style={styles.row2}>
                <NumInput
                  label={`Weight (${weightUnit})`}
                  value={weightStr}
                  onChange={setWeightStr}
                />
                <NumInput
                  label={`Height (${lengthUnit})`}
                  value={heightStr}
                  onChange={setHeightStr}
                />
              </View>
            </SectionCard>

            {bmiRes && (
              <>
                <View style={styles.card}>
                  <BmiGaugeChart
                    bmi={bmiRes.bmi}
                    category={bmiRes.category}
                    categoryColor={bmiRes.color}
                  />

                  <View style={styles.catGrid}>
                    {[
                      { label: 'Under', range: '< 18.5', active: bmiRes.category === 'Underweight', color: '#38BDF8' },
                      { label: 'Normal', range: '18.5–24.9', active: bmiRes.category === 'Normal Weight', color: '#34D399' },
                      { label: 'Over', range: '25–29.9', active: bmiRes.category === 'Overweight', color: '#F7B955' },
                      { label: 'Obese', range: '≥ 30.0', active: bmiRes.category === 'Obese', color: '#F43F5E' },
                    ].map((c) => (
                      <View
                        key={c.label}
                        style={[
                          styles.catBox,
                          c.active && { borderColor: c.color, backgroundColor: `${c.color}18` },
                        ]}
                      >
                        <Text style={[styles.catTitle, c.active && { color: c.color }]}>
                          {c.label}
                        </Text>
                        <Text style={styles.catRange}>{c.range}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.metricList}>
                    <MetricRow
                      label="Healthy Weight Range"
                      value={`${dispWeight(bmiRes.healthyMinKg)} – ${dispWeight(bmiRes.healthyMaxKg)} ${weightUnit}`}
                      valueColor="#34D399"
                    />
                    <MetricRow label="BMI Prime" value={`${bmiRes.bmiPrime} (< 1.0 healthy)`} />
                    <MetricRow label="Ponderal Index" value={`${bmiRes.ponderalIndex} kg/m³`} />
                  </View>
                </View>

                <InterpretationCard text={bmiRes.interpretation} />
              </>
            )}
          </Animated.View>
        )}

        {/* 2. BODY FAT % (U.S. NAVY) */}
        {activeId === 'body_fat' && (
          <Animated.View key="bf" entering={FadeInDown.duration(220)} style={styles.stack}>
            <SectionCard
              title="Body Fat % (U.S. Navy)"
              subtitle="Estimate body fat using tape measurements — zero calipers needed."
              badge={bfRes ? `${bfRes.bodyFatPct}% · ${bfRes.category}` : undefined}
              badgeColor={bfRes?.color}
              onReset={resetToProfile}
            >
              <GenderToggle value={gender} onChange={setGender} />
              <View style={styles.row2}>
                <NumInput label={`Weight (${weightUnit})`} value={weightStr} onChange={setWeightStr} />
                <NumInput label={`Height (${lengthUnit})`} value={heightStr} onChange={setHeightStr} />
              </View>
              <View style={styles.row2}>
                <NumInput label={`Neck (${lengthUnit})`} value={neckStr} onChange={setNeckStr} />
                <NumInput label={`Waist (${lengthUnit})`} value={waistStr} onChange={setWaistStr} />
              </View>
              {gender === 'female' && (
                <NumInput label={`Hip (${lengthUnit})`} value={hipStr} onChange={setHipStr} />
              )}
            </SectionCard>

            {bfRes ? (
              <>
                <View style={styles.card}>
                  <BigReadout
                    label="ESTIMATED BODY FAT"
                    value={`${bfRes.bodyFatPct}%`}
                    sub={bfRes.category}
                    accentColor={bfRes.color}
                  />
                  <SegmentedRangeBar value={bfRes.bodyFatPct} bands={bfRes.bands} />
                  <View style={styles.divider} />
                  <StackedMassBar
                    leanValue={dispWeight(bfRes.leanMassKg)}
                    fatValue={dispWeight(bfRes.fatMassKg)}
                    unit={weightUnit}
                    leanPct={100 - bfRes.bodyFatPct}
                  />
                </View>
                <InterpretationCard text={bfRes.interpretation} />
              </>
            ) : (
              <HintCard text="Make sure waist measurement is greater than neck measurement to calculate Body Fat %." />
            )}
          </Animated.View>
        )}

        {/* 3. BMR & DAILY EXPENDITURE */}
        {activeId === 'bmr' && (
          <Animated.View key="bmr" entering={FadeInDown.duration(220)} style={styles.stack}>
            <SectionCard
              title="BMR & Daily Energy Burn"
              subtitle="Resting metabolic rate and estimated expenditure across activity levels."
              badge={bmrRes ? `${bmrRes.mifflin} kcal/d` : undefined}
              onReset={resetToProfile}
            >
              <GenderToggle value={gender} onChange={setGender} />
              <View style={styles.row2}>
                <NumInput label="Age" value={ageStr} onChange={setAgeStr} integer />
                <NumInput label={`Weight (${weightUnit})`} value={weightStr} onChange={setWeightStr} />
              </View>
              <View style={styles.row2}>
                <NumInput label={`Height (${lengthUnit})`} value={heightStr} onChange={setHeightStr} />
                <NumInput
                  label="Body Fat % (Opt)"
                  value={bfOverrideStr}
                  onChange={setBfOverrideStr}
                  placeholder={bfRes ? String(bfRes.bodyFatPct) : 'Auto'}
                />
              </View>
            </SectionCard>

            {bmrRes && (
              <>
                <View style={styles.card}>
                  <BigReadout
                    label="BASAL METABOLIC RATE (BMR)"
                    value={`${(bmrRes.katch ?? bmrRes.mifflin).toLocaleString()} kcal`}
                    sub={`Mifflin: ${bmrRes.mifflin} · Harris: ${bmrRes.harris}${
                      bmrRes.katch ? ` · Katch: ${bmrRes.katch}` : ''
                    }`}
                  />
                  <Text style={styles.subHead}>EXPENDITURE BY ACTIVITY LEVEL</Text>
                  <HorizontalBarList
                    items={bmrRes.tiers.map((t) => ({
                      label: t.label,
                      sub: t.desc,
                      valueText: `${t.kcal.toLocaleString()} kcal`,
                      ratio: t.kcal / (bmrRes.tiers[bmrRes.tiers.length - 1]?.kcal || 1),
                      color: t.key === profile.activityLevel ? palette.accent : '#60A5FA',
                      highlight: t.key === profile.activityLevel,
                    }))}
                  />
                </View>
                <InterpretationCard text={bmrRes.interpretation} />
              </>
            )}
          </Animated.View>
        )}

        {/* 4. IDEAL WEIGHT */}
        {activeId === 'ideal_weight' && (
          <Animated.View key="ideal" entering={FadeInDown.duration(220)} style={styles.stack}>
            <SectionCard
              title="Ideal Weight"
              subtitle="Compares 4 classic height-based equations alongside healthy BMI bounds."
              badge={idealRes ? `${dispWeight(idealRes.averageKg)} ${weightUnit}` : undefined}
              onReset={resetToProfile}
            >
              <GenderToggle value={gender} onChange={setGender} />
              <NumInput label={`Height (${lengthUnit})`} value={heightStr} onChange={setHeightStr} />
            </SectionCard>

            {idealRes && (
              <>
                <View style={styles.card}>
                  <BigReadout
                    label="AVERAGE IDEAL WEIGHT"
                    value={`${dispWeight(idealRes.averageKg)} ${weightUnit}`}
                    sub={`Healthy BMI range: ${dispWeight(idealRes.healthyMinKg)} – ${dispWeight(idealRes.healthyMaxKg)} ${weightUnit}`}
                  />
                  <HorizontalBarList
                    items={idealRes.formulas.map((f) => ({
                      label: `${f.name} Formula`,
                      valueText: `${dispWeight(f.kg)} ${weightUnit}`,
                      ratio: f.kg / Math.max(...idealRes.formulas.map((x) => x.kg), 1),
                      color: palette.accent,
                    }))}
                  />
                </View>
                <InterpretationCard text={idealRes.interpretation} />
              </>
            )}
          </Animated.View>
        )}

        {/* 5. LEAN BODY MASS (LBM) & FFMI */}
        {activeId === 'lbm' && (
          <Animated.View key="lbm" entering={FadeInDown.duration(220)} style={styles.stack}>
            <SectionCard
              title="Lean Body Mass & FFMI"
              subtitle="Estimates fat-free mass (muscle, bone, organs, water) and muscularity index."
              badge={lbmRes ? `FFMI ${lbmRes.ffmi}` : undefined}
              onReset={resetToProfile}
            >
              <GenderToggle value={gender} onChange={setGender} />
              <View style={styles.row2}>
                <NumInput label={`Weight (${weightUnit})`} value={weightStr} onChange={setWeightStr} />
                <NumInput label={`Height (${lengthUnit})`} value={heightStr} onChange={setHeightStr} />
              </View>
              <NumInput
                label="Known Body Fat % (Optional)"
                value={bfOverrideStr}
                onChange={setBfOverrideStr}
                placeholder="Uses Boer / James / Hume if blank"
              />
            </SectionCard>

            {lbmRes && (
              <>
                <View style={styles.card}>
                  <BigReadout
                    label="ESTIMATED LEAN MASS"
                    value={`${dispWeight(lbmRes.averageKg)} ${weightUnit}`}
                    sub={`Body Fat: ~${lbmRes.bodyFatPct}% · FFMI: ${lbmRes.ffmi}`}
                  />
                  <StackedMassBar
                    leanValue={dispWeight(lbmRes.averageKg)}
                    fatValue={dispWeight(lbmRes.fatMassKg)}
                    unit={weightUnit}
                    leanPct={100 - lbmRes.bodyFatPct}
                  />
                  <View style={styles.divider} />
                  <HorizontalBarList
                    items={lbmRes.formulas.map((f) => ({
                      label: `${f.name} Equation`,
                      valueText: `${dispWeight(f.kg)} ${weightUnit}`,
                      ratio: f.kg / Math.max(...lbmRes.formulas.map((x) => x.kg), 1),
                      color: '#34D399',
                    }))}
                  />
                </View>
                <InterpretationCard text={lbmRes.interpretation} />
              </>
            )}
          </Animated.View>
        )}

        {/* 6. ONE-REP MAX (1RM) */}
        {activeId === 'one_rm' && (
          <Animated.View key="1rm" entering={FadeInDown.duration(220)} style={styles.stack}>
            <SectionCard
              title="1-Rep Max (1RM) Estimator"
              subtitle="Estimate single-rep strength via Brzycki, Epley, and Wathan formulas."
              badge={oneRmRes ? `${oneRmRes.average} ${weightUnit}` : undefined}
            >
              <View style={styles.row2}>
                <NumInput
                  label={`Weight Lifted (${weightUnit})`}
                  value={liftWeightStr}
                  onChange={setLiftWeightStr}
                />
                <NumInput
                  label="Reps (1 – 20)"
                  value={liftRepsStr}
                  onChange={setLiftRepsStr}
                  integer
                />
              </View>
            </SectionCard>

            {oneRmRes ? (
              <>
                <View style={styles.card}>
                  <BigReadout
                    label="ESTIMATED 1-REP MAX"
                    value={`${oneRmRes.average} ${weightUnit}`}
                    sub={`Brzycki: ${oneRmRes.brzycki} · Epley: ${oneRmRes.epley} · Wathan: ${oneRmRes.wathan}`}
                  />
                  <Text style={styles.subHead}>PERCENTAGE TRAINING RANGES</Text>
                  <HorizontalBarList
                    items={oneRmRes.ranges.map((r) => ({
                      label: `${r.pct}%  ·  ${r.estReps}`,
                      sub: r.zone,
                      valueText: `${r.load} ${weightUnit}`,
                      ratio: r.pct / 100,
                      color:
                        r.pct >= 90
                          ? '#FF5A36'
                          : r.pct >= 75
                            ? palette.accent
                            : '#5CE1E6',
                      highlight: r.pct === 100,
                    }))}
                  />
                </View>
                <InterpretationCard text={oneRmRes.interpretation} />
              </>
            ) : (
              <HintCard text="Enter a positive weight and reps between 1 and 20." />
            )}
          </Animated.View>
        )}

        {/* 7. TARGET HEART RATE ZONES */}
        {activeId === 'heart_rate' && (
          <Animated.View key="hr" entering={FadeInDown.duration(220)} style={styles.stack}>
            <SectionCard
              title="Target Heart Rate Zones"
              subtitle="Karvonen heart-rate reserve zones anchored on the Tanaka Max HR equation."
              badge={hrRes ? `Max ${hrRes.maxHrTanaka} bpm` : undefined}
              onReset={resetToProfile}
            >
              <View style={styles.row2}>
                <NumInput label="Age" value={ageStr} onChange={setAgeStr} integer />
                <NumInput
                  label="Resting HR (bpm)"
                  value={restingHrStr}
                  onChange={setRestingHrStr}
                  integer
                />
              </View>
            </SectionCard>

            {hrRes && (
              <>
                <View style={styles.card}>
                  <BigReadout
                    label="ESTIMATED MAX HEART RATE"
                    value={`${hrRes.maxHrTanaka} bpm`}
                    sub={`Tanaka: ${hrRes.maxHrTanaka} bpm · Classic (220−age): ${hrRes.maxHrClassic} bpm`}
                  />
                  <HorizontalBarList
                    items={hrRes.zones.map((z, idx) => ({
                      label: `${z.zone} · ${z.name} (${z.pctLabel})`,
                      sub: z.desc,
                      valueText: `${z.minBpm}–${z.maxBpm} bpm`,
                      ratio: 0.45 + idx * 0.135,
                      color: z.color,
                    }))}
                  />
                </View>
                <InterpretationCard text={hrRes.interpretation} />
              </>
            )}
          </Animated.View>
        )}

        {/* 8. PACE & SPEED CONVERTER */}
        {activeId === 'pace' && (
          <Animated.View key="pace" entering={FadeInDown.duration(220)} style={styles.stack}>
            <SectionCard
              title="Pace & Speed Converter"
              subtitle="Convert distance and time into running pace, speed, and race splits."
              badge={paceRes ? `${paceRes.kmPerH} km/h` : undefined}
            >
              <View style={styles.presetRow}>
                {[
                  { label: '5K', km: 5 },
                  { label: '10K', km: 10 },
                  { label: 'Half', km: 21.1 },
                  { label: 'Full', km: 42.2 },
                ].map((p) => (
                  <Pressable
                    key={p.label}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setDistanceStr(
                        String(round1(isImperial ? p.km / 1.609344 : p.km)),
                      );
                    }}
                    style={styles.presetChip}
                  >
                    <Text style={styles.presetText}>{p.label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.row3}>
                <NumInput
                  label={`Dist (${isImperial ? 'mi' : 'km'})`}
                  value={distanceStr}
                  onChange={setDistanceStr}
                />
                <NumInput label="Minutes" value={paceMinStr} onChange={setPaceMinStr} integer />
                <NumInput label="Seconds" value={paceSecStr} onChange={setPaceSecStr} integer />
              </View>
            </SectionCard>

            {paceRes && (
              <>
                <View style={styles.card}>
                  <View style={styles.kpiGrid}>
                    <KpiBox label="MIN / KM" value={formatDurationHms(paceRes.secPerKm)} />
                    <KpiBox label="MIN / MI" value={formatDurationHms(paceRes.secPerMi)} />
                    <KpiBox label="KM / H" value={String(paceRes.kmPerH)} />
                    <KpiBox label="MPH" value={String(paceRes.miPerH)} />
                  </View>

                  <Text style={styles.subHead}>ESTIMATED RACE SPLITS</Text>
                  <View style={styles.metricList}>
                    {paceRes.splits.map((s) => (
                      <MetricRow
                        key={s.label}
                        label={s.label}
                        value={formatDurationHms(s.timeSec)}
                      />
                    ))}
                  </View>
                </View>
                <InterpretationCard text={paceRes.interpretation} />
              </>
            )}
          </Animated.View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* -------------------------------------------------------------------------- */
/* Shared UI Helpers                                                          */
/* -------------------------------------------------------------------------- */

function SectionCard({
  title,
  subtitle,
  badge,
  badgeColor,
  onReset,
  children,
}: {
  title: string;
  subtitle: string;
  badge?: string;
  badgeColor?: string;
  onReset?: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      <View style={styles.cardTopRow}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.cardSub}>{subtitle}</Text>
        </View>
        {onReset && (
          <Pressable onPress={onReset} style={styles.resetBtn} accessibilityLabel="Reset to profile values">
            <RotateCcw size={13} color={palette.inkSecondary} strokeWidth={2.4} />
          </Pressable>
        )}
      </View>
      {badge && (
        <View
          style={[
            styles.badgePill,
            badgeColor
              ? { borderColor: badgeColor, backgroundColor: `${badgeColor}18` }
              : undefined,
          ]}
        >
          <Text style={[styles.badgeText, badgeColor ? { color: badgeColor } : undefined]}>
            {badge}
          </Text>
        </View>
      )}
      {children}
    </View>
  );
}

function GenderToggle({ value, onChange }: { value: Gender; onChange: (g: Gender) => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.segRow}>
      {(['male', 'female'] as const).map((g) => {
        const active = value === g || (g === 'male' && value !== 'female');
        return (
          <Pressable
            key={g}
            onPress={() => {
              void Haptics.selectionAsync();
              onChange(g);
            }}
            style={[styles.segBtn, active && styles.segBtnActive]}
          >
            <Text style={[styles.segText, active && styles.segTextActive]}>
              {g === 'male' ? 'Male' : 'Female'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function NumInput({
  label,
  value,
  onChange,
  placeholder,
  integer = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  integer?: boolean;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.inputWrap}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={(v) =>
          onChange(integer ? v.replace(/[^0-9]/g, '') : v.replace(/[^0-9.]/g, ''))
        }
        placeholder={placeholder}
        placeholderTextColor={palette.inkMuted}
        keyboardType={integer ? 'number-pad' : 'decimal-pad'}
        style={styles.input}
      />
    </View>
  );
}

function BigReadout({
  label,
  value,
  sub,
  accentColor,
}: {
  label: string;
  value: string;
  sub: string;
  accentColor?: string;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const c = accentColor ?? palette.accent;
  return (
    <View style={[styles.readoutBox, { borderColor: c, backgroundColor: `${c}14` }]}>
      <Text style={[styles.readoutLabel, { color: c }]}>{label}</Text>
      <Text style={[styles.readoutValue, { color: c }]}>{value}</Text>
      <Text style={styles.readoutSub}>{sub}</Text>
    </View>
  );
}

function MetricRow({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.metricRow}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, valueColor ? { color: valueColor } : undefined]}>
        {value}
      </Text>
    </View>
  );
}

function KpiBox({ label, value }: { label: string; value: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.kpiBox}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={styles.kpiValue}>{value}</Text>
    </View>
  );
}

function InterpretationCard({ text }: { text: string }) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.interpCard}>
      <Info size={16} color={palette.accent} strokeWidth={2.4} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.interpTitle}>INTERPRETATION</Text>
        <Text style={styles.interpText}>{text}</Text>
      </View>
    </View>
  );
}

function HintCard({ text }: { text: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Text style={styles.cardSub}>{text}</Text>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    tabBarWrap: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
      paddingVertical: 10,
    },
    tabBar: {
      paddingHorizontal: spacing.lg,
      gap: 8,
    },
    tabPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
    },
    tabPillActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    tabText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyBold,
      fontSize: 12.5,
    },
    tabTextActive: {
      color: colors.accentInk,
    },
    scroll: {
      padding: spacing.lg,
      paddingBottom: 60,
    },
    stack: {
      gap: 14,
    },
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 16,
      gap: 12,
    },
    cardTopRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    cardTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 18,
      letterSpacing: -0.3,
    },
    cardSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 18,
    },
    resetBtn: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgePill: {
      alignSelf: 'flex-start',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    badgeText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
    },
    row2: {
      flexDirection: 'row',
      gap: 10,
    },
    row3: {
      flexDirection: 'row',
      gap: 8,
    },
    inputWrap: {
      flex: 1,
      gap: 5,
    },
    inputLabel: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.4,
    },
    input: {
      minHeight: 44,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 14.5,
      fontVariant: ['tabular-nums'],
    },
    segRow: {
      flexDirection: 'row',
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      padding: 3,
      gap: 3,
    },
    segBtn: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 7,
      alignItems: 'center',
    },
    segBtnActive: {
      backgroundColor: colors.accent,
    },
    segText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 12,
    },
    segTextActive: {
      color: colors.accentInk,
    },
    catGrid: {
      flexDirection: 'row',
      gap: 6,
    },
    catBox: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 4,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      gap: 2,
    },
    catTitle: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyBold,
      fontSize: 11,
    },
    catRange: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 9,
    },
    metricList: {
      gap: 6,
    },
    metricRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    metricLabel: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
    },
    metricValue: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 13,
      fontVariant: ['tabular-nums'],
    },
    readoutBox: {
      borderRadius: radius.md,
      borderWidth: 1.5,
      paddingVertical: 14,
      paddingHorizontal: 14,
      alignItems: 'center',
      gap: 4,
    },
    readoutLabel: {
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 1,
    },
    readoutValue: {
      fontFamily: fonts.displayBold,
      fontSize: 32,
      letterSpacing: -0.8,
      fontVariant: ['tabular-nums'],
    },
    readoutSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      textAlign: 'center',
    },
    subHead: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.9,
      paddingTop: 4,
    },
    divider: {
      height: 1,
      backgroundColor: colors.borderSubtle,
    },
    presetRow: {
      flexDirection: 'row',
      gap: 8,
    },
    presetChip: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
    },
    presetText: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 11.5,
    },
    kpiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    kpiBox: {
      minWidth: '47%',
      flexGrow: 1,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 12,
      alignItems: 'center',
      gap: 3,
    },
    kpiLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.8,
    },
    kpiValue: {
      color: colors.accent,
      fontFamily: fonts.displayBold,
      fontSize: 22,
      fontVariant: ['tabular-nums'],
    },
    interpCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 14,
    },
    interpTitle: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 1,
    },
    interpText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 18,
    },
  });
