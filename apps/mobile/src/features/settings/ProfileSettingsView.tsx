import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Calculator,
  Camera,
  Check,
  ChevronRight,
  Cloud,
  Database,
  Download,
  Dumbbell,
  Flame,
  HelpCircle,
  Image as ImageIcon,
  Info,
  Layers,
  Mail,
  Moon,
  Ruler,
  Save,
  SlidersHorizontal,
  Trash2,
  Upload,
  User,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import {
  DEFAULT_TRACKING_SETTINGS,
  loadTrackingSettings,
  mlToOz,
  ozToMl,
  saveTrackingSettings,
  type TrackingSettings,
  type WaterUnit,
} from '../../storage/vitalsStore';
import { Button3D } from '../../components/Button3D';
import { gritAlert } from '../../components/GritDialog';
import {
  ACTIVITY_LABELS,
  cmToIn,
  computeTargets,
  EQUIPMENT_LABELS,
  EXPERIENCE_LABELS,
  GOAL_LABELS,
  inToCm,
  kgToLb,
  lbToKg,
  round1,
  type ActivityLevel,
  type EquipmentAccess,
  type ExperienceLevel,
  type FitnessGoal,
  type Gender,
  type UnitSystem,
  type UserProfile,
  type WeekStart,
} from '../../domain/profile';
import {
  exportFullBackup,
  getBackupSummaryCounts,
  persistAvatarFromUri,
  pickAndParseBackupFile,
  removeAvatarFile,
  resetAllUserData,
  restoreFullBackup,
  type BackupSummaryCounts,
} from '../../storage/backupService';
import { saveProfile } from '../../storage/localProfileStore';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { CloudSyncSection } from './CloudSyncSection';
import {
  FaqView,
  GettingStartedView,
  ProgramHelpView,
  RoutineHelpView,
  WorkoutSettingsView,
} from './HelpGuidesViews';
import { ThemePickerSection } from './ThemePickerSection';

type SettingsSection =
  | 'hub'
  | 'profile'
  | 'training'
  | 'workout_settings'
  | 'units'
  | 'theme'
  | 'cloud_sync'
  | 'data'
  | 'getting_started'
  | 'routine_help'
  | 'program_help'
  | 'faq'
  | 'about';

const SUPPORT_EMAIL = 'gritlog.org@gmail.com';

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'non_binary', label: 'Non-binary' },
  { value: 'prefer_not_to_say', label: 'Prefer not' },
];

const ACTIVITY_OPTIONS: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'very', 'athlete'];

const GOAL_OPTIONS: { value: FitnessGoal; desc: string }[] = [
  { value: 'build_muscle', desc: 'Increase muscle size and hypertrophy' },
  { value: 'get_stronger', desc: 'Get stronger on main lifts' },
  { value: 'lose_fat', desc: 'Reduce body fat while keeping muscle' },
  { value: 'recomp', desc: 'Build muscle and trim fat together' },
  { value: 'general', desc: 'Long-term fitness and consistency' },
];

interface ProfileSettingsViewProps {
  profile: UserProfile;
  onProfileUpdated: (next: UserProfile) => void;
  onDataRestored: (nextProfile: UserProfile | null) => void;
  onOpenNotifications?: () => void;
  onResetAllData: () => void;
}

export function ProfileSettingsView({
  profile,
  onProfileUpdated,
  onDataRestored,
  onOpenNotifications,
  onResetAllData,
}: ProfileSettingsViewProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [section, setSection] = useState<SettingsSection>('hub');

  // Personal info state
  const [avatarUri, setAvatarUri] = useState<string | null>(profile.avatarUri ?? null);
  const [firstName, setFirstName] = useState(profile.firstName);
  const [lastName, setLastName] = useState(profile.lastName);
  const [homeGym, setHomeGym] = useState(profile.homeGym ?? '');
  const [age, setAge] = useState(String(profile.age));
  const [gender, setGender] = useState<Gender>(profile.gender);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(profile.unitSystem);
  const [waterUnit, setWaterUnit] = useState<WaterUnit>('ml');
  const [trackingRef, setTrackingRef] = useState<TrackingSettings>(DEFAULT_TRACKING_SETTINGS);
  const [weekStartsOn, setWeekStartsOn] = useState<WeekStart>(profile.weekStartsOn);
  const [dailyStepsGoal, setDailyStepsGoal] = useState(String(profile.dailyStepsGoal ?? 10000));

  // Measurements in active unitSystem
  const [weight, setWeight] = useState(
    String(round1(profile.unitSystem === 'imperial' ? kgToLb(profile.weightKg) : profile.weightKg)),
  );
  const [targetWeight, setTargetWeight] = useState(
    String(
      round1(
        profile.unitSystem === 'imperial'
          ? kgToLb(profile.targetWeightKg)
          : profile.targetWeightKg,
      ),
    ),
  );
  const [height, setHeight] = useState(
    String(
      profile.unitSystem === 'imperial'
        ? round1(cmToIn(profile.heightCm))
        : Math.round(profile.heightCm),
    ),
  );
  const [waist, setWaist] = useState(
    profile.waistCm !== null
      ? String(
          round1(profile.unitSystem === 'imperial' ? cmToIn(profile.waistCm) : profile.waistCm),
        )
      : '',
  );

  // Nutrition & macro targets
  const [calories, setCalories] = useState(String(profile.targets.dailyCalories));
  const [protein, setProtein] = useState(String(profile.targets.proteinGrams));
  const [carbs, setCarbs] = useState(String(profile.targets.carbsGrams));
  const [fat, setFat] = useState(String(profile.targets.fatGrams));
  const [hydration, setHydration] = useState(String(profile.targets.hydrationMl));

  // Goals & training
  const [selectedGoals, setSelectedGoals] = useState<FitnessGoal[]>(
    profile.secondaryGoals && profile.secondaryGoals.length > 0
      ? profile.secondaryGoals
      : [profile.goal],
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel);
  const [trainingDays, setTrainingDays] = useState<number>(profile.trainingDaysPerWeek);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile.experienceLevel ?? 'beginner',
  );
  const [equipmentAccess, setEquipmentAccess] = useState<EquipmentAccess>(
    profile.equipmentAccess ?? 'full_gym',
  );

  // UI & status state
  const [avatarSheetOpen, setAvatarSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [counts, setCounts] = useState<BackupSummaryCounts>({
    totalExercises: 897,
    customExercises: 0,
    routines: 0,
    workouts: 0,
  });

  const refreshCounts = useCallback(async () => {
    try {
      const c = await getBackupSummaryCounts();
      setCounts(c);
    } catch {
      // Keep default counts
    }
  }, []);

  useEffect(() => {
    void refreshCounts();
  }, [refreshCounts]);

  useEffect(() => {
    const imp = profile.unitSystem === 'imperial';
    setAvatarUri(profile.avatarUri ?? null);
    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setHomeGym(profile.homeGym ?? '');
    setAge(String(profile.age));
    setGender(profile.gender);
    setUnitSystem(profile.unitSystem);
    setWeekStartsOn(profile.weekStartsOn);
    setDailyStepsGoal(String(profile.dailyStepsGoal ?? 10000));
    setWeight(String(round1(imp ? kgToLb(profile.weightKg) : profile.weightKg)));
    setTargetWeight(String(round1(imp ? kgToLb(profile.targetWeightKg) : profile.targetWeightKg)));
    setHeight(String(imp ? round1(cmToIn(profile.heightCm)) : Math.round(profile.heightCm)));
    setWaist(
      profile.waistCm !== null
        ? String(round1(imp ? cmToIn(profile.waistCm) : profile.waistCm))
        : '',
    );
    setCalories(String(profile.targets.dailyCalories));
    setProtein(String(profile.targets.proteinGrams));
    setCarbs(String(profile.targets.carbsGrams));
    setFat(String(profile.targets.fatGrams));
    setHydration(String(profile.targets.hydrationMl));
    setSelectedGoals(
      profile.secondaryGoals && profile.secondaryGoals.length > 0
        ? profile.secondaryGoals
        : [profile.goal],
    );
    setActivityLevel(profile.activityLevel);
    setTrainingDays(profile.trainingDaysPerWeek);
    setExperienceLevel(profile.experienceLevel ?? 'beginner');
    setEquipmentAccess(profile.equipmentAccess ?? 'full_gym');
  }, [
    profile.firstName,
    profile.lastName,
    profile.homeGym,
    profile.age,
    profile.gender,
    profile.unitSystem,
    profile.weekStartsOn,
    profile.dailyStepsGoal,
    profile.weightKg,
    profile.targetWeightKg,
    profile.heightCm,
    profile.waistCm,
    profile.activityLevel,
    profile.goal,
    profile.trainingDaysPerWeek,
    profile.experienceLevel,
    profile.equipmentAccess,
    profile.targets.dailyCalories,
    profile.targets.proteinGrams,
    profile.targets.carbsGrams,
    profile.targets.fatGrams,
    profile.targets.hydrationMl,
  ]);

  const weightLabel = unitSystem === 'imperial' ? 'lb' : 'kg';
  const lengthLabel = unitSystem === 'imperial' ? 'in' : 'cm';

  const handleInstantUnits = async (next: UnitSystem) => {
    if (next === unitSystem) return;
    void Haptics.selectionAsync();
    const toMetric = next === 'metric';
    const wNum = parseFloat(weight);
    if (!Number.isNaN(wNum)) setWeight(String(round1(toMetric ? lbToKg(wNum) : kgToLb(wNum))));
    const twNum = parseFloat(targetWeight);
    if (!Number.isNaN(twNum))
      setTargetWeight(String(round1(toMetric ? lbToKg(twNum) : kgToLb(twNum))));
    const hNum = parseFloat(height);
    if (!Number.isNaN(hNum))
      setHeight(String(toMetric ? Math.round(inToCm(hNum)) : round1(cmToIn(hNum))));
    const wstNum = parseFloat(waist);
    if (waist.trim() && !Number.isNaN(wstNum)) {
      setWaist(String(round1(toMetric ? inToCm(wstNum) : cmToIn(wstNum))));
    }
    setUnitSystem(next);
    const updated: UserProfile = { ...profile, unitSystem: next };
    await saveProfile(updated);
    onProfileUpdated(updated);
  };

  useEffect(() => {
    let active = true;
    void loadTrackingSettings().then((tr) => {
      if (!active) return;
      setTrackingRef(tr);
      setWaterUnit(tr.waterUnit);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleInstantWaterUnit = async (next: WaterUnit) => {
    if (next === waterUnit) return;
    void Haptics.selectionAsync();
    const updatedTr: TrackingSettings = { ...trackingRef, waterUnit: next };
    setTrackingRef(updatedTr);
    setWaterUnit(next);
    await saveTrackingSettings(updatedTr);
    onProfileUpdated({ ...profile });
  };

  const handleInstantWeekStart = async (next: WeekStart) => {
    if (next === weekStartsOn) return;
    void Haptics.selectionAsync();
    setWeekStartsOn(next);
    const updated: UserProfile = { ...profile, weekStartsOn: next };
    await saveProfile(updated);
    onProfileUpdated(updated);
  };

  const handleTakeAvatarPhoto = async () => {
    setAvatarSheetOpen(false);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        gritAlert(
          'Camera Permission Needed',
          'Allow camera access in Settings to take a profile picture.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => void Linking.openSettings() },
          ],
        );
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const persistedUri = persistAvatarFromUri(res.assets[0].uri, avatarUri);
      setAvatarUri(persistedUri);
      const updated: UserProfile = { ...profile, avatarUri: persistedUri };
      await saveProfile(updated);
      onProfileUpdated(updated);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      gritAlert('Camera Failed', err instanceof Error ? err.message : 'Could not take photo.');
    }
  };

  const handlePickAvatar = async () => {
    setAvatarSheetOpen(false);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        gritAlert(
          'Photo Library Permission Needed',
          'Allow photo library access in Settings so you can upload a profile picture from your device.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => void Linking.openSettings() },
          ],
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;

      const persistedUri = persistAvatarFromUri(res.assets[0].uri, avatarUri);
      setAvatarUri(persistedUri);
      const updated: UserProfile = { ...profile, avatarUri: persistedUri };
      await saveProfile(updated);
      onProfileUpdated(updated);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      gritAlert('Upload Failed', err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarSheetOpen(false);
    void Haptics.selectionAsync();
    removeAvatarFile(avatarUri);
    setAvatarUri(null);
    const updated: UserProfile = { ...profile, avatarUri: null };
    await saveProfile(updated);
    onProfileUpdated(updated);
  };

  const toggleGoal = (goalValue: FitnessGoal) => {
    void Haptics.selectionAsync();
    setSelectedGoals((prev) => {
      if (prev.includes(goalValue)) {
        return prev.length > 1 ? prev.filter((g) => g !== goalValue) : prev;
      }
      return [...prev, goalValue];
    });
  };

  const handleRecalculateTargets = () => {
    const parsedAge = parseInt(age, 10) || profile.age;
    const rawW = parseFloat(weight);
    const rawTW = parseFloat(targetWeight);
    const rawH = parseFloat(height);
    const wKg = Number.isNaN(rawW)
      ? profile.weightKg
      : unitSystem === 'imperial'
        ? lbToKg(rawW)
        : rawW;
    const twKg = Number.isNaN(rawTW)
      ? profile.targetWeightKg
      : unitSystem === 'imperial'
        ? lbToKg(rawTW)
        : rawTW;
    const hCm = Number.isNaN(rawH)
      ? profile.heightCm
      : unitSystem === 'imperial'
        ? inToCm(rawH)
        : rawH;

    const computed = computeTargets({
      age: parsedAge,
      gender,
      weightKg: wKg,
      heightCm: hCm,
      activityLevel,
      goal: selectedGoals[0] ?? profile.goal,
      targetWeightKg: twKg,
      pace: profile.pace,
    });
    setCalories(String(computed.dailyCalories));
    setProtein(String(computed.proteinGrams));
    setCarbs(String(computed.carbsGrams));
    setFat(String(computed.fatGrams));
    setHydration(String(computed.hydrationMl));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleSaveProfile = async () => {
    if (!firstName.trim()) {
      gritAlert('First Name Required', 'Enter your first name before saving.');
      return;
    }
    const parsedAge = parseInt(age, 10);
    if (Number.isNaN(parsedAge) || parsedAge < 12 || parsedAge > 110) {
      gritAlert('Invalid Age', 'Enter an age between 12 and 110.');
      return;
    }
    const rawW = parseFloat(weight);
    const rawTW = parseFloat(targetWeight);
    const rawH = parseFloat(height);
    if (Number.isNaN(rawW) || rawW <= 0 || Number.isNaN(rawH) || rawH <= 0) {
      gritAlert('Invalid Measurements', 'Enter valid numbers for body weight and height.');
      return;
    }

    const weightKg = round1(unitSystem === 'imperial' ? lbToKg(rawW) : rawW);
    const targetWeightKg = round1(
      Number.isNaN(rawTW) || rawTW <= 0
        ? weightKg
        : unitSystem === 'imperial'
          ? lbToKg(rawTW)
          : rawTW,
    );
    const heightCm = Math.round(unitSystem === 'imperial' ? inToCm(rawH) : rawH);
    const rawWaist = parseFloat(waist);
    const waistCm =
      waist.trim() && !Number.isNaN(rawWaist) && rawWaist > 0
        ? round1(unitSystem === 'imperial' ? inToCm(rawWaist) : rawWaist)
        : null;

    const updated: UserProfile = {
      ...profile,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      homeGym: homeGym.trim(),
      avatarUri,
      age: parsedAge,
      gender,
      unitSystem,
      weekStartsOn,
      dailyStepsGoal: Math.max(1000, parseInt(dailyStepsGoal, 10) || 10000),
      weightKg,
      targetWeightKg,
      heightCm,
      waistCm,
      activityLevel,
      goal: selectedGoals[0] ?? profile.goal,
      secondaryGoals: selectedGoals,
      trainingDaysPerWeek: trainingDays,
      experienceLevel,
      equipmentAccess,
      targets: {
        ...profile.targets,
        dailyCalories: Math.max(1000, parseInt(calories, 10) || profile.targets.dailyCalories),
        proteinGrams: Math.max(20, parseInt(protein, 10) || profile.targets.proteinGrams),
        carbsGrams: Math.max(20, parseInt(carbs, 10) || profile.targets.carbsGrams),
        fatGrams: Math.max(15, parseInt(fat, 10) || profile.targets.fatGrams),
        hydrationMl: Math.max(500, parseInt(hydration, 10) || profile.targets.hydrationMl),
      },
    };

    setSaving(true);
    try {
      await saveProfile(updated);
      onProfileUpdated(updated);
      setSavedFlash(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => setSavedFlash(false), 1600);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const { fileName, counts: exportedCounts } = await exportFullBackup();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      gritAlert(
        'Backup Ready',
        `Saved ${fileName} with ${exportedCounts.totalExercises} exercises (${exportedCounts.customExercises} custom), ${exportedCounts.routines} routines, and ${exportedCounts.workouts} workouts.`,
      );
    } catch (err) {
      gritAlert('Export Failed', err instanceof Error ? err.message : 'Unable to export backup.');
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      const picked = await pickAndParseBackupFile();
      if (!picked) {
        setImporting(false);
        return;
      }
      const { payload, fileName } = picked;
      const summary = `${payload.data.customExercises?.length ?? 0} custom/edited exercises, ${
        payload.data.routines?.length ?? 0
      } routines, and ${payload.data.workoutSessions?.length ?? 0} workouts`;

      gritAlert(
        'Restore Backup?',
        `Importing "${fileName}" will replace your current profile, routines, and workout history with:\n\n${summary}.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => setImporting(false) },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: async () => {
              try {
                const restoredProfile = await restoreFullBackup(payload);
                await refreshCounts();
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                onDataRestored(restoredProfile);
                gritAlert('Backup Restored', 'Your Gritlog data has been imported successfully.');
              } catch (err) {
                gritAlert(
                  'Restore Failed',
                  err instanceof Error ? err.message : 'Could not restore backup.',
                );
              } finally {
                setImporting(false);
              }
            },
          },
        ],
      );
    } catch (err) {
      setImporting(false);
      gritAlert('Invalid Backup', err instanceof Error ? err.message : 'Could not read file.');
    }
  };

  const handleDangerReset = () => {
    gritAlert(
      'Reset All Data?',
      'This will delete your profile, routines, programs, workout logs, and custom exercises from this device. The 897 built-in offline exercises stay intact.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Everything',
          style: 'destructive',
          onPress: async () => {
            removeAvatarFile(avatarUri);
            await resetAllUserData();
            onResetAllData();
          },
        },
      ],
    );
  };

  const fullName = [firstName, lastName].filter(Boolean).join(' ') || 'Athlete';

  const origImp = profile.unitSystem === 'imperial';
  const origWeight = String(round1(origImp ? kgToLb(profile.weightKg) : profile.weightKg));
  const origTargetWeight = String(
    round1(origImp ? kgToLb(profile.targetWeightKg) : profile.targetWeightKg),
  );
  const origHeight = String(
    origImp ? round1(cmToIn(profile.heightCm)) : Math.round(profile.heightCm),
  );
  const origWaist =
    profile.waistCm !== null
      ? String(round1(origImp ? cmToIn(profile.waistCm) : profile.waistCm))
      : '';
  const origGoals = (
    profile.secondaryGoals && profile.secondaryGoals.length > 0
      ? profile.secondaryGoals
      : [profile.goal]
  )
    .slice()
    .sort()
    .join(',');
  const currGoals = selectedGoals.slice().sort().join(',');

  const isDirty =
    firstName !== profile.firstName ||
    lastName !== profile.lastName ||
    homeGym !== (profile.homeGym ?? '') ||
    age !== String(profile.age) ||
    gender !== profile.gender ||
    dailyStepsGoal !== String(profile.dailyStepsGoal ?? 10000) ||
    weight !== origWeight ||
    targetWeight !== origTargetWeight ||
    height !== origHeight ||
    waist !== origWaist ||
    calories !== String(profile.targets.dailyCalories) ||
    protein !== String(profile.targets.proteinGrams) ||
    carbs !== String(profile.targets.carbsGrams) ||
    fat !== String(profile.targets.fatGrams) ||
    hydration !== String(profile.targets.hydrationMl) ||
    currGoals !== origGoals ||
    activityLevel !== profile.activityLevel ||
    trainingDays !== profile.trainingDaysPerWeek ||
    experienceLevel !== (profile.experienceLevel ?? 'beginner') ||
    equipmentAccess !== (profile.equipmentAccess ?? 'full_gym');

  const openSection = (next: SettingsSection) => {
    void Haptics.selectionAsync();
    setSection(next);
  };

  const sectionTitle =
    section === 'profile'
      ? 'Profile'
      : section === 'training'
        ? 'Training Preferences'
        : section === 'workout_settings'
          ? 'Workout Settings'
          : section === 'units'
            ? 'Units & Schedule'
            : section === 'theme'
              ? 'Theme'
              : section === 'cloud_sync'
                ? 'Cloud Sync'
                : section === 'data'
                ? 'Export & Import Data'
                : section === 'getting_started'
                  ? 'How to get started'
                  : section === 'routine_help'
                    ? 'Routine Help'
                    : section === 'program_help'
                      ? 'Program Help'
                      : section === 'faq'
                        ? 'FAQ'
                        : 'About';

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.bgCanvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Sub-page Back Header */}
      {section !== 'hub' && (
        <View style={styles.subHeader}>
          <Pressable
            onPress={() => openSection('hub')}
            style={styles.backBtn}
            accessibilityLabel="Back to Settings"
          >
            <ArrowLeft size={19} color={palette.inkPrimary} strokeWidth={2.3} />
          </Pressable>
          <Text style={styles.subHeaderTitle}>{sectionTitle}</Text>
        </View>
      )}

      <ScrollView
        style={{ backgroundColor: palette.bgCanvas }}
        contentContainerStyle={[
          section === 'hub' ? styles.hubScroll : styles.detailScroll,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {section === 'hub' && (
          <>
            {/* Signature Bento Profile Hero Card */}
            <View style={styles.heroCard}>
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setAvatarSheetOpen(true);
                }}
                style={styles.avatarWrap}
                accessibilityLabel="Change profile photo"
              >
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                ) : (
                  <View style={styles.avatarFallback}>
                    <User size={26} color={palette.accentInk} strokeWidth={2.4} />
                  </View>
                )}
                <View style={styles.cameraBadge}>
                  <Camera size={11} color={palette.inkPrimary} strokeWidth={2.5} />
                </View>
              </Pressable>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {fullName}
                </Text>
                <Text style={styles.profileMeta} numberOfLines={1}>
                  {age || profile.age} yrs · {GOAL_LABELS[selectedGoals[0] ?? profile.goal]}
                </Text>
              </View>
              <Pressable
                onPress={() => openSection('profile')}
                style={styles.editPill}
                accessibilityRole="button"
                accessibilityLabel="Edit Profile"
              >
                <Text style={styles.editPillText}>Edit</Text>
              </Pressable>
            </View>

            {/* 2x2 Quick Controls Bento Grid */}
            <View style={styles.bentoGrid}>
              <View style={styles.bentoRow}>
                <BentoTile
                  icon={Moon}
                  title="Theme"
                  value={palette.isDark ? 'Dark' : 'Light'}
                  dotColor={palette.accent}
                  onPress={() => openSection('theme')}
                />
                <BentoTile
                  icon={Ruler}
                  title="Units"
                  value={`${unitSystem === 'metric' ? 'kg / cm' : 'lb / in'} · ${waterUnit}`}
                  onPress={() => openSection('units')}
                />
              </View>
              <View style={styles.bentoRow}>
                <BentoTile
                  icon={Dumbbell}
                  title="Training"
                  value={`${trainingDays}d/wk · ${EXPERIENCE_LABELS[experienceLevel].split(' ')[0]}`}
                  onPress={() => openSection('training')}
                />
                <BentoTile
                  icon={SlidersHorizontal}
                  title="Workouts"
                  value="Rest & RPE"
                  onPress={() => openSection('workout_settings')}
                />
              </View>
            </View>

            {/* System & Data Inset Card */}
            <View style={styles.insetCard}>
              <SettingsRow
                icon={Cloud}
                label="Cloud Sync"
                subtitle="Link Google account & web dashboard"
                onPress={() => openSection('cloud_sync')}
              />
              {onOpenNotifications && (
                <SettingsRow
                  icon={Bell}
                  label="Notifications"
                  subtitle="Hydration & custom reminders"
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onOpenNotifications();
                  }}
                />
              )}
              <SettingsRow
                icon={Upload}
                label="Export & Import Data"
                subtitle={`${counts.totalExercises} exercises · ${counts.workouts} workouts`}
                onPress={() => openSection('data')}
                last
              />
            </View>

            {/* Help & Info Inset Card */}
            <View style={styles.insetCard}>
              <SettingsRow
                icon={HelpCircle}
                label="FAQ"
                subtitle="Search guides & answers"
                onPress={() => openSection('faq')}
              />
              <SettingsRow
                icon={Info}
                label="About gritlog"
                subtitle="Offline SQLite v11"
                value="v0.9.0"
                onPress={() => openSection('about')}
              />
              <SettingsRow
                icon={Mail}
                label="Contact Us"
                subtitle={SUPPORT_EMAIL}
                onPress={() => {
                  void Haptics.selectionAsync();
                  void (async () => {
                    const subject = encodeURIComponent('gritlog Feedback');
                    const gmailAppUrl = `googlegmail://co?to=${SUPPORT_EMAIL}&subject=${subject}`;
                    const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${subject}`;
                    const gmailWebUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${SUPPORT_EMAIL}&su=${subject}`;
                    try {
                      if (await Linking.canOpenURL(gmailAppUrl)) {
                        await Linking.openURL(gmailAppUrl);
                        return;
                      }
                      if (await Linking.canOpenURL(mailtoUrl)) {
                        await Linking.openURL(mailtoUrl);
                        return;
                      }
                      await Linking.openURL(gmailWebUrl);
                    } catch {
                      gritAlert('Contact Us', `Send feedback to ${SUPPORT_EMAIL}`);
                    }
                  })();
                }}
                last
              />
            </View>

            {/* Compact Outlined Danger Action */}
            <Pressable onPress={handleDangerReset} style={styles.resetPill}>
              <Text style={styles.resetRowText}>Reset All Data</Text>
            </Pressable>
          </>
        )}

        {section === 'profile' && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Personal Details</Text>
              <View style={styles.row2}>
                <Field label="First Name" value={firstName} onChange={setFirstName} placeholder="Abhirup" />
                <Field label="Last Name" value={lastName} onChange={setLastName} placeholder="Optional" />
              </View>
              <Field
                label="Home Gym (Optional)"
                value={homeGym}
                onChange={setHomeGym}
                placeholder="e.g. Iron Den"
              />
              <View style={styles.row2}>
                <Field
                  label="Age"
                  value={age}
                  onChange={(v) => setAge(v.replace(/[^0-9]/g, ''))}
                  placeholder="25"
                  keyboardType="number-pad"
                />
                <Field
                  label="Daily Steps Goal"
                  value={dailyStepsGoal}
                  onChange={(v) => setDailyStepsGoal(v.replace(/[^0-9]/g, ''))}
                  placeholder="10000"
                  keyboardType="number-pad"
                />
              </View>

              <Text style={styles.fieldLabel}>Gender</Text>
              <View style={styles.chipWrap}>
                {GENDER_OPTIONS.map((opt) => {
                  const active = gender === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setGender(opt.value);
                      }}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.row2}>
                <Field
                  label={`Body Weight (${weightLabel})`}
                  value={weight}
                  onChange={(v) => setWeight(v.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder="70"
                />
                <Field
                  label={`Height (${lengthLabel})`}
                  value={height}
                  onChange={(v) => setHeight(v.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder={unitSystem === 'imperial' ? '69' : '175'}
                />
              </View>

              <View style={styles.row2}>
                <Field
                  label={`Goal Weight (${weightLabel})`}
                  value={targetWeight}
                  onChange={(v) => setTargetWeight(v.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder="75"
                />
                <Field
                  label={`Waist (${lengthLabel}, Opt.)`}
                  value={waist}
                  onChange={(v) => setWaist(v.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder="Optional"
                />
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.cardHeadBetween}>
                <View style={styles.cardHead}>
                  <Flame size={15} color={palette.accent} strokeWidth={2.3} />
                  <Text style={styles.cardTitle}>Daily Targets</Text>
                </View>
                <Pressable onPress={handleRecalculateTargets} style={styles.recalcBtn}>
                  <Calculator size={13} color={palette.accent} strokeWidth={2.3} />
                  <Text style={styles.recalcText}>Auto</Text>
                </Pressable>
              </View>

              <View style={styles.row2}>
                <Field
                  label="Calories"
                  value={calories}
                  onChange={(v) => setCalories(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                />
                <Field
                  label={`Hydration (${waterUnit})`}
                  value={
                    waterUnit === 'oz'
                      ? hydration
                        ? String(mlToOz(parseInt(hydration, 10) || 0))
                        : ''
                      : hydration
                  }
                  onChange={(v) => {
                    const clean = v.replace(/[^0-9]/g, '');
                    if (!clean) {
                      setHydration('');
                      return;
                    }
                    const n = parseInt(clean, 10);
                    setHydration(
                      String(waterUnit === 'oz' ? ozToMl(n) : n),
                    );
                  }}
                  keyboardType="number-pad"
                />
              </View>

              <View style={styles.row3}>
                <Field
                  label="Protein (g)"
                  value={protein}
                  onChange={(v) => setProtein(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                />
                <Field
                  label="Carbs (g)"
                  value={carbs}
                  onChange={(v) => setCarbs(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                />
                <Field
                  label="Fats (g)"
                  value={fat}
                  onChange={(v) => setFat(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                />
              </View>
            </View>
          </>
        )}

        {section === 'training' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Fitness Goals</Text>
            <View style={styles.goalList}>
              {GOAL_OPTIONS.map((opt) => {
                const active = selectedGoals.includes(opt.value);
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => toggleGoal(opt.value)}
                    style={[styles.goalRow, active && styles.goalRowActive]}
                  >
                    <View style={[styles.goalCheck, active && styles.goalCheckActive]}>
                      {active && <Check size={12} color={palette.accentInk} strokeWidth={3.2} />}
                    </View>
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text style={styles.goalTitle}>{GOAL_LABELS[opt.value]}</Text>
                      <Text style={styles.goalDesc}>{opt.desc}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Activity Level</Text>
            <View style={styles.chipWrap}>
              {ACTIVITY_OPTIONS.map((lvl) => {
                const active = activityLevel === lvl;
                return (
                  <Pressable
                    key={lvl}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setActivityLevel(lvl);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {ACTIVITY_LABELS[lvl]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Training Days / Week</Text>
            <View style={styles.daysRow}>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                const active = trainingDays === d;
                return (
                  <Pressable
                    key={d}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setTrainingDays(d);
                    }}
                    style={[styles.dayCircle, active && styles.dayCircleActive]}
                  >
                    <Text style={[styles.dayCircleText, active && styles.dayCircleTextActive]}>
                      {d}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Training Experience</Text>
            <View style={styles.chipWrap}>
              {(['beginner', 'intermediate', 'advanced'] as ExperienceLevel[]).map((exp) => {
                const active = experienceLevel === exp;
                return (
                  <Pressable
                    key={exp}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setExperienceLevel(exp);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {EXPERIENCE_LABELS[exp].split(' ')[0]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Equipment Access</Text>
            <View style={styles.chipWrap}>
              {(['full_gym', 'dumbbells', 'bodyweight'] as EquipmentAccess[]).map((eq) => {
                const active = equipmentAccess === eq;
                return (
                  <Pressable
                    key={eq}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setEquipmentAccess(eq);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {EQUIPMENT_LABELS[eq]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {section === 'units' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Units &amp; Week Start</Text>
            <Text style={styles.cardSub}>Changes apply immediately across the entire app.</Text>

            <Text style={styles.fieldLabel}>Measurement System</Text>
            <View style={styles.segRow}>
              {(['metric', 'imperial'] as UnitSystem[]).map((u) => {
                const active = unitSystem === u;
                return (
                  <Pressable
                    key={u}
                    onPress={() => void handleInstantUnits(u)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {u === 'metric' ? 'Metric (kg / cm)' : 'Imperial (lb / in)'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Water Unit</Text>
            <View style={styles.segRow}>
              {(['ml', 'oz'] as WaterUnit[]).map((wu) => {
                const active = waterUnit === wu;
                return (
                  <Pressable
                    key={wu}
                    onPress={() => void handleInstantWaterUnit(wu)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {wu === 'ml' ? 'Milliliters (ml / L)' : 'Ounces (fl oz)'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Week Starts On</Text>
            <View style={styles.segRow}>
              {(['monday', 'sunday'] as WeekStart[]).map((w) => {
                const active = weekStartsOn === w;
                return (
                  <Pressable
                    key={w}
                    onPress={() => void handleInstantWeekStart(w)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {w === 'monday' ? 'Monday' : 'Sunday'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {section === 'workout_settings' && (
          <WorkoutSettingsView
            weekStartsOn={weekStartsOn}
            onChangeWeekStart={(next) => void handleInstantWeekStart(next)}
          />
        )}

        {section === 'getting_started' && <GettingStartedView />}
        {section === 'routine_help' && <RoutineHelpView />}
        {section === 'program_help' && <ProgramHelpView />}
        {section === 'faq' && <FaqView />}

        {section === 'theme' && <ThemePickerSection />}

        {section === 'data' && (
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Database size={16} color={palette.accent} strokeWidth={2.3} />
              <Text style={styles.cardTitle}>Export &amp; Import Backup</Text>
            </View>
            <Text style={styles.cardSub}>
              {counts.totalExercises} exercises ({counts.customExercises} custom), {counts.routines}{' '}
              routines, and {counts.workouts} logged workouts stored locally on this device.
            </Text>

            <Pressable
              disabled={exporting}
              onPress={() => void handleExport()}
              style={styles.backupBtn}
            >
              <Download size={16} color={palette.inkPrimary} strokeWidth={2.3} />
              <Text style={styles.backupBtnText}>
                {exporting ? 'Exporting…' : 'Export Full Backup (JSON)'}
              </Text>
            </Pressable>

            <Pressable
              disabled={importing}
              onPress={() => void handleImport()}
              style={styles.backupBtn}
            >
              <Upload size={16} color={palette.inkPrimary} strokeWidth={2.3} />
              <Text style={styles.backupBtnText}>
                {importing ? 'Importing…' : 'Import & Restore Backup'}
              </Text>
            </Pressable>
          </View>
        )}

        {section === 'cloud_sync' && (
          <CloudSyncSection
            onSynced={(updatedProfile) => {
              onDataRestored(updatedProfile ?? null);
              void refreshCounts();
            }}
          />
        )}

        {section === 'about' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>gritlog</Text>
            <Text style={styles.cardSub}>
              Local-first fitness operating system — offline SQLite schema v11 with 897 bundled exercises, periodized programs, habit tracker, analytics, Health Connect sync, and zero required accounts.
            </Text>
            <View style={styles.aboutMeta}>
              <Text style={styles.aboutKey}>Version</Text>
              <Text style={styles.aboutVal}>0.9.0</Text>
            </View>
            <View style={styles.aboutMeta}>
              <Text style={styles.aboutKey}>Database</Text>
              <Text style={styles.aboutVal}>SQLite v11 (Offline)</Text>
            </View>
            <View style={styles.aboutMeta}>
              <Text style={styles.aboutKey}>Exercises</Text>
              <Text style={styles.aboutVal}>{counts.totalExercises}</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Sticky Floating Save Bar inside editable sub-pages */}
      {(section === 'profile' || section === 'training') && (isDirty || savedFlash) && (
        <Animated.View
          entering={FadeInDown.duration(200)}
          exiting={FadeOutDown.duration(180)}
          style={styles.stickySaveBar}
        >
          <Button3D
            label={savedFlash ? 'Saved!' : 'Save Changes'}
            loading={saving}
            onPress={() => void handleSaveProfile()}
            leftIcon={
              savedFlash ? (
                <Check size={17} color={palette.accentInk} strokeWidth={3} />
              ) : (
                <Save size={16} color={palette.accentInk} strokeWidth={2.5} />
              )
            }
          />
        </Animated.View>
      )}

      {/* WhatsApp-style Profile Photo Drawer */}
      <Modal
        visible={avatarSheetOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setAvatarSheetOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setAvatarSheetOpen(false)}>
          <Pressable style={styles.photoSheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={styles.photoSheetTitle}>Profile photo</Text>
            <View style={styles.photoActionsRow}>
              <Pressable onPress={() => void handleTakeAvatarPhoto()} style={styles.photoActionTile}>
                <View style={styles.photoIconCircle}>
                  <Camera size={22} color={palette.accent} strokeWidth={2.2} />
                </View>
                <Text style={styles.photoActionLabel}>Camera</Text>
              </Pressable>

              <Pressable onPress={() => void handlePickAvatar()} style={styles.photoActionTile}>
                <View style={styles.photoIconCircle}>
                  <ImageIcon size={22} color={palette.accent} strokeWidth={2.2} />
                </View>
                <Text style={styles.photoActionLabel}>Gallery</Text>
              </Pressable>

              {avatarUri && (
                <Pressable onPress={() => void handleRemoveAvatar()} style={styles.photoActionTile}>
                  <View style={[styles.photoIconCircle, styles.photoIconDanger]}>
                    <Trash2 size={22} color={palette.error} strokeWidth={2.2} />
                  </View>
                  <Text style={[styles.photoActionLabel, { color: palette.error }]}>Remove</Text>
                </Pressable>
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

    </KeyboardAvoidingView>
  );
}

function BentoTile({
  icon: Icon,
  title,
  value,
  dotColor,
  onPress,
}: {
  icon: typeof User;
  title: string;
  value: string;
  dotColor?: string;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable onPress={onPress} style={styles.bentoTile}>
      <View style={styles.bentoTileTop}>
        <View style={styles.bentoIconWrap}>
          <Icon size={17} color={palette.accent} strokeWidth={2.1} />
        </View>
        {dotColor ? (
          <View style={[styles.themeDot, { backgroundColor: dotColor }]} />
        ) : null}
      </View>
      <View style={{ gap: 2 }}>
        <Text style={styles.bentoTitle}>{title}</Text>
        <Text style={styles.bentoValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </Pressable>
  );
}

function GuideTile({
  icon: Icon,
  label,
  onPress,
}: {
  icon: typeof User;
  label: string;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable onPress={onPress} style={styles.guideTile}>
      <Icon size={18} color={palette.accent} strokeWidth={2.1} />
      <Text style={styles.guideTileLabel}>{label}</Text>
    </Pressable>
  );
}

function SettingsRow({
  icon: Icon,
  label,
  subtitle,
  value,
  last = false,
  onPress,
}: {
  icon: typeof User;
  label: string;
  subtitle?: string;
  value?: string;
  last?: boolean;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={[styles.settingsRow, !last && styles.settingsRowBorder]}
    >
      <View style={styles.rowIconChip}>
        <Icon size={16} color={palette.accent} strokeWidth={2.1} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={styles.settingsRowLabel}>{label}</Text>
        {subtitle ? (
          <Text style={styles.settingsRowSub} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? <Text style={styles.settingsRowVal}>{value}</Text> : null}
      <ChevronRight size={16} color={palette.inkMuted} strokeWidth={2.1} />
    </Pressable>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad';
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={palette.inkMuted}
        keyboardType={keyboardType ?? 'default'}
        style={styles.input}
      />
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    hubScroll: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: 42,
      gap: 12,
    },
    detailScroll: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: 112,
      gap: 14,
    },
    subHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    backBtn: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    subHeaderTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 17,
    },
    heroCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.xl,
      padding: 15,
    },
    editPill: {
      paddingHorizontal: 13,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: withAlpha(colors.accent, 0.14),
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.4),
    },
    editPillText: {
      color: colors.accent,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
    bentoGrid: {
      gap: 10,
    },
    bentoRow: {
      flexDirection: 'row',
      gap: 10,
    },
    bentoTile: {
      flex: 1,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 14,
      gap: 12,
    },
    bentoTileTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    bentoIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 11,
      backgroundColor: withAlpha(colors.accent, 0.14),
      alignItems: 'center',
      justifyContent: 'center',
    },
    themeDot: {
      width: 11,
      height: 11,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: colors.inkPrimary,
    },
    bentoTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 14.5,
    },
    bentoValue: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    insetCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
    miniHeading: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.9,
      marginTop: 4,
      paddingHorizontal: 4,
    },
    guidesRow: {
      flexDirection: 'row',
      gap: 10,
    },
    guideTile: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 15,
      borderRadius: radius.lg,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
    },
    guideTileLabel: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
    avatarWrap: {
      width: 58,
      height: 58,
      borderRadius: 29,
      position: 'relative',
    },
    avatarImg: {
      width: 58,
      height: 58,
      borderRadius: 29,
      borderWidth: 1.5,
      borderColor: colors.accent,
    },
    avatarFallback: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cameraBadge: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileName: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 18,
    },
    profileMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    rowIconChip: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: withAlpha(colors.accent, 0.14),
      alignItems: 'center',
      justifyContent: 'center',
    },
    settingsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    settingsRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    settingsRowLabel: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
    },
    settingsRowSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
    },
    settingsRowVal: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
    },
    resetPill: {
      marginTop: 6,
      paddingVertical: 14,
      borderRadius: radius.lg,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: withAlpha(colors.error, 0.45),
      alignItems: 'center',
      justifyContent: 'center',
    },
    resetRowText: {
      color: colors.error,
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
    },
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 16,
      gap: 12,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    cardHeadBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
    },
    cardSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 18,
    },
    row2: {
      flexDirection: 'row',
      gap: 10,
    },
    row3: {
      flexDirection: 'row',
      gap: 8,
    },
    fieldWrap: {
      flex: 1,
      gap: 5,
    },
    fieldLabel: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    input: {
      minHeight: 42,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 11,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13.5,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
    },
    chipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    chipText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    chipTextActive: {
      color: colors.accentInk,
    },
    segRow: {
      flexDirection: 'row',
      gap: 8,
    },
    segBtn: {
      flex: 1,
      paddingVertical: 11,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    segBtnActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    segText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
    segTextActive: {
      color: colors.accentInk,
    },
    goalList: {
      gap: 7,
    },
    goalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      padding: 12,
      borderRadius: radius.md,
      backgroundColor: colors.bgElevated,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
    },
    goalRowActive: {
      borderColor: colors.accent,
    },
    goalCheck: {
      width: 20,
      height: 20,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    goalCheckActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    goalTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    goalDesc: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
    },
    daysRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 6,
    },
    dayCircle: {
      flex: 1,
      aspectRatio: 1,
      maxWidth: 40,
      borderRadius: 20,
      backgroundColor: colors.bgElevated,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayCircleActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    dayCircleText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 13,
    },
    dayCircleTextActive: {
      color: colors.accentInk,
    },
    recalcBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    recalcText: {
      color: colors.accent,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    backupBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 13,
      borderRadius: radius.md,
      backgroundColor: colors.bgElevated,
      borderWidth: 1.2,
      borderColor: colors.borderStrong,
    },
    backupBtnText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    aboutMeta: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    aboutKey: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
    },
    aboutVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoMedium,
      fontSize: 13,
    },
    stickySaveBar: {
      position: 'absolute',
      left: spacing.lg,
      right: spacing.lg,
      bottom: 14,
      padding: 8,
      borderRadius: radius.lg,
      backgroundColor: colors.bgCanvas,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
    },
    sheetBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.68)',
      justifyContent: 'flex-end',
    },
    photoSheet: {
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderTopWidth: 1.5,
      borderColor: colors.borderStrong,
      paddingHorizontal: spacing.lg,
      paddingTop: 12,
      paddingBottom: 30,
      gap: 18,
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderStrong,
    },
    photoSheetTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 18,
      textAlign: 'center',
    },
    photoActionsRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 28,
    },
    photoActionTile: {
      alignItems: 'center',
      gap: 8,
    },
    photoIconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photoIconDanger: {
      borderColor: colors.error,
    },
    photoActionLabel: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
  });
