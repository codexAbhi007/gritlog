import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  ChevronRight,
  Droplets,
  Footprints,
  HeartPulse,
  Scale,
  Utensils,
  X,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Button3D } from '../../components/Button3D';
import { gritAlert } from '../../components/GritDialog';
import { getLocalDateString } from '../../domain/exercise';
import { kgToLb, lbToKg, type UserProfile } from '../../domain/profile';
import { addBodyMetricsLog } from '../../storage/analysisRepository';
import { saveProfile } from '../../storage/localProfileStore';
import { addHydrationLog } from '../../storage/reminderRepository';
import {
  addHeartRateLog,
  addStepLog,
  HR_CONTEXT_LABELS,
  type HeartRateContext,
} from '../../storage/vitalsRepository';
import {
  DEFAULT_TRACKING_SETTINGS,
  getWaterPresets,
  loadTrackingSettings,
  ozToMl,
  type TrackingSettings,
} from '../../storage/vitalsStore';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

type QuickLogView = 'menu' | 'water' | 'body' | 'steps' | 'hr';

interface QuickLogSheetProps {
  visible: boolean;
  profile: UserProfile;
  onClose: () => void;
  onOpenFuel: () => void;
  onProfileUpdated: (next: UserProfile) => void;
  onDataChanged: () => void;
}

export function QuickLogSheet({
  visible,
  profile,
  onClose,
  onOpenFuel,
  onProfileUpdated,
  onDataChanged,
}: QuickLogSheetProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [view, setView] = useState<QuickLogView>('menu');
  const [tracking, setTracking] = useState<TrackingSettings>(DEFAULT_TRACKING_SETTINGS);
  const [saving, setSaving] = useState(false);

  // Water
  const [waterCustom, setWaterCustom] = useState('');

  // Body metrics (synced with Analysis tab)
  const isImp = profile.unitSystem === 'imperial';
  const [weightStr, setWeightStr] = useState('');
  const [bodyFatMode, setBodyFatMode] = useState<'average' | 'split'>('average');
  const [bodyFatStr, setBodyFatStr] = useState('');
  const [visceralStr, setVisceralStr] = useState('');
  const [waistStr, setWaistStr] = useState('');

  // Steps
  const [stepsCustom, setStepsCustom] = useState('');

  // Heart rate
  const [bpmStr, setBpmStr] = useState('');
  const [hrContext, setHrContext] = useState<HeartRateContext>('resting');

  const sheetY = useSharedValue(480);
  const backdropOpacity = useSharedValue(0);
  const isClosingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      isClosingRef.current = false;
      sheetY.value = 480;
      backdropOpacity.value = 0;
      backdropOpacity.value = withTiming(1, { duration: 190 });
      sheetY.value = withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) });
    }
  }, [visible, sheetY, backdropOpacity]);

  const handleSmoothClose = () => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    Keyboard.dismiss();
    backdropOpacity.value = withTiming(0, { duration: 160 });
    sheetY.value = withTiming(
      480,
      { duration: 190, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) {
          scheduleOnRN(onClose);
        }
      },
    );
  };

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetSlideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetY.value }],
  }));

  useEffect(() => {
    if (!visible) return;
    setView('menu');
    setWaterCustom('');
    setStepsCustom('');
    setBpmStr('');
    setHrContext('resting');
    setWeightStr(
      String(isImp ? Number(kgToLb(profile.weightKg).toFixed(1)) : Number(profile.weightKg.toFixed(1))),
    );
    setBodyFatStr('');
    setWaistStr('');
    void loadTrackingSettings().then(setTracking);
  }, [visible, profile.weightKg, isImp]);

  const finishSuccess = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onDataChanged();
    onClose();
  };

  const handleQuickWater = async (ml: number) => {
    if (ml < 10) return;
    setSaving(true);
    try {
      await addHydrationLog(ml);
      finishSuccess();
    } finally {
      setSaving(false);
    }
  };

  const handleQuickSteps = async (steps: number) => {
    if (steps < 1) return;
    setSaving(true);
    try {
      await addStepLog(steps);
      finishSuccess();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHeartRate = async () => {
    const bpm = parseInt(bpmStr, 10);
    if (!Number.isFinite(bpm) || bpm < 30 || bpm > 250) {
      gritAlert('Invalid Heart Rate', 'Enter a value between 30 and 250 bpm.');
      return;
    }
    setSaving(true);
    try {
      await addHeartRateLog({ bpm, context: hrContext });
      finishSuccess();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBodyMetrics = async () => {
    const wNum = parseFloat(weightStr);
    if (!Number.isFinite(wNum) || wNum <= 0) {
      gritAlert('Invalid Weight', 'Enter a valid body weight.');
      return;
    }
    const weightKg = isImp ? lbToKg(wNum) : wNum;
    const bf = bodyFatStr.trim() ? parseFloat(bodyFatStr) : null;
    const waistRaw = waistStr.trim() ? parseFloat(waistStr) : null;
    const waistCm =
      waistRaw !== null && Number.isFinite(waistRaw)
        ? isImp
          ? waistRaw * 2.54
          : waistRaw
        : null;

    setSaving(true);
    try {
      const bfVal = bodyFatStr.trim() ? parseFloat(bodyFatStr) : null;
      const cleanBf = bfVal !== null && Number.isFinite(bfVal) && bfVal > 0 ? bfVal : null;
      const viscVal = visceralStr.trim() ? parseFloat(visceralStr) : null;
      const cleanVisc = viscVal !== null && Number.isFinite(viscVal) && viscVal > 0 ? viscVal : null;
      const isSplit = bodyFatMode === 'split';
      await addBodyMetricsLog({
        localDate: getLocalDateString(),
        weightKg,
        heightCm: profile.heightCm,
        bodyFatPct: cleanBf,
        bodyFatType: isSplit
          ? cleanBf !== null
            ? 'subcutaneous'
            : cleanVisc !== null
              ? 'visceral'
              : 'subcutaneous'
          : 'average',
        visceralFat: isSplit ? cleanVisc : null,
        waistCm,
      });
      const updatedProfile: UserProfile = {
        ...profile,
        weightKg: Number(weightKg.toFixed(1)),
      };
      await saveProfile(updatedProfile);
      onProfileUpdated(updatedProfile);
      finishSuccess();
    } finally {
      setSaving(false);
    }
  };

  const titleMap: Record<QuickLogView, string> = {
    menu: 'Quick Log',
    water: 'Log Water',
    body: 'Body Metrics',
    steps: 'Log Steps',
    hr: 'Log Heart Rate',
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={handleSmoothClose}
    >
      <KeyboardAvoidingView
        style={styles.host}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Animated.View style={[styles.backdropFill, backdropStyle]} />
        <Pressable style={{ flex: 1 }} onPress={handleSmoothClose} />
        <Animated.View style={[styles.sheet, sheetSlideStyle]}>
          <View style={styles.head}>
            {view !== 'menu' && (
              <Pressable onPress={() => setView('menu')} style={styles.iconBtn}>
                <ArrowLeft size={17} color={palette.inkPrimary} strokeWidth={2.3} />
              </Pressable>
            )}
            <Text style={styles.title}>{titleMap[view]}</Text>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                handleSmoothClose();
              }}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Close Quick Log"
            >
              <X size={17} color={palette.inkSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {view === 'menu' && (
              <View style={styles.menuList}>
                <QuickRow
                  icon={Droplets}
                  title="Water"
                  subtitle="Quick-add hydration"
                  onPress={() => setView('water')}
                />
                <QuickRow
                  icon={Utensils}
                  title="Meal"
                  subtitle="Open Fuel & Macros"
                  onPress={() => {
                    onClose();
                    onOpenFuel();
                  }}
                />
                <QuickRow
                  icon={Scale}
                  title="Body Metrics"
                  subtitle="Weight, body fat & waist (synced to Analysis)"
                  onPress={() => setView('body')}
                />
                {tracking.stepsEnabled && (
                  <QuickRow
                    icon={Footprints}
                    title="Step Count"
                    subtitle={`Daily goal ${tracking.dailyStepGoal.toLocaleString()} steps`}
                    onPress={() => setView('steps')}
                  />
                )}
                {tracking.heartRateEnabled && (
                  <QuickRow
                    icon={HeartPulse}
                    title="Heart Rate"
                    subtitle="Resting, general or post-workout BPM"
                    onPress={() => setView('hr')}
                  />
                )}
              </View>
            )}

            {view === 'water' && (
              <View style={styles.form}>
                <View style={styles.presetRow}>
                  {getWaterPresets(tracking.waterUnit).map((amt) => (
                    <Pressable
                      key={amt}
                      disabled={saving}
                      onPress={() =>
                        void handleQuickWater(tracking.waterUnit === 'oz' ? ozToMl(amt) : amt)
                      }
                      style={styles.presetBtn}
                    >
                      <Text style={styles.presetText}>
                        +{amt} {tracking.waterUnit}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.label}>
                  CUSTOM AMOUNT ({tracking.waterUnit.toUpperCase()})
                </Text>
                <TextInput
                  value={waterCustom}
                  onChangeText={(v) => setWaterCustom(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  placeholder={tracking.waterUnit === 'oz' ? 'e.g. 12' : 'e.g. 350'}
                  placeholderTextColor={palette.inkMuted}
                  style={styles.input}
                />
                <Button3D
                  label="Add Water"
                  loading={saving}
                  onPress={() => {
                    const raw = parseInt(waterCustom, 10);
                    const fallbackMl = 250;
                    const ml =
                      Number.isFinite(raw) && raw > 0
                        ? tracking.waterUnit === 'oz'
                          ? ozToMl(raw)
                          : raw
                        : fallbackMl;
                    void handleQuickWater(ml);
                  }}
                />
              </View>
            )}

            {view === 'body' && (
              <View style={styles.form}>
                <Text style={styles.label}>WEIGHT ({isImp ? 'LB' : 'KG'})</Text>
                <TextInput
                  value={weightStr}
                  onChangeText={(v) => setWeightStr(v.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
                <Text style={styles.label}>BODY FAT MODE</Text>
                <View style={styles.presetRow}>
                  {(
                    [
                      { key: 'average', label: 'Average' },
                      { key: 'split', label: 'Sub + Visc' },
                    ] as const
                  ).map((opt) => {
                    const active = bodyFatMode === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setBodyFatMode(opt.key);
                        }}
                        style={[
                          styles.presetBtn,
                          active && { backgroundColor: palette.accent, borderColor: palette.accent },
                        ]}
                      >
                        <Text
                          style={[
                            styles.presetText,
                            active && { color: palette.accentInk },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {bodyFatMode === 'average' ? (
                  <View style={styles.row2}>
                    <View style={{ flex: 1, gap: 6 }}>
                      <Text style={styles.label}>BODY FAT % (OPT)</Text>
                      <TextInput
                        value={bodyFatStr}
                        onChangeText={(v) => setBodyFatStr(v.replace(/[^0-9.]/g, ''))}
                        keyboardType="decimal-pad"
                        placeholder="e.g. 16.5"
                        placeholderTextColor={palette.inkMuted}
                        style={styles.input}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 6 }}>
                      <Text style={styles.label}>WAIST ({isImp ? 'IN' : 'CM'}) (OPT)</Text>
                      <TextInput
                        value={waistStr}
                        onChangeText={(v) => setWaistStr(v.replace(/[^0-9.]/g, ''))}
                        keyboardType="decimal-pad"
                        placeholder={isImp ? '32' : '81'}
                        placeholderTextColor={palette.inkMuted}
                        style={styles.input}
                      />
                    </View>
                  </View>
                ) : (
                  <>
                    <View style={styles.row2}>
                      <View style={{ flex: 1, gap: 6 }}>
                        <Text style={styles.label}>SUBCUT. % (OPT)</Text>
                        <TextInput
                          value={bodyFatStr}
                          onChangeText={(v) => setBodyFatStr(v.replace(/[^0-9.]/g, ''))}
                          keyboardType="decimal-pad"
                          placeholder="e.g. 14.5"
                          placeholderTextColor={palette.inkMuted}
                          style={styles.input}
                        />
                      </View>
                      <View style={{ flex: 1, gap: 6 }}>
                        <Text style={styles.label}>VISCERAL LVL (OPT)</Text>
                        <TextInput
                          value={visceralStr}
                          onChangeText={(v) => setVisceralStr(v.replace(/[^0-9.]/g, ''))}
                          keyboardType="decimal-pad"
                          placeholder="e.g. 6"
                          placeholderTextColor={palette.inkMuted}
                          style={styles.input}
                        />
                      </View>
                    </View>
                    <Text style={styles.label}>WAIST ({isImp ? 'IN' : 'CM'}) (OPT)</Text>
                    <TextInput
                      value={waistStr}
                      onChangeText={(v) => setWaistStr(v.replace(/[^0-9.]/g, ''))}
                      keyboardType="decimal-pad"
                      placeholder={isImp ? '32' : '81'}
                      placeholderTextColor={palette.inkMuted}
                      style={styles.input}
                    />
                  </>
                )}
                <Button3D
                  label="Save Metrics"
                  loading={saving}
                  onPress={() => void handleSaveBodyMetrics()}
                />
              </View>
            )}

            {view === 'steps' && (
              <View style={styles.form}>
                <View style={styles.presetRow}>
                  {[1000, 2500, 5000].map((n) => (
                    <Pressable
                      key={n}
                      disabled={saving}
                      onPress={() => void handleQuickSteps(n)}
                      style={styles.presetBtn}
                    >
                      <Text style={styles.presetText}>+{n.toLocaleString()}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.label}>CUSTOM STEPS</Text>
                <TextInput
                  value={stepsCustom}
                  onChangeText={(v) => setStepsCustom(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  placeholder="e.g. 4200"
                  placeholderTextColor={palette.inkMuted}
                  style={styles.input}
                />
                <Button3D
                  label="Log Steps"
                  loading={saving}
                  onPress={() => void handleQuickSteps(parseInt(stepsCustom, 10) || 1000)}
                />
              </View>
            )}

            {view === 'hr' && (
              <View style={styles.form}>
                <Text style={styles.label}>HEART RATE (BPM)</Text>
                <TextInput
                  value={bpmStr}
                  onChangeText={(v) => setBpmStr(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  placeholder="e.g. 64"
                  placeholderTextColor={palette.inkMuted}
                  style={styles.input}
                />
                <Text style={styles.label}>CONTEXT</Text>
                <View style={styles.presetRow}>
                  {(['resting', 'general', 'post_workout'] as const).map((ctx) => {
                    const active = hrContext === ctx;
                    return (
                      <Pressable
                        key={ctx}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setHrContext(ctx);
                        }}
                        style={[styles.presetBtn, active && styles.presetBtnActive]}
                      >
                        <Text style={[styles.presetText, active && styles.presetTextActive]}>
                          {HR_CONTEXT_LABELS[ctx]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Button3D
                  label="Save Heart Rate"
                  loading={saving}
                  onPress={() => void handleSaveHeartRate()}
                />
              </View>
            )}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function QuickRow({
  icon: Icon,
  title,
  subtitle,
  onPress,
}: {
  icon: typeof Droplets;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={styles.row}
    >
      <View style={styles.rowIcon}>
        <Icon size={18} color={palette.accent} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub}>{subtitle}</Text>
      </View>
      <ChevronRight size={16} color={palette.inkMuted} strokeWidth={2.2} />
    </Pressable>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    host: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    backdropFill: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.6)',
    },
    sheet: {
      maxHeight: '82%',
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderWidth: 1.5,
      borderBottomWidth: 0,
      borderColor: colors.borderStrong,
      overflow: 'hidden',
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: spacing.lg,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    title: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 20,
      lineHeight: 26,
      includeFontPadding: false,
    },
    iconBtn: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      padding: spacing.lg,
      paddingBottom: 28,
    },
    menuList: {
      gap: 9,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    rowIcon: {
      width: 38,
      height: 38,
      borderRadius: radius.sm,
      backgroundColor: withAlpha(colors.accent, 0.14),
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 15,
      lineHeight: 19,
      includeFontPadding: false,
    },
    rowSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
      lineHeight: 16,
      includeFontPadding: false,
    },
    form: {
      gap: 12,
    },
    row2: {
      flexDirection: 'row',
      gap: 10,
    },
    label: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      lineHeight: 14,
      letterSpacing: 0.7,
      includeFontPadding: false,
    },
    input: {
      minHeight: 46,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 15,
      includeFontPadding: false,
    },
    presetRow: {
      flexDirection: 'row',
      gap: 8,
    },
    presetBtn: {
      flex: 1,
      minHeight: 42,
      paddingHorizontal: 8,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    presetBtnActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    presetText: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
      lineHeight: 16,
      includeFontPadding: false,
    },
    presetTextActive: {
      color: colors.accentInk,
    },
  });
