import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  Bell,
  BellRing,
  CalendarCheck2,
  ChevronRight,
  Clock,
  Droplets,
  ExternalLink,
  Footprints,
  HeartPulse,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GritDateTimePickerModal } from '../../components/GritDateTimePickerModal';
import { gritAlert } from '../../components/GritDialog';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button3D } from '../../components/Button3D';
import { HealthConnectIcon } from '../../components/HealthConnectIcon';
import { GritSpinner } from '../../components/Loaders';
import type { UserProfile } from '../../domain/profile';
import {
  computeIntervalSlots,
  DAY_SHORT_LABELS,
  formatClockTime,
  formatIntervalLabel,
  REMINDER_INTERVAL_PRESETS,
  REMINDER_QUICK_TEMPLATES,
  type Reminder,
  type ReminderScheduleType,
  type ReminderTemplateKey,
} from '../../domain/reminders';
import {
  checkHealthConnectAvailability,
  connectHealthConnect,
  DEFAULT_HC_STATE,
  disconnectHealthConnect,
  loadHealthConnectState,
  openHealthConnectAppSettings,
  saveHealthConnectState,
  syncFromHealthConnect,
  type HealthConnectAvailability,
  type HealthConnectState,
} from '../../services/healthConnectService';
import {
  checkNotificationPermissionStatus,
  requestNotificationPermissions,
  sendTestNotification,
  syncAllReminderNotifications,
  type PermissionCheckResult,
} from '../../services/notificationService';
import {
  addHydrationLog,
  getHydrationForDate,
  listReminders,
  saveReminder,
  softDeleteReminder,
  toggleReminderEnabled,
  undoLastHydrationLog,
} from '../../storage/reminderRepository';
import { getLocalDateString } from '../../domain/exercise';
import { isHabitDoneForDay, type Habit } from '../../domain/habits';
import { getHabitLogsMap, listHabits } from '../../storage/habitRepository';
import { HabitTrackerView } from './HabitTrackerView';
import {
  addHeartRateLog,
  addStepLog,
  deleteHeartRateLog,
  getStepsForDate,
  HR_CONTEXT_LABELS,
  listHeartRateLogs,
  undoLastStepLog,
  type HeartRateContext,
  type HeartRateLogEntry,
} from '../../storage/vitalsRepository';
import {
  DEFAULT_TRACKING_SETTINGS,
  formatWaterAmount,
  getWaterPresets,
  loadTrackingSettings,
  mlToOz,
  ozToMl,
  saveTrackingSettings,
  type TrackingSettings,
} from '../../storage/vitalsStore';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

interface UtilitiesScreenProps {
  profile: UserProfile;
  initialSection?: 'hub' | 'water' | 'habits' | 'steps' | 'hr' | 'reminders' | 'health_connect';
  onHydrationChanged?: () => void;
  onProfileUpdated?: (next: UserProfile) => void;
}

export function UtilitiesScreen({
  profile,
  initialSection = 'hub',
  onHydrationChanged,
  onProfileUpdated,
}: UtilitiesScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<
    'hub' | 'water' | 'habits' | 'steps' | 'hr' | 'reminders' | 'health_connect'
  >(initialSection);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [habitsSummary, setHabitsSummary] = useState({ total: 0, doneToday: 0 });
  const [todayMl, setTodayMl] = useState(0);
  const [todayLogsCount, setTodayLogsCount] = useState(0);
  const [notifPerm, setNotifPerm] = useState<PermissionCheckResult | null>(null);

  // Health Connect
  const [hcState, setHcState] = useState<HealthConnectState>(DEFAULT_HC_STATE);
  const [hcAvail, setHcAvail] = useState<HealthConnectAvailability>('unsupported');
  const [hcBusy, setHcBusy] = useState(false);

  // Daily vitals (Step Count & Heart Rate)
  const [tracking, setTracking] = useState<TrackingSettings>(DEFAULT_TRACKING_SETTINGS);
  const [todaySteps, setTodaySteps] = useState(0);
  const [stepLogsCount, setStepLogsCount] = useState(0);
  const [stepInput, setStepInput] = useState('');
  const [editingStepGoal, setEditingStepGoal] = useState(false);
  const [stepGoalInput, setStepGoalInput] = useState('');
  const [hrLogs, setHrLogs] = useState<HeartRateLogEntry[]>([]);
  const [bpmInput, setBpmInput] = useState('');
  const [hrContext, setHrContext] = useState<HeartRateContext>('resting');

  // Water goal inline override
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState('');

  // Custom / Water Reminder editor modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [draftTemplateKey, setDraftTemplateKey] = useState<ReminderTemplateKey>('custom');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftEnabled, setDraftEnabled] = useState(true);
  const [draftScheduleType, setDraftScheduleType] = useState<ReminderScheduleType>('daily_time');
  const [draftIntervalMin, setDraftIntervalMin] = useState(60);
  const [draftStartHour, setDraftStartHour] = useState(8);
  const [draftStartMin, setDraftStartMin] = useState(0);
  const [draftEndHour, setDraftEndHour] = useState(22);
  const [draftEndMin, setDraftEndMin] = useState(0);
  const [draftDays, setDraftDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [timePickerTarget, setTimePickerTarget] = useState<'start' | 'end' | null>(null);
  const [saving, setSaving] = useState(false);

  const timeDateFromHM = (hour: number, minute: number) => {
    const d = new Date();
    d.setHours(hour, minute, 0, 0);
    return d;
  };

  const handleReminderTimeConfirm = (picked: Date) => {
    const target = timePickerTarget;
    setTimePickerTarget(null);
    if (!target) return;
    if (target === 'start') {
      setDraftStartHour(picked.getHours());
      setDraftStartMin(picked.getMinutes());
    } else {
      setDraftEndHour(picked.getHours());
      setDraftEndMin(picked.getMinutes());
    }
  };

  const refresh = useCallback(async () => {
    const todayStr = getLocalDateString();
    const [list, hyd, perm, tr, st, hrs, hcs, hca, habList, habLogs] = await Promise.all([
      listReminders(),
      getHydrationForDate(),
      checkNotificationPermissionStatus(),
      loadTrackingSettings(),
      getStepsForDate(),
      listHeartRateLogs(12),
      loadHealthConnectState(),
      checkHealthConnectAvailability(),
      listHabits(),
      getHabitLogsMap(todayStr),
    ]);
    setReminders(list);
    setTodayMl(hyd.totalMl);
    setTodayLogsCount(hyd.logs.length);
    setNotifPerm(perm);
    setTracking(tr);
    setTodaySteps(st.totalSteps);
    setStepLogsCount(st.logs.length);
    setHrLogs(hrs);
    setHcState(hcs);
    setHcAvail(hca);
    const doneToday = habList.filter((h: Habit) =>
      isHabitDoneForDay(h, habLogs[h.id]?.[todayStr] ?? 0),
    ).length;
    setHabitsSummary({ total: habList.length, doneToday });
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Re-check permission status whenever user returns from Android App Settings
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void checkNotificationPermissionStatus().then((perm) => setNotifPerm(perm));
        void checkHealthConnectAvailability().then((avail) => setHcAvail(avail));
      }
    });
    return () => sub.remove();
  }, []);

  const waterReminder = reminders.find((r) => r.templateKey === 'water') ?? null;
  const customReminders = reminders.filter((r) => r.templateKey !== 'water');

  const autoWaterGoalMl = profile.targets.hydrationMl || 2500;
  const waterGoalMl = waterReminder?.targetValue ?? autoWaterGoalMl;
  const waterPct = Math.min(100, Math.round((todayMl / Math.max(1, waterGoalMl)) * 100));

  const waterSlots = waterReminder
    ? computeIntervalSlots(
        waterReminder.startHour,
        waterReminder.startMinute,
        waterReminder.endHour,
        waterReminder.endMinute,
        waterReminder.intervalMinutes,
      )
    : [];

  const showPermissionAlert = (title: string, status?: string, error?: string) => {
    const detail = error
      ? `Error: ${error}`
      : `Permission status: ${status ?? 'denied'}.\n\nEnable notifications in Android Settings → Apps → Expo Go / gritlog → Notifications.`;
    gritAlert(title, detail, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open Settings', onPress: () => void Linking.openSettings() },
    ]);
  };

  const handleToggle = async (rem: Reminder, next: boolean) => {
    void Haptics.selectionAsync();
    if (next) {
      const perm = await requestNotificationPermissions();
      if (!perm.granted) {
        showPermissionAlert('Notifications Disabled', perm.status, perm.error);
        return;
      }
    }
    await toggleReminderEnabled(rem.id, next);
    const updatedList = await listReminders();
    setReminders(updatedList);
    await syncAllReminderNotifications(updatedList);
    onHydrationChanged?.();
  };

  const handleAddWater = async (amountMl: number) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await addHydrationLog(amountMl);
    const hyd = await getHydrationForDate();
    setTodayMl(hyd.totalMl);
    setTodayLogsCount(hyd.logs.length);
    onHydrationChanged?.();
  };

  const handleUndoWater = async () => {
    void Haptics.selectionAsync();
    const ok = await undoLastHydrationLog();
    if (!ok) return;
    const hyd = await getHydrationForDate();
    setTodayMl(hyd.totalMl);
    setTodayLogsCount(hyd.logs.length);
    onHydrationChanged?.();
  };

  const handleSaveWaterGoal = async (override: number | null) => {
    if (!waterReminder) return;
    await saveReminder({
      id: waterReminder.id,
      templateKey: 'water',
      title: waterReminder.title,
      body: waterReminder.body,
      enabled: waterReminder.enabled,
      scheduleType: waterReminder.scheduleType,
      intervalMinutes: waterReminder.intervalMinutes,
      startHour: waterReminder.startHour,
      startMinute: waterReminder.startMinute,
      endHour: waterReminder.endHour,
      endMinute: waterReminder.endMinute,
      days: waterReminder.days,
      targetValue: override,
    });
    setEditingGoal(false);
    await refresh();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleTestNotification = async (title: string, body: string) => {
    void Haptics.selectionAsync();
    const res = await sendTestNotification(title, body);
    if (!res.ok) {
      showPermissionAlert('Permission Required', res.status, res.error);
      return;
    }
    gritAlert('Test Scheduled', 'You will receive a notification in ~2 seconds.');
  };

  const openEditorForReminder = (rem: Reminder) => {
    setEditingReminder(rem);
    setDraftTemplateKey(rem.templateKey);
    setDraftTitle(rem.title);
    setDraftBody(rem.body);
    setDraftEnabled(rem.enabled);
    setDraftScheduleType(rem.scheduleType);
    setDraftIntervalMin(rem.intervalMinutes);
    setDraftStartHour(rem.startHour);
    setDraftStartMin(rem.startMinute);
    setDraftEndHour(rem.endHour);
    setDraftEndMin(rem.endMinute);
    setDraftDays(rem.days);
    setEditorOpen(true);
  };

  const openEditorForNew = (tpl?: (typeof REMINDER_QUICK_TEMPLATES)[number]) => {
    setEditingReminder(null);
    setDraftTemplateKey(tpl?.templateKey ?? 'custom');
    setDraftTitle(tpl?.title ?? '');
    setDraftBody(tpl?.body ?? '');
    setDraftEnabled(true);
    setDraftScheduleType(tpl?.scheduleType ?? 'daily_time');
    setDraftIntervalMin(tpl?.intervalMinutes ?? 60);
    setDraftStartHour(tpl?.startHour ?? 9);
    setDraftStartMin(tpl?.startMinute ?? 0);
    setDraftEndHour(tpl?.endHour ?? 21);
    setDraftEndMin(tpl?.endMinute ?? 0);
    setDraftDays([0, 1, 2, 3, 4, 5, 6]);
    setEditorOpen(true);
  };

  const handleSaveEditor = async () => {
    if (!draftTitle.trim()) {
      gritAlert('Title Required', 'Enter a short title for this reminder.');
      return;
    }
    setSaving(true);
    try {
      let enabled = draftEnabled;
      if (enabled) {
        const perm = await requestNotificationPermissions();
        if (!perm.granted) {
          enabled = false;
          showPermissionAlert('Saved as OFF', perm.status, perm.error);
        }
      }
      await saveReminder({
        id: editingReminder?.id,
        templateKey: draftTemplateKey,
        title: draftTitle,
        body: draftBody,
        enabled,
        scheduleType: draftScheduleType,
        intervalMinutes: draftIntervalMin,
        startHour: draftStartHour,
        startMinute: draftStartMin,
        endHour: draftEndHour,
        endMinute: draftEndMin,
        days: draftDays,
        targetValue: editingReminder?.targetValue ?? null,
      });
      const updatedList = await listReminders();
      setReminders(updatedList);
      await syncAllReminderNotifications(updatedList);
      setEditorOpen(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteReminder = (rem: Reminder) => {
    gritAlert('Delete Reminder?', `Remove "${rem.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await softDeleteReminder(rem.id);
          const updatedList = await listReminders();
          setReminders(updatedList);
          await syncAllReminderNotifications(updatedList);
        },
      },
    ]);
  };

  const toggleDraftDay = (dayIdx: number) => {
    void Haptics.selectionAsync();
    setDraftDays((prev) => {
      if (prev.includes(dayIdx)) {
        return prev.length > 1 ? prev.filter((d) => d !== dayIdx) : prev;
      }
      return [...prev, dayIdx].sort((a, b) => a - b);
    });
  };

  const updateTracking = async (patch: Partial<TrackingSettings>) => {
    const next: TrackingSettings = { ...tracking, ...patch };
    setTracking(next);
    await saveTrackingSettings(next);
    onHydrationChanged?.();
  };

  const handleAddSteps = async (amount: number) => {
    if (!Number.isFinite(amount) || amount < 1) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await addStepLog(amount);
    const st = await getStepsForDate();
    setTodaySteps(st.totalSteps);
    setStepLogsCount(st.logs.length);
    setStepInput('');
    onHydrationChanged?.();
  };

  const handleUndoStep = async () => {
    void Haptics.selectionAsync();
    const ok = await undoLastStepLog();
    if (!ok) return;
    const st = await getStepsForDate();
    setTodaySteps(st.totalSteps);
    setStepLogsCount(st.logs.length);
    onHydrationChanged?.();
  };

  const handleAddHr = async () => {
    const bpm = parseInt(bpmInput, 10);
    if (!Number.isFinite(bpm) || bpm < 30 || bpm > 250) {
      gritAlert('Invalid Heart Rate', 'Enter a value between 30 and 250 bpm.');
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await addHeartRateLog({ bpm, context: hrContext });
    setBpmInput('');
    setHrLogs(await listHeartRateLogs(12));
    onHydrationChanged?.();
  };

  const handleDeleteHr = async (id: string) => {
    void Haptics.selectionAsync();
    await deleteHeartRateLog(id);
    setHrLogs(await listHeartRateLogs(12));
    onHydrationChanged?.();
  };

  const handleHcConnect = async () => {
    setHcBusy(true);
    try {
      const res = await connectHealthConnect();
      if (!res.ok) {
        gritAlert('Health Connect', res.reason ?? 'Could not connect.');
        return;
      }
      if (res.state) setHcState(res.state);
      const syncRes = await syncFromHealthConnect(profile, onProfileUpdated);
      setHcState(syncRes.state);
      await refresh();
      onHydrationChanged?.();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const parts: string[] = [];
      if (syncRes.stepsSynced !== null) {
        parts.push(`${syncRes.stepsSynced.toLocaleString()} steps`);
      }
      if (syncRes.bpmSynced !== null) {
        parts.push(`${syncRes.bpmSynced} bpm`);
      }
      if (syncRes.weightKgSynced !== null) {
        parts.push(`${syncRes.weightKgSynced} kg`);
      }
      gritAlert(
        'Connected',
        parts.length > 0
          ? `Health Connect linked and synced: ${parts.join(', ')}.`
          : 'Health Connect linked. Data will sync automatically when you open gritlog.',
      );
    } finally {
      setHcBusy(false);
    }
  };

  const handleHcSyncNow = async () => {
    setHcBusy(true);
    try {
      const syncRes = await syncFromHealthConnect(profile, onProfileUpdated);
      setHcState(syncRes.state);
      if (!syncRes.ok) {
        gritAlert('Sync Failed', syncRes.error ?? 'Could not sync from Health Connect.');
        return;
      }
      await refresh();
      onHydrationChanged?.();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const parts: string[] = [];
      if (syncRes.stepsSynced !== null) {
        parts.push(`${syncRes.stepsSynced.toLocaleString()} steps`);
      }
      if (syncRes.bpmSynced !== null) {
        parts.push(`${syncRes.bpmSynced} bpm`);
      }
      if (syncRes.weightKgSynced !== null) {
        parts.push(`${syncRes.weightKgSynced} kg`);
      }
      gritAlert(
        'Synced',
        parts.length > 0 ? `Updated: ${parts.join(', ')}.` : 'Already up to date.',
      );
    } finally {
      setHcBusy(false);
    }
  };

  const handleHcDisconnect = () => {
    gritAlert(
      'Disconnect Health Connect?',
      'Your already synced logs stay safely in gritlog. Future automatic syncing will stop.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: async () => {
            const next = await disconnectHealthConnect();
            setHcState(next);
            void Haptics.selectionAsync();
          },
        },
      ],
    );
  };

  const handleHcTogglePref = async (
    key:
      | 'syncSteps'
      | 'syncHeartRate'
      | 'syncBodyMetrics'
      | 'syncNutrition'
      | 'syncRecovery',
    value: boolean,
  ) => {
    void Haptics.selectionAsync();
    const next: HealthConnectState = { ...hcState, [key]: value };
    setHcState(next);
    await saveHealthConnectState(next);
  };

  const formatLastSync = (iso: string | null) => {
    if (!iso) return 'Never synced';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recently';
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `Last synced ${h12}:${m} ${ampm}`;
  };

  if (loading) {
    return (
      <View style={styles.loaderWrap}>
        <GritSpinner size={64} />
      </View>
    );
  }

  const sectionTitleMap: Record<typeof section, string> = {
    hub: 'Utilities',
    water: 'Drink Water',
    habits: 'Habit Tracker',
    steps: 'Step Count',
    hr: 'Heart Rate',
    reminders: 'Custom Reminders',
    health_connect: 'Health Connect',
  };
  const stepPct = Math.min(100, Math.round((todaySteps / Math.max(1, tracking.dailyStepGoal)) * 100));
  const latestHr = hrLogs[0] ?? null;
  const activeCustomCount = customReminders.filter((r) => r.enabled).length;

  return (
    <View style={styles.root}>
      {section !== 'hub' && (
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            setSection('hub');
          }}
          style={styles.subHeader}
        >
          <ArrowLeft size={17} color={palette.inkPrimary} strokeWidth={2.3} />
          <Text style={styles.subHeaderTitle}>{sectionTitleMap[section]}</Text>
        </Pressable>
      )}

      {section === 'habits' ? (
        <HabitTrackerView
          onChanged={() => {
            void refresh();
            onHydrationChanged?.();
          }}
        />
      ) : (
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {section === 'hub' && (
          <View style={styles.hubList}>
            <Pressable onPress={() => setSection('water')} style={styles.hubCard}>
              <View style={styles.hubIcon}>
                <Droplets size={19} color={palette.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.hubTitle}>Drink Water</Text>
                <Text style={styles.hubSub}>
                  {formatWaterAmount(todayMl, tracking.waterUnit)} /{' '}
                  {formatWaterAmount(waterGoalMl, tracking.waterUnit)}
                  {waterReminder?.enabled ? ' · Reminder ON' : ''}
                </Text>
              </View>
              <ChevronRight size={16} color={palette.inkMuted} />
            </Pressable>

            <Pressable onPress={() => setSection('habits')} style={styles.hubCard}>
              <View style={styles.hubIcon}>
                <CalendarCheck2 size={19} color={palette.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.hubTitle}>Habit Tracker</Text>
                <Text style={styles.hubSub}>
                  {habitsSummary.total === 0
                    ? 'Discipline, sleep & avoid-habit routines'
                    : `${habitsSummary.doneToday}/${habitsSummary.total} done today`}
                </Text>
              </View>
              <ChevronRight size={16} color={palette.inkMuted} />
            </Pressable>

            <Pressable onPress={() => setSection('steps')} style={styles.hubCard}>
              <View style={styles.hubIcon}>
                <Footprints size={19} color={palette.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.hubTitle}>Step Count</Text>
                <Text style={styles.hubSub}>
                  {tracking.stepsEnabled
                    ? `${todaySteps.toLocaleString()} / ${tracking.dailyStepGoal.toLocaleString()} steps`
                    : 'Off · Tap to configure'}
                </Text>
              </View>
              <Switch
                value={tracking.stepsEnabled}
                onValueChange={(next) => {
                  void Haptics.selectionAsync();
                  void updateTracking({ stepsEnabled: next });
                }}
                trackColor={{ false: palette.borderStrong, true: palette.accent }}
                thumbColor={palette.inkPrimary}
              />
            </Pressable>

            <Pressable onPress={() => setSection('hr')} style={styles.hubCard}>
              <View style={styles.hubIcon}>
                <HeartPulse size={19} color={palette.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.hubTitle}>Heart Rate</Text>
                <Text style={styles.hubSub}>
                  {tracking.heartRateEnabled
                    ? latestHr
                      ? `Last: ${latestHr.bpm} bpm · ${HR_CONTEXT_LABELS[latestHr.context]}`
                      : 'On · No readings yet'
                    : 'Off · Tap to configure'}
                </Text>
              </View>
              <Switch
                value={tracking.heartRateEnabled}
                onValueChange={(next) => {
                  void Haptics.selectionAsync();
                  void updateTracking({ heartRateEnabled: next });
                }}
                trackColor={{ false: palette.borderStrong, true: palette.accent }}
                thumbColor={palette.inkPrimary}
              />
            </Pressable>

            <Pressable onPress={() => setSection('reminders')} style={styles.hubCard}>
              <View style={styles.hubIcon}>
                <Bell size={19} color={palette.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.hubTitle}>Custom Reminders</Text>
                <Text style={styles.hubSub}>
                  {customReminders.length === 0
                    ? 'Supplements, mobility & sleep alerts'
                    : `${activeCustomCount} active · ${customReminders.length} total`}
                </Text>
              </View>
              <ChevronRight size={16} color={palette.inkMuted} />
            </Pressable>

            <Pressable onPress={() => setSection('health_connect')} style={styles.hubCard}>
              <View style={styles.hubIcon}>
                <HealthConnectIcon size={21} color={palette.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.hubTitle}>Health Connect</Text>
                <Text style={styles.hubSub}>
                  {hcState.connected
                    ? `Connected · ${formatLastSync(hcState.lastSyncUtc)}`
                    : 'Sync steps, heart rate & weight'}
                </Text>
              </View>
              <ChevronRight size={16} color={palette.inkMuted} />
            </Pressable>
          </View>
        )}

        {/* Section: Drink Water */}
        {section === 'water' && waterReminder && (
          <Animated.View
            entering={FadeInDown.duration(260)}
            style={[styles.card, waterReminder.enabled && styles.cardActiveWater]}
          >
            <View style={styles.waterHead}>
              <View style={styles.waterIconWrap}>
                <Droplets size={20} color={palette.accent} strokeWidth={2.3} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.cardTitle}>Drink Water</Text>
                <Text style={styles.cardMeta}>
                  {formatIntervalLabel(waterReminder.intervalMinutes)} ·{' '}
                  {formatClockTime(waterReminder.startHour, waterReminder.startMinute)}–
                  {formatClockTime(waterReminder.endHour, waterReminder.endMinute)}
                </Text>
              </View>
              <Switch
                value={waterReminder.enabled}
                onValueChange={(next) => void handleToggle(waterReminder, next)}
                trackColor={{ false: palette.borderStrong, true: palette.accent }}
                thumbColor={palette.inkPrimary}
              />
            </View>

            {/* Daily Optional Water Logging */}
            <View style={styles.hydrationBox}>
              <View style={styles.hydTopRow}>
                <Text style={styles.hydValue}>
                  {tracking.waterUnit === 'oz'
                    ? mlToOz(todayMl).toLocaleString()
                    : todayMl.toLocaleString()}{' '}
                  <Text style={styles.hydGoal}>
                    / {formatWaterAmount(waterGoalMl, tracking.waterUnit)}
                  </Text>
                </Text>
                <Pressable
                  onPress={() => {
                    setGoalInput(
                      String(
                        tracking.waterUnit === 'oz' ? mlToOz(waterGoalMl) : waterGoalMl,
                      ),
                    );
                    setEditingGoal((e) => !e);
                  }}
                >
                  <Text style={styles.editGoalLink}>
                    {editingGoal ? 'Cancel' : 'Edit Goal'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${waterPct}%`, backgroundColor: palette.accent },
                  ]}
                />
              </View>

              <Text style={styles.hydHint}>
                {waterReminder.targetValue !== null
                  ? `Custom daily target (${waterPct}%)`
                  : `Auto-calculated from profile (${waterPct}%)`}
              </Text>

              {editingGoal && (
                <View style={styles.goalEditRow}>
                  <TextInput
                    value={goalInput}
                    onChangeText={(v) => setGoalInput(v.replace(/[^0-9]/g, ''))}
                    placeholder={
                      String(
                        tracking.waterUnit === 'oz'
                          ? mlToOz(autoWaterGoalMl)
                          : autoWaterGoalMl,
                      )
                    }
                    placeholderTextColor={palette.inkMuted}
                    keyboardType="number-pad"
                    style={styles.goalInput}
                    maxLength={5}
                  />
                  <Pressable
                    onPress={() => {
                      const raw = parseInt(goalInput, 10);
                      const mlVal = tracking.waterUnit === 'oz' ? ozToMl(raw) : raw;
                      if (!Number.isFinite(raw) || mlVal < 500) {
                        gritAlert(
                          'Invalid Goal',
                          tracking.waterUnit === 'oz'
                            ? 'Enter at least 17 oz.'
                            : 'Enter at least 500 ml.',
                        );
                        return;
                      }
                      void handleSaveWaterGoal(mlVal);
                    }}
                    style={styles.goalSaveBtn}
                  >
                    <Text style={styles.goalSaveText}>Save</Text>
                  </Pressable>
                  {waterReminder.targetValue !== null && (
                    <Pressable
                      onPress={() => void handleSaveWaterGoal(null)}
                      style={styles.goalResetBtn}
                      accessibilityLabel="Reset to auto goal"
                    >
                      <RotateCcw size={14} color={palette.inkSecondary} strokeWidth={2.4} />
                    </Pressable>
                  )}
                </View>
              )}

              {/* Quick-Log Buttons (Optional) */}
              <View style={styles.quickLogRow}>
                {getWaterPresets(tracking.waterUnit).map((amt) => (
                  <Pressable
                    key={amt}
                    onPress={() =>
                      void handleAddWater(tracking.waterUnit === 'oz' ? ozToMl(amt) : amt)
                    }
                    style={styles.quickWaterBtn}
                  >
                    <Text style={styles.quickWaterText}>
                      +{amt} {tracking.waterUnit}
                    </Text>
                  </Pressable>
                ))}
                {todayLogsCount > 0 && (
                  <Pressable
                    onPress={() => void handleUndoWater()}
                    style={styles.undoBtn}
                    accessibilityLabel="Undo last water log"
                  >
                    <RotateCcw size={13} color={palette.inkSecondary} strokeWidth={2.4} />
                  </Pressable>
                )}
              </View>
            </View>

            {/* Reminder Controls */}
            <View style={styles.waterActionsRow}>
              <Pressable
                onPress={() => openEditorForReminder(waterReminder)}
                style={styles.outlineBtn}
              >
                <Clock size={14} color={palette.inkPrimary} strokeWidth={2.3} />
                <Text style={styles.outlineBtnText}>
                  Schedule ({waterSlots.length}/day)
                </Text>
              </Pressable>
            </View>
          </Animated.View>
        )}

        {/* Section: Step Count */}
        {section === 'steps' && (
          <Animated.View entering={FadeInDown.duration(220)} style={styles.card}>
            <View style={styles.waterHead}>
              <View style={styles.waterIconWrap}>
                <Footprints size={20} color={palette.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.cardTitle}>Step Count</Text>
                <Text style={styles.cardMeta}>
                  Daily walking tracker
                </Text>
              </View>
              <Switch
                value={tracking.stepsEnabled}
                onValueChange={(next) => {
                  void Haptics.selectionAsync();
                  void updateTracking({ stepsEnabled: next });
                }}
                trackColor={{ false: palette.borderStrong, true: palette.accent }}
                thumbColor={palette.inkPrimary}
              />
            </View>

            <View style={styles.hydrationBox}>
              <View style={styles.hydTopRow}>
                <Text style={styles.hydValue}>
                  {todaySteps.toLocaleString()}{' '}
                  <Text style={styles.hydGoal}>/ {tracking.dailyStepGoal.toLocaleString()} steps</Text>
                </Text>
                <Pressable
                  onPress={() => {
                    setStepGoalInput(String(tracking.dailyStepGoal));
                    setEditingStepGoal((e) => !e);
                  }}
                >
                  <Text style={styles.editGoalLink}>
                    {editingStepGoal ? 'Cancel' : 'Edit Goal'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${stepPct}%`, backgroundColor: palette.accent },
                  ]}
                />
              </View>

              {editingStepGoal && (
                <View style={styles.goalEditRow}>
                  <TextInput
                    value={stepGoalInput}
                    onChangeText={(v) => setStepGoalInput(v.replace(/[^0-9]/g, ''))}
                    placeholder="8000"
                    placeholderTextColor={palette.inkMuted}
                    keyboardType="number-pad"
                    style={styles.goalInput}
                    maxLength={6}
                  />
                  <Pressable
                    onPress={() => {
                      const val = parseInt(stepGoalInput, 10);
                      if (!Number.isFinite(val) || val < 500) {
                        gritAlert('Invalid Goal', 'Enter at least 500 steps.');
                        return;
                      }
                      void updateTracking({ dailyStepGoal: val });
                      setEditingStepGoal(false);
                      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    }}
                    style={styles.goalSaveBtn}
                  >
                    <Text style={styles.goalSaveText}>Save</Text>
                  </Pressable>
                </View>
              )}

              <View style={styles.quickLogRow}>
                {[1000, 2500, 5000].map((amt) => (
                  <Pressable
                    key={amt}
                    onPress={() => void handleAddSteps(amt)}
                    style={styles.quickWaterBtn}
                  >
                    <Text style={styles.quickWaterText}>+{amt.toLocaleString()}</Text>
                  </Pressable>
                ))}
                {stepLogsCount > 0 && (
                  <Pressable
                    onPress={() => void handleUndoStep()}
                    style={styles.undoBtn}
                    accessibilityLabel="Undo last step log"
                  >
                    <RotateCcw size={13} color={palette.inkSecondary} strokeWidth={2.4} />
                  </Pressable>
                )}
              </View>

              <View style={styles.goalEditRow}>
                <TextInput
                  value={stepInput}
                  onChangeText={(v) => setStepInput(v.replace(/[^0-9]/g, ''))}
                  placeholder="Custom steps"
                  placeholderTextColor={palette.inkMuted}
                  keyboardType="number-pad"
                  style={styles.goalInput}
                  maxLength={6}
                />
                <Pressable
                  onPress={() => void handleAddSteps(parseInt(stepInput, 10))}
                  style={styles.goalSaveBtn}
                >
                  <Text style={styles.goalSaveText}>Add</Text>
                </Pressable>
              </View>
            </View>
          </Animated.View>
        )}

        {/* Section: Heart Rate */}
        {section === 'hr' && (
          <View style={styles.sectionBlock}>
            <Animated.View entering={FadeInDown.duration(220)} style={styles.card}>
              <View style={styles.waterHead}>
                <View style={styles.waterIconWrap}>
                  <HeartPulse size={20} color={palette.accent} strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={styles.cardTitle}>Heart Rate</Text>
                  <Text style={styles.cardMeta}>
                    Resting &amp; workout BPM
                  </Text>
                </View>
                <Switch
                  value={tracking.heartRateEnabled}
                  onValueChange={(next) => {
                    void Haptics.selectionAsync();
                    void updateTracking({ heartRateEnabled: next });
                  }}
                  trackColor={{ false: palette.borderStrong, true: palette.accent }}
                  thumbColor={palette.inkPrimary}
                />
              </View>

              <View style={styles.hydrationBox}>
                <View style={styles.goalEditRow}>
                  <TextInput
                    value={bpmInput}
                    onChangeText={(v) => setBpmInput(v.replace(/[^0-9]/g, ''))}
                    placeholder="BPM (e.g. 64)"
                    placeholderTextColor={palette.inkMuted}
                    keyboardType="number-pad"
                    style={styles.goalInput}
                    maxLength={3}
                  />
                  <Pressable onPress={() => void handleAddHr()} style={styles.goalSaveBtn}>
                    <Text style={styles.goalSaveText}>Log</Text>
                  </Pressable>
                </View>

                <View style={styles.quickLogRow}>
                  {(['resting', 'general', 'post_workout'] as const).map((ctx) => {
                    const active = hrContext === ctx;
                    return (
                      <Pressable
                        key={ctx}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setHrContext(ctx);
                        }}
                        style={[
                          styles.quickWaterBtn,
                          active && { backgroundColor: palette.accent, borderColor: palette.accent },
                        ]}
                      >
                        <Text
                          style={[
                            styles.quickWaterText,
                            active && { color: palette.accentInk },
                          ]}
                        >
                          {HR_CONTEXT_LABELS[ctx]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </Animated.View>

            {hrLogs.length > 0 && (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTag}>RECENT READINGS</Text>
                {hrLogs.map((h) => (
                  <View key={h.id} style={styles.remCard}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.remTitle}>{h.bpm} bpm</Text>
                      <Text style={styles.remMeta}>
                        {HR_CONTEXT_LABELS[h.context]} · {h.localDate}
                      </Text>
                    </View>
                    <Pressable onPress={() => void handleDeleteHr(h.id)} hitSlop={8}>
                      <Trash2 size={14} color={palette.inkMuted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Section: Custom Reminders */}
        {section === 'reminders' && (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTag}>CUSTOM REMINDERS</Text>

          {customReminders.length === 0 ? (
            <View style={styles.emptyCard}>
              <Bell size={20} color={palette.inkMuted} strokeWidth={2} />
              <Text style={styles.emptyText}>Add reminders for supplements, mobility, or sleep.</Text>
            </View>
          ) : (
            customReminders.map((rem) => (
              <Pressable
                key={rem.id}
                onPress={() => openEditorForReminder(rem)}
                style={[styles.remCard, rem.enabled && styles.remCardActive]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.remTitle} numberOfLines={1}>
                    {rem.title}
                  </Text>
                  <Text style={styles.remMeta}>
                    {rem.scheduleType === 'interval'
                      ? `${formatIntervalLabel(rem.intervalMinutes)} · ${formatClockTime(
                          rem.startHour,
                          rem.startMinute,
                        )}–${formatClockTime(rem.endHour, rem.endMinute)}`
                      : `${formatClockTime(rem.startHour, rem.startMinute)} · ${
                          rem.days.length === 7
                            ? 'Every day'
                            : rem.days.map((d) => DAY_SHORT_LABELS[d]).join(' ')
                        }`}
                  </Text>
                </View>
                <Switch
                  value={rem.enabled}
                  onValueChange={(next) => void handleToggle(rem, next)}
                  trackColor={{ false: palette.borderStrong, true: palette.accent }}
                  thumbColor={palette.inkPrimary}
                />
              </Pressable>
            ))
          )}

          {/* Quick-Add Templates */}
          <Text style={styles.subTag}>QUICK TEMPLATES</Text>
          <View style={styles.tplWrap}>
            {REMINDER_QUICK_TEMPLATES.map((tpl) => (
              <Pressable
                key={tpl.templateKey}
                onPress={() => {
                  void Haptics.selectionAsync();
                  openEditorForNew(tpl);
                }}
                style={styles.tplChip}
              >
                <Plus size={12} color={palette.accent} strokeWidth={2.7} />
                <Text style={styles.tplChipText}>{tpl.title}</Text>
              </Pressable>
            ))}
          </View>

          <Button3D
            label="Add Custom Reminder"
            onPress={() => openEditorForNew()}
            leftIcon={<Plus size={17} color={palette.accentInk} strokeWidth={2.8} />}
          />
        </View>
        )}

        {/* Section: Health Connect */}
        {section === 'health_connect' && (
          <View style={styles.sectionBlock}>
            <Animated.View entering={FadeInDown.duration(220)} style={styles.card}>
              <View style={styles.waterHead}>
                <View style={styles.waterIconWrap}>
                  <HealthConnectIcon size={23} color={palette.accent} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.cardTitle}>Health Connect</Text>
                  <Text style={styles.cardMeta}>
                    {hcState.connected
                      ? formatLastSync(hcState.lastSyncUtc)
                      : hcAvail === 'provider_missing'
                        ? 'Install Health Connect from Google Play'
                        : 'On-device · No login required'}
                  </Text>
                </View>
              </View>

              <View style={styles.hcNoticeBox}>
                <Text style={styles.hcStepsTitle}>HOW IT WORKS</Text>
                <Text style={styles.hcNoticeText}>
                  1. Grant read access for Steps, Heart Rate, Weight &amp; Body Fat.{'\n'}
                  2. Ensure your fitness app or watch writes data into Health Connect.{'\n'}
                  3. gritlog syncs locally each time you open the app — no account needed.
                </Text>
              </View>

              {hcState.connected ? (
                <View style={styles.waterActionsRow}>
                  <Pressable
                    onPress={() => void handleHcSyncNow()}
                    disabled={hcBusy}
                    style={[
                      styles.outlineBtn,
                      { backgroundColor: palette.accent, borderColor: palette.accent },
                      hcBusy && { opacity: 0.6 },
                    ]}
                  >
                    <RefreshCw size={14} color={palette.accentInk} strokeWidth={2.4} />
                    <Text style={[styles.outlineBtnText, { color: palette.accentInk }]}>
                      {hcBusy ? 'Syncing…' : 'Sync Now'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleHcDisconnect}
                    disabled={hcBusy}
                    style={styles.outlineBtn}
                  >
                    <Text style={styles.outlineBtnText}>Disconnect</Text>
                  </Pressable>
                </View>
              ) : (
                <Button3D
                  label={hcBusy ? 'Connecting…' : 'Connect'}
                  loading={hcBusy}
                  onPress={() => void handleHcConnect()}
                />
              )}

              {hcAvail === 'available' && (
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    void openHealthConnectAppSettings().then((ok) => {
                      if (!ok) {
                        gritAlert(
                          'Unavailable',
                          'Could not open Health Connect settings on this device.',
                        );
                      }
                    });
                  }}
                  style={styles.hcSettingsLink}
                >
                  <ExternalLink size={14} color={palette.inkSecondary} strokeWidth={2.2} />
                  <Text style={styles.hcSettingsLinkText}>Open Health Connect Settings</Text>
                </Pressable>
              )}
            </Animated.View>

            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTag}>LATEST SNAPSHOT</Text>
              {(() => {
                const sn = hcState.snapshot;
                const cells: { label: string; value: string }[] = [];
                if (sn.sleepMinutes !== null) {
                  const hrs = Math.floor(sn.sleepMinutes / 60);
                  const mins = sn.sleepMinutes % 60;
                  cells.push({ label: 'SLEEP', value: `${hrs}h ${mins}m` });
                }
                if (sn.activeKcal !== null) cells.push({ label: 'ACTIVE BURN', value: `${sn.activeKcal} kcal` });
                if (sn.totalKcal !== null) cells.push({ label: 'TOTAL BURN', value: `${sn.totalKcal} kcal` });
                if (sn.distanceMeters !== null) {
                  const val =
                    profile.unitSystem === 'imperial'
                      ? `${((sn.distanceMeters / 1000) * 0.621371).toFixed(2)} mi`
                      : `${(sn.distanceMeters / 1000).toFixed(2)} km`;
                  cells.push({ label: 'DISTANCE', value: val });
                }
                if (sn.floors !== null) cells.push({ label: 'FLOORS', value: `${sn.floors}` });
                if (sn.hrvMs !== null) cells.push({ label: 'HRV', value: `${sn.hrvMs} ms` });
                if (sn.spo2Pct !== null) cells.push({ label: 'SpO2', value: `${sn.spo2Pct}%` });
                if (sn.respiratoryRate !== null) cells.push({ label: 'RESP RATE', value: `${sn.respiratoryRate}/m` });
                if (sn.vo2Max !== null) cells.push({ label: 'VO2 MAX', value: `${sn.vo2Max}` });

                if (cells.length === 0) {
                  return (
                    <View style={styles.hcNoticeBox}>
                      <Text style={styles.hcNoticeText}>
                        Connect and sync to view Sleep, Active Burn, Distance, HRV, SpO2, Respiratory Rate, VO2 Max, and Floors.
                      </Text>
                    </View>
                  );
                }

                return (
                  <View style={styles.hcSnapGrid}>
                    {cells.map((c) => (
                      <View key={c.label} style={styles.hcSnapCell}>
                        <Text style={styles.hcSnapLbl}>{c.label}</Text>
                        <Text style={styles.hcSnapVal}>{c.value}</Text>
                      </View>
                    ))}
                  </View>
                );
              })()}
            </View>

            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTag}>SYNCED DATA</Text>

              <View style={styles.remCard}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.remTitle}>Activity</Text>
                  <Text style={styles.remMeta}>Steps, distance, floors &amp; calories burned</Text>
                </View>
                <Switch
                  value={hcState.syncSteps}
                  onValueChange={(v) => void handleHcTogglePref('syncSteps', v)}
                  trackColor={{ false: palette.borderStrong, true: palette.accent }}
                  thumbColor={palette.inkPrimary}
                />
              </View>

              <View style={styles.remCard}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.remTitle}>Heart &amp; Vitals</Text>
                  <Text style={styles.remMeta}>Heart rate &amp; resting heart rate</Text>
                </View>
                <Switch
                  value={hcState.syncHeartRate}
                  onValueChange={(v) => void handleHcTogglePref('syncHeartRate', v)}
                  trackColor={{ false: palette.borderStrong, true: palette.accent }}
                  thumbColor={palette.inkPrimary}
                />
              </View>

              <View style={styles.remCard}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.remTitle}>Body Composition</Text>
                  <Text style={styles.remMeta}>Weight, body fat, height, bone &amp; water mass</Text>
                </View>
                <Switch
                  value={hcState.syncBodyMetrics}
                  onValueChange={(v) => void handleHcTogglePref('syncBodyMetrics', v)}
                  trackColor={{ false: palette.borderStrong, true: palette.accent }}
                  thumbColor={palette.inkPrimary}
                />
              </View>

              <View style={styles.remCard}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.remTitle}>Nutrition</Text>
                  <Text style={styles.remMeta}>Synced meals, calories &amp; macros (24h)</Text>
                </View>
                <Switch
                  value={hcState.syncNutrition}
                  onValueChange={(v) => void handleHcTogglePref('syncNutrition', v)}
                  trackColor={{ false: palette.borderStrong, true: palette.accent }}
                  thumbColor={palette.inkPrimary}
                />
              </View>

              <View style={styles.remCard}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.remTitle}>Sleep &amp; Recovery</Text>
                  <Text style={styles.remMeta}>Sleep, HRV, SpO2, respiratory rate &amp; VO2 max</Text>
                </View>
                <Switch
                  value={hcState.syncRecovery}
                  onValueChange={(v) => void handleHcTogglePref('syncRecovery', v)}
                  trackColor={{ false: palette.borderStrong, true: palette.accent }}
                  thumbColor={palette.inkPrimary}
                />
              </View>
            </View>
          </View>
        )}
      </ScrollView>
      )}

      {/* Reminder Schedule & Content Editor Modal */}
      <Modal
        visible={editorOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setEditorOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>
                {editingReminder ? 'Edit Reminder' : 'New Reminder'}
              </Text>
              <Pressable onPress={() => setEditorOpen(false)} style={styles.closeBtn}>
                <X size={18} color={palette.inkSecondary} strokeWidth={2.5} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.sheetScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.fieldWrap}>
                <Text style={styles.fieldLabel}>TITLE</Text>
                <TextInput
                  value={draftTitle}
                  onChangeText={setDraftTitle}
                  placeholder="e.g. Take Creatine"
                  placeholderTextColor={palette.inkMuted}
                  style={styles.input}
                  maxLength={40}
                />
              </View>

              <View style={styles.fieldWrap}>
                <Text style={styles.fieldLabel}>NOTIFICATION MESSAGE</Text>
                <TextInput
                  value={draftBody}
                  onChangeText={setDraftBody}
                  placeholder="Short message shown on your phone"
                  placeholderTextColor={palette.inkMuted}
                  style={styles.input}
                  maxLength={120}
                />
              </View>

              {/* Schedule Type */}
              <View style={styles.segRow}>
                {(['interval', 'daily_time'] as ReminderScheduleType[]).map((st) => {
                  const active = draftScheduleType === st;
                  return (
                    <Pressable
                      key={st}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setDraftScheduleType(st);
                      }}
                      style={[styles.segBtn, active && styles.segBtnActive]}
                    >
                      <Text style={[styles.segText, active && styles.segTextActive]}>
                        {st === 'interval' ? 'Repeat Interval' : 'Daily Time'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {draftScheduleType === 'interval' ? (
                <>
                  <Text style={styles.fieldLabel}>INTERVAL</Text>
                  <View style={styles.chipWrap}>
                    {REMINDER_INTERVAL_PRESETS.map((m) => {
                      const active = draftIntervalMin === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setDraftIntervalMin(m);
                          }}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {formatIntervalLabel(m).replace('Every ', '')}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={styles.row2}>
                    <TimePickerButton
                      label="START TIME"
                      hour={draftStartHour}
                      minute={draftStartMin}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setTimePickerTarget('start');
                      }}
                    />
                    <TimePickerButton
                      label="END TIME"
                      hour={draftEndHour}
                      minute={draftEndMin}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setTimePickerTarget('end');
                      }}
                    />
                  </View>
                  <Text style={styles.previewNote}>
                    {
                      computeIntervalSlots(
                        draftStartHour,
                        draftStartMin,
                        draftEndHour,
                        draftEndMin,
                        draftIntervalMin,
                      ).length
                    }{' '}
                    notifications per day
                  </Text>
                </>
              ) : (
                <>
                  <TimePickerButton
                    label="REMINDER TIME"
                    hour={draftStartHour}
                    minute={draftStartMin}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setTimePickerTarget('start');
                    }}
                  />

                  <Text style={styles.fieldLabel}>REPEAT DAYS</Text>
                  <View style={styles.daysRow}>
                    {DAY_SHORT_LABELS.map((lbl, idx) => {
                      const active = draftDays.includes(idx);
                      return (
                        <Pressable
                          key={`${lbl}-${idx}`}
                          onPress={() => toggleDraftDay(idx)}
                          style={[styles.dayCircle, active && styles.dayCircleActive]}
                        >
                          <Text style={[styles.dayText, active && styles.dayTextActive]}>
                            {lbl}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}
              <GritDateTimePickerModal
                visible={timePickerTarget !== null}
                mode="time"
                title={timePickerTarget === 'end' ? 'End Time' : 'Start Time'}
                value={
                  timePickerTarget === 'end'
                    ? timeDateFromHM(draftEndHour, draftEndMin)
                    : timeDateFromHM(draftStartHour, draftStartMin)
                }
                onConfirm={handleReminderTimeConfirm}
                onCancel={() => setTimePickerTarget(null)}
              />
            </ScrollView>

            <View style={styles.sheetFooter}>
              {editingReminder && editingReminder.templateKey !== 'water' && (
                <Pressable
                  onPress={() => {
                    setEditorOpen(false);
                    handleDeleteReminder(editingReminder);
                  }}
                  style={styles.delBtn}
                  accessibilityLabel="Delete reminder"
                >
                  <Trash2 size={18} color={palette.error} strokeWidth={2.3} />
                </Pressable>
              )}
              <View style={{ flex: 1 }}>
                <Button3D
                  label="Save Reminder"
                  loading={saving}
                  onPress={() => void handleSaveEditor()}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function TimePickerButton({
  label,
  hour,
  minute,
  onPress,
}: {
  label: string;
  hour: number;
  minute: number;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.stepperBox}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable onPress={onPress} style={styles.timePickerBtn} accessibilityRole="button">
        <Clock size={14} color={palette.accent} strokeWidth={2.2} />
        <Text style={styles.stepVal}>{formatClockTime(hour, minute)}</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.bgCanvas,
    },
    loaderWrap: {
      flex: 1,
      backgroundColor: colors.bgCanvas,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scroll: {
      padding: spacing.lg,
      paddingBottom: 60,
      gap: 18,
    },
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 16,
      gap: 14,
    },
    cardActiveWater: {
      borderColor: colors.borderStrong,
    },
    waterHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    waterIconWrap: {
      width: 42,
      height: 42,
      borderRadius: radius.md,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 19,
      letterSpacing: -0.4,
    },
    cardMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
    },
    hydrationBox: {
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 14,
      gap: 9,
    },
    hydTopRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
    },
    hydValue: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 22,
      fontVariant: ['tabular-nums'],
    },
    hydGoal: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 13,
    },
    editGoalLink: {
      color: colors.accent,
      fontFamily: fonts.bodyBold,
      fontSize: 12.5,
    },
    progressTrack: {
      height: 9,
      borderRadius: 5,
      backgroundColor: colors.bgSurface,
      overflow: 'hidden',
    },
    progressFill: {
      height: 9,
      borderRadius: 5,
    },
    hydHint: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    goalEditRow: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
    },
    goalInput: {
      flex: 1,
      minHeight: 40,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.sm,
      paddingHorizontal: 10,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 14,
    },
    goalSaveBtn: {
      minHeight: 40,
      paddingHorizontal: 16,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    goalSaveText: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 13,
    },
    goalResetBtn: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickLogRow: {
      flexDirection: 'row',
      gap: 7,
      paddingTop: 2,
    },
    quickWaterBtn: {
      flex: 1,
      minHeight: 38,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickWaterText: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 11.5,
    },
    undoBtn: {
      width: 38,
      height: 38,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    waterActionsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    outlineBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      minHeight: 42,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    outlineBtnText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 12.5,
    },
    sectionBlock: {
      gap: 10,
    },
    sectionTag: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      letterSpacing: 1,
    },
    subTag: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.9,
      paddingTop: 4,
    },
    emptyCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 18,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    emptyText: {
      flex: 1,
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
      lineHeight: 18,
    },
    remCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 14,
    },
    remCardActive: {
      borderColor: colors.accent,
    },
    remTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 15,
    },
    remMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    tplWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
      paddingBottom: 4,
    },
    tplChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    tplChipText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 12,
    },
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.72)',
      justifyContent: 'flex-end',
    },
    sheet: {
      maxHeight: '88%',
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderWidth: 1.5,
      borderBottomWidth: 0,
      borderColor: colors.borderStrong,
    },
    sheetHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.lg,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    sheetTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 21,
      letterSpacing: -0.4,
    },
    closeBtn: {
      width: 36,
      height: 36,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetScroll: {
      padding: spacing.lg,
      gap: 13,
      paddingBottom: 24,
    },
    fieldWrap: {
      gap: 5,
    },
    fieldLabel: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.6,
    },
    input: {
      minHeight: 44,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 14,
    },
    segRow: {
      flexDirection: 'row',
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      padding: 3,
      gap: 3,
    },
    segBtn: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: 7,
      alignItems: 'center',
    },
    segBtnActive: {
      backgroundColor: colors.accent,
    },
    segText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 11.5,
    },
    segTextActive: {
      color: colors.accentInk,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    chipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    chipText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 12,
    },
    chipTextActive: {
      color: colors.accentInk,
    },
    row2: {
      flexDirection: 'row',
      gap: 10,
    },
    stepperBox: {
      flex: 1,
      gap: 5,
    },
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      padding: 5,
    },
    timePickerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 44,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
    },
    iosPickerWrap: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      overflow: 'hidden',
    },
    iosDoneBtn: {
      paddingVertical: 10,
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    iosDoneText: {
      color: colors.accent,
      fontFamily: fonts.displayBold,
      fontSize: 14,
    },
    stepBtn: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: colors.bgElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 15,
      fontVariant: ['tabular-nums'],
    },
    previewNote: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      textAlign: 'center',
    },
    daysRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 6,
    },
    dayCircle: {
      flex: 1,
      height: 38,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayCircleActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    dayText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 12,
    },
    dayTextActive: {
      color: colors.accentInk,
    },
    enabledRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    enabledLabel: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 14,
    },
    sheetFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: spacing.lg,
      paddingVertical: 14,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    subHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: spacing.lg,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    subHeaderTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 18,
      lineHeight: 24,
      includeFontPadding: false,
    },
    hubList: {
      gap: 10,
    },
    hubCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.4,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      paddingHorizontal: 14,
      paddingVertical: 14,
    },
    hubIcon: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      backgroundColor: withAlpha(colors.accent, 0.14),
      alignItems: 'center',
      justifyContent: 'center',
    },
    hubTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 15,
      lineHeight: 20,
      includeFontPadding: false,
    },
    hubSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
      lineHeight: 16,
      includeFontPadding: false,
    },
    permStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 13,
      paddingVertical: 11,
    },
    permTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
    },
    permSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11,
      lineHeight: 15,
    },
    permBtn: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.bgElevated,
    },
    permBtnText: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    delBtn: {
      width: 54,
      height: 54,
      borderRadius: radius.md,
      backgroundColor: colors.errorSoft,
      borderWidth: 1.5,
      borderColor: colors.error,
      alignItems: 'center',
      justifyContent: 'center',
    },
    hcDesc: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
      lineHeight: 19,
    },
    hcNoticeBox: {
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.md,
      paddingHorizontal: 13,
      paddingVertical: 11,
      gap: 5,
    },
    hcStepsTitle: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.9,
    },
    hcNoticeText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.2,
      lineHeight: 19,
    },
    hcSnapGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    hcSnapCell: {
      width: '31%',
      flexGrow: 1,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 10,
      paddingVertical: 10,
      gap: 2,
    },
    hcSnapLbl: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 8.5,
      letterSpacing: 0.5,
    },
    hcSnapVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 14,
      fontVariant: ['tabular-nums'],
    },
    hcSettingsLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingVertical: 6,
    },
    hcSettingsLinkText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 12.5,
    },
  });
