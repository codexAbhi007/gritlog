import * as Haptics from 'expo-haptics';
import {
  Check,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  Layers,
  Play,
  Search,
  Timer,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { WeekStart } from '../../domain/profile';
import {
  DEFAULT_WORKOUT_SETTINGS,
  loadWorkoutSettings,
  saveWorkoutSettings,
  type WorkoutSettings,
} from '../../storage/workoutSettingsStore';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

/* -------------------------------------------------------------------------- */
/*                                 FAQ DATA                                   */
/* -------------------------------------------------------------------------- */

interface FaqItem {
  id: string;
  question: string;
  category: string;
  answer: string[];
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'prog-vs-rt',
    category: 'Programs',
    question: 'How do Programs and Routines work together?',
    answer: [
      'A Routine is a reusable weekly workout split (e.g., Push/Pull/Legs or Upper/Lower). A Program chains one or more routines into multi-week phases (for example: 4 weeks Foundation → 4 weeks Overload → 1 week Deload).',
      'Only one Program or standalone Routine can be active at a time. Programs always take priority: auto-generated phase routines stay hidden from the Routines tab so your list stays clean, and if you add your own custom routine to a Custom Program its toggle is hidden until the program is removed.',
    ],
  },
  {
    id: 'pin-loaded',
    category: 'Exercises',
    question: 'How do I log Pin-Loaded gym machines with no weight labels?',
    answer: [
      'Many selectorized machines only have numbered pin slots instead of kg/lb markings. In the Exercise library, mark a machine as Pin-Loaded and optionally record the machine brand or station.',
      'Inside Routines and Live Workouts, tap the KG/PIN column header to toggle between weight and Pin # (supports half-plates like 4.5). Gritlog stores both modes cleanly in SQLite.',
    ],
  },
  {
    id: 'auto-prog',
    category: 'Programs',
    question: 'How does progressive overload work in Gritlog?',
    answer: [
      'Set a Rep Range (e.g., 8–12 reps) on your exercises. Once your logged reps reach the top of the range, Gritlog surfaces concrete overload suggestions: +2.5 kg (metric), +5 lb (imperial), or +1 pin on selectorized machines.',
      'Editing reps, load, or set type on an earlier set inside the Routine Editor also cascades forward to consecutive sets automatically so updating plans takes one tap.',
    ],
  },
  {
    id: 'valid-streak',
    category: 'Tracking',
    question: 'What counts as a valid Workout and Streak day?',
    answer: [
      'A logged session counts toward your stats, weekly chart, Consistency heatmap, and streak only when it has at least 1 completed set AND at least 1 minute of training time.',
      'Streaks count consecutive local calendar days with a valid session. Tap any shaded square on the Consistency heatmap on Today to inspect the session name, start time, duration, and sets.',
    ],
  },
  {
    id: 'rest-supersets',
    category: 'Routines',
    question: 'How do Rest Timers, Rep Ranges & Supersets work?',
    answer: [
      'Every routine has a Universal Rest Timer toggle (defaults to OFF / 0s) with separate intervals between sets and between exercises. You can override rest per exercise via its custom rest pill.',
      'Pair adjacent exercises into a Superset via the ⋮ options menu on any exercise. During a Live Workout, sets stay sequentially gated so you check them off in order while still allowing edits or deletions anytime.',
    ],
  },
  {
    id: 'joint-safety',
    category: 'Safety',
    question: 'How does the Joint-Safety filter protect me?',
    answer: [
      'Any joint or health limitations you select during onboarding or inside the Program Generator (e.g., knees, lower back, shoulders, wrists/elbows, low impact) automatically filter out contraindicated exercises from the 897-exercise offline library.',
      'If no safe library match exists for a slot, Gritlog creates a safe custom fallback exercise locally.',
    ],
  },
  {
    id: 'calculators-sync',
    category: 'Analytics',
    question: 'How do Calculators, Profile & Analysis stay in sync?',
    answer: [
      'Updating your weight, height, age, waist, or unit preference in Settings or logging smart-scale body metrics in Analysis automatically syncs across BMI, Body Fat %, BMR, Ideal Weight, FFMI, 1RM, and Target Heart Rate calculators.',
    ],
  },
  {
    id: 'pdf-report',
    category: 'Analytics',
    question: 'How do I export a branded PDF Analysis Report?',
    answer: [
      'Open More → Analysis and tap Download PDF. Gritlog generates a formatted report containing your body metrics, volume trends, and strength progression and saves it directly to the folder you pick on your device.',
    ],
  },
  {
    id: 'offline-backup',
    category: 'Privacy',
    question: 'Is my data offline and how do backups work?',
    answer: [
      'Yes — Gritlog is local-first. Your profile, 897-exercise catalog, custom exercises, routines, programs, workouts, hydration logs, and body metrics all live in on-device SQLite with zero required login.',
      'Go to Settings → Export & Import Data to save a complete JSON backup anytime and restore it on another device.',
    ],
  },
  {
    id: 'sets-muscle',
    category: 'Analytics',
    question: 'How are "Sets per Muscle Group" counted?',
    answer: [
      'Gritlog counts completed working sets from valid logged sessions grouped by each exercise’s primary muscle group. As a rule of thumb, aim for 6–10 sets/muscle/wk (beginner), 10–16 (intermediate), or 16–22+ (advanced).',
    ],
  },
];

/* -------------------------------------------------------------------------- */
/*                                 FAQ VIEW                                   */
/* -------------------------------------------------------------------------- */

export function FaqView() {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<FaqItem | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.answer.some((p) => p.toLowerCase().includes(q)),
    );
  }, [query]);

  return (
    <View style={styles.container}>
      <View style={styles.searchBox}>
        <Search size={16} color={palette.inkMuted} strokeWidth={2.2} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search topics"
          placeholderTextColor={palette.inkMuted}
          style={styles.searchInput}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <X size={15} color={palette.inkMuted} />
          </Pressable>
        )}
      </View>

      {filtered.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>No matching topics found.</Text>
        </View>
      ) : (
        <View style={styles.faqList}>
          {filtered.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => {
                void Haptics.selectionAsync();
                setSelected(item);
              }}
              style={styles.faqCard}
            >
              <Text style={styles.faqQuestion}>{item.question}</Text>
              <ChevronRight size={17} color={palette.inkMuted} strokeWidth={2} />
            </Pressable>
          ))}
        </View>
      )}

      {/* FAQ Answer Sheet */}
      <Modal
        visible={Boolean(selected)}
        animationType="slide"
        transparent
        onRequestClose={() => setSelected(null)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.sheetTag}>{selected?.category.toUpperCase()}</Text>
                <Text style={styles.sheetTitle}>{selected?.question}</Text>
              </View>
              <Pressable onPress={() => setSelected(null)} style={styles.closeBtn}>
                <X size={18} color={palette.inkSecondary} strokeWidth={2.4} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.sheetBody}>
              {selected?.answer.map((para, idx) => (
                <Text key={idx} style={styles.sheetPara}>
                  {para}
                </Text>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                           GETTING STARTED VIEW                             */
/* -------------------------------------------------------------------------- */

export function GettingStartedView() {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.guideWrap}>
      <Text style={styles.guideLead}>Getting started</Text>
      <Text style={styles.guideText}>
        Starting a workout is simple. Generate a structured Program, build a reusable Routine, or tap Start on Today to jump straight in.
      </Text>

      {/* Native Theme-Aware Mockup Card 1 */}
      <View style={styles.mockFrame}>
        <View style={styles.mockHeader}>
          <Text style={styles.mockSmallTag}>TODAY</Text>
          <Text style={styles.mockMeta}>4 exercises · 12 sets</Text>
        </View>
        <Text style={styles.mockTitle}>Legs B</Text>
        <View style={styles.mockAccentBtn}>
          <Play size={12} color={palette.accentInk} fill={palette.accentInk} />
          <Text style={styles.mockAccentBtnText}>Start</Text>
        </View>
      </View>

      <Text style={styles.guideText}>
        Log your weight (or Pin # for unlabeled machines) and reps for each set, then check off rows sequentially as you finish them.
      </Text>

      {/* Native Theme-Aware Mockup Card 2 */}
      <View style={styles.mockFrame}>
        <View style={styles.mockSetHeader}>
          <Text style={[styles.mockColLbl, { width: 32 }]}>SET</Text>
          <Text style={styles.mockColLbl}>KG / PIN</Text>
          <Text style={styles.mockColLbl}>REPS</Text>
          <Text style={[styles.mockColLbl, { width: 28, textAlign: 'right' }]}>DONE</Text>
        </View>
        {[
          { set: 'W', load: '40', reps: '10', done: true },
          { set: '1', load: '60', reps: '8', done: true },
          { set: '2', load: '60', reps: '8', done: false },
        ].map((r) => (
          <View key={r.set} style={[styles.mockSetRow, !r.done && { opacity: 0.5 }]}>
            <Text style={[styles.mockSetType, r.set === 'W' && { color: palette.accent }]}>
              {r.set}
            </Text>
            <Text style={styles.mockSetCell}>{r.load}</Text>
            <Text style={styles.mockSetCell}>{r.reps}</Text>
            <View style={[styles.mockCheck, r.done && styles.mockCheckDone]}>
              {r.done && <Check size={11} color={palette.accentInk} strokeWidth={3} />}
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.guideText}>
        Already trained earlier? Tap Log Manually or Log Past Workout to pick your exact date, start time, and end time with native calendar and clock pickers.
      </Text>

      <View style={styles.tipBox}>
        <Flame size={15} color={palette.accent} strokeWidth={2.2} />
        <Text style={styles.tipText}>
          Any session with at least 1 completed set and 1 minute duration lights up your Consistency heatmap and streak automatically.
        </Text>
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                             ROUTINE HELP VIEW                              */
/* -------------------------------------------------------------------------- */

export function RoutineHelpView() {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.guideWrap}>
      <Text style={styles.guideText}>
        Routines are reusable workout splits that save you time by letting you plan exercises, loads, rep ranges, and rest timers ahead of the gym.
      </Text>

      <View style={styles.mockFrame}>
        <View style={styles.mockHeader}>
          <Dumbbell size={14} color={palette.accent} strokeWidth={2.2} />
          <Text style={styles.mockSmallTag}>TAP + IN ROUTINES</Text>
        </View>
        <View style={styles.mockOptionRow}>
          <Text style={styles.mockOptionTitle}>Load Base Routines</Text>
          <Text style={styles.mockMeta}>6 proven splits</Text>
        </View>
        <View style={styles.mockOptionRow}>
          <Text style={styles.mockOptionTitle}>Create Custom Routine</Text>
          <Text style={styles.mockMeta}>From scratch</Text>
        </View>
      </View>

      <Text style={styles.guideSubhead}>Plan loads, rep ranges &amp; pin stacks</Text>
      <Text style={styles.guideText}>
        Tap the KG/PIN header to switch machines to Pin #. Tap REPS to switch between a fixed rep target and a Rep Range (e.g. 8–12). Editing an earlier row automatically cascades to consecutive sets below it.
      </Text>

      <Text style={styles.guideSubhead}>Rest timers, notes &amp; supersets</Text>
      <Text style={styles.guideText}>
        Turn on the Universal Rest Timer at the top of any routine to set default rest between sets and exercises, or override rest individually on any lift. Use the ⋮ menu to reorder, replace, or pair adjacent lifts into a Superset.
      </Text>

      <View style={styles.mockFrame}>
        <View style={styles.mockHeader}>
          <Timer size={14} color={palette.accent} strokeWidth={2.2} />
          <Text style={styles.mockSmallTag}>SET TYPES</Text>
        </View>
        <Text style={styles.mockMeta}>W · Warm-up   ·   N · Normal   ·   D · Drop Set   ·   F · Failure</Text>
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                             PROGRAM HELP VIEW                              */
/* -------------------------------------------------------------------------- */

export function ProgramHelpView() {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.guideWrap}>
      <Text style={styles.guideText}>
        A Program chains multiple routines into structured multi-week phases so your training volume and intensity progress automatically instead of stalling.
      </Text>

      <View style={styles.mockFrame}>
        <View style={styles.mockHeader}>
          <Layers size={14} color={palette.accent} strokeWidth={2.2} />
          <Text style={styles.mockSmallTag}>EXAMPLE PERIODIZATION</Text>
        </View>
        {[
          { num: '1', name: 'Accumulation', meta: '10–12 reps · 2–3 RIR', wks: '4w', active: true },
          { num: '2', name: 'Intensification', meta: '6–10 reps · 1–2 RIR', wks: '4w', active: false },
          { num: '3', name: 'Deload', meta: '10–12 reps · 4–5 RIR', wks: '1w', active: false },
        ].map((p) => (
          <View key={p.num} style={styles.mockPhaseRow}>
            <View style={[styles.mockPhaseDot, p.active && styles.mockPhaseDotActive]}>
              <Text style={[styles.mockPhaseNum, p.active && { color: palette.accentInk }]}>
                {p.num}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.mockOptionTitle, p.active && { color: palette.accent }]}>
                {p.name}
              </Text>
              <Text style={styles.mockMeta}>{p.meta}</Text>
            </View>
            <Text style={styles.mockMeta}>{p.wks}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.guideSubhead}>Smart Generate vs. Custom Program</Text>
      <Text style={styles.guideText}>
        Use Generate to build a complete periodized plan filtered by your goal, experience, equipment, focus areas, and joint-safety limits across all 897 offline exercises. Use Custom to plug your own standalone routines into ordered phases.
      </Text>

      <Text style={styles.guideSubhead}>Program Priority &amp; RIR</Text>
      <Text style={styles.guideText}>
        RIR (Reps in Reserve) means how many clean reps you leave in the tank at the end of a set. Programs always take priority over standalone Routines on Today — tap any phase row inside a program card to preview its exercises and days.
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                           WORKOUT SETTINGS VIEW                            */
/* -------------------------------------------------------------------------- */

const REST_OPTIONS = [
  { value: 0, label: 'Off' },
  { value: 60, label: '60s' },
  { value: 90, label: '90s' },
  { value: 120, label: '120s' },
  { value: 180, label: '180s' },
];

export function WorkoutSettingsView({
  weekStartsOn,
  onChangeWeekStart,
}: {
  weekStartsOn: WeekStart;
  onChangeWeekStart: (next: WeekStart) => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [settings, setSettings] = useState<WorkoutSettings>(DEFAULT_WORKOUT_SETTINGS);

  useEffect(() => {
    void loadWorkoutSettings().then(setSettings);
  }, []);

  const update = (patch: Partial<WorkoutSettings>) => {
    void Haptics.selectionAsync();
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveWorkoutSettings(next);
      return next;
    });
  };

  return (
    <View style={styles.wsWrap}>
      {/* Default Rest Timer */}
      <View style={styles.wsCard}>
        <View style={styles.wsRowTop}>
          <Clock size={16} color={palette.accent} strokeWidth={2.2} />
          <Text style={styles.wsLabel}>Default Rest Timer</Text>
          <Text style={styles.wsValue}>
            {settings.defaultRestTimerSec === 0 ? 'Off' : `${settings.defaultRestTimerSec}s`}
          </Text>
        </View>
        <View style={styles.restPills}>
          {REST_OPTIONS.map((opt) => {
            const active = settings.defaultRestTimerSec === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => update({ defaultRestTimerSec: opt.value })}
                style={[styles.restPill, active && styles.restPillActive]}
              >
                <Text style={[styles.restPillText, active && styles.restPillTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* First Day of the Week */}
      <View style={styles.wsCard}>
        <Text style={styles.wsLabel}>First Day of the Week</Text>
        <View style={styles.restPills}>
          {(['monday', 'sunday'] as WeekStart[]).map((day) => {
            const active = weekStartsOn === day;
            return (
              <Pressable
                key={day}
                onPress={() => onChangeWeekStart(day)}
                style={[styles.restPill, active && styles.restPillActive]}
              >
                <Text style={[styles.restPillText, active && styles.restPillTextActive]}>
                  {day === 'monday' ? 'Monday' : 'Sunday'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Toggle Rows */}
      <View style={styles.wsList}>
        <ToggleRow
          label="Keep Awake During Workout"
          desc="Prevent the screen from sleeping while logging a live workout."
          value={settings.keepAwake}
          onToggle={(v) => update({ keepAwake: v })}
        />
        <ToggleRow
          label="Auto-Start Rest Timer"
          desc="Automatically trigger rest countdown after checking off a set."
          value={settings.autoStartRestTimer}
          onToggle={(v) => update({ autoStartRestTimer: v })}
        />
        <ToggleRow
          label="RPE Tracking"
          desc="Show Rated Perceived Exertion (RPE) notes when logging effort."
          value={settings.rpeTracking}
          onToggle={(v) => update({ rpeTracking: v })}
        />
        <ToggleRow
          label="Smart Superset Scrolling"
          desc="Automatically advance to the next paired exercise in a superset."
          value={settings.smartSupersetScroll}
          onToggle={(v) => update({ smartSupersetScroll: v })}
        />
        <ToggleRow
          label="Inline Timer"
          desc="Display a built-in stopwatch for duration-based exercises."
          value={settings.inlineTimer}
          onToggle={(v) => update({ inlineTimer: v })}
        />
        <ToggleRow
          label="Live PR Feedback"
          desc="Play a celebratory haptic when you surpass a previous best."
          value={settings.livePrHaptics}
          onToggle={(v) => update({ livePrHaptics: v })}
          last
        />
      </View>
    </View>
  );
}

function ToggleRow({
  label,
  desc,
  value,
  last = false,
  onToggle,
}: {
  label: string;
  desc: string;
  value: boolean;
  last?: boolean;
  onToggle: (v: boolean) => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.toggleRow, !last && styles.toggleRowBorder]}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.wsLabel}>{label}</Text>
        <Text style={styles.wsDesc}>{desc}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{
          false: palette.bgElevated,
          true: withAlpha(palette.accent, 0.45),
        }}
        thumbColor={value ? palette.accent : palette.inkMuted}
      />
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    container: {
      gap: 12,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 13,
      minHeight: 44,
    },
    searchInput: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 14,
      paddingVertical: 0,
    },
    emptyWrap: {
      paddingVertical: 32,
      alignItems: 'center',
    },
    emptyText: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 13.5,
    },
    faqList: {
      gap: 9,
    },
    faqCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 15,
      paddingVertical: 15,
    },
    faqQuestion: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 14,
      lineHeight: 20,
    },
    sheetBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.68)',
      justifyContent: 'flex-end',
    },
    sheet: {
      maxHeight: '72%',
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderTopWidth: 1.5,
      borderColor: colors.borderStrong,
      paddingTop: spacing.lg,
      paddingBottom: spacing.xl,
    },
    sheetHead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingHorizontal: spacing.lg,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    sheetTag: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.7,
    },
    sheetTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 19,
      lineHeight: 24,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetBody: {
      padding: spacing.lg,
      gap: 12,
    },
    sheetPara: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 14,
      lineHeight: 21,
    },
    guideWrap: {
      gap: 14,
    },
    guideLead: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 22,
    },
    guideSubhead: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15.5,
      marginTop: 4,
    },
    guideText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 14,
      lineHeight: 21,
    },
    mockFrame: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 15,
      gap: 10,
    },
    mockHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    mockSmallTag: {
      flex: 1,
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.7,
    },
    mockTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 19,
    },
    mockMeta: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    mockAccentBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
    },
    mockAccentBtnText: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 13,
    },
    mockSetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 4,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    mockColLbl: {
      flex: 1,
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
    },
    mockSetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 4,
    },
    mockSetType: {
      width: 32,
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 12,
    },
    mockSetCell: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.monoMedium,
      fontSize: 12.5,
    },
    mockCheck: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mockCheckDone: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    mockOptionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 8,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    mockOptionTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    mockPhaseRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    mockPhaseDot: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mockPhaseDotActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    mockPhaseNum: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10,
    },
    tipBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      padding: 13,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: withAlpha(colors.accent, 0.4),
    },
    tipText: {
      flex: 1,
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 18,
    },
    wsWrap: {
      gap: 12,
    },
    wsCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 15,
      gap: 11,
    },
    wsRowTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    wsLabel: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
    },
    wsValue: {
      color: colors.accent,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
    },
    wsDesc: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
      lineHeight: 17,
    },
    restPills: {
      flexDirection: 'row',
      gap: 6,
    },
    restPill: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    restPillActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    restPillText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
    },
    restPillTextActive: {
      color: colors.accentInk,
    },
    wsList: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingHorizontal: 15,
      paddingVertical: 14,
    },
    toggleRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
  });
