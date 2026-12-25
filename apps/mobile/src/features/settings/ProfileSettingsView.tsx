import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import {
  AlertTriangle,
  Calculator,
  Camera,
  Check,
  Database,
  Download,
  Flame,
  Image as ImageIcon,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  User,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  Image,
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

import { gritAlert } from '../../components/GritDialog';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { Button3D } from '../../components/Button3D';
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
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { ThemePickerSection } from './ThemePickerSection';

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
  onResetAllData: () => void;
}

export function ProfileSettingsView({
  profile,
  onProfileUpdated,
  onDataRestored,
  onResetAllData,
}: ProfileSettingsViewProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  // Personal info state
  const [avatarUri, setAvatarUri] = useState<string | null>(profile.avatarUri ?? null);
  const [firstName, setFirstName] = useState(profile.firstName);
  const [lastName, setLastName] = useState(profile.lastName);
  const [homeGym, setHomeGym] = useState(profile.homeGym ?? '');
  const [age, setAge] = useState(String(profile.age));
  const [gender, setGender] = useState<Gender>(profile.gender);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(profile.unitSystem);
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

  // Goals & activity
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

  // Status & backup counts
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

  // Keep form fields synced if profile updates externally (e.g., JSON backup restore)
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

  const handleSwitchUnits = (next: UnitSystem) => {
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
  };

  const handleTakeAvatarPhoto = async () => {
    setAvatarSheetOpen(false);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        gritAlert(
          'Camera Permission Needed',
          'Allow camera access to take a profile picture.',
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
          'Permission Needed',
          'Allow photo library access so you can upload a profile picture from your device.',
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
      setTimeout(() => setSavedFlash(false), 1800);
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
      'This will delete your profile, routines, workout logs, and custom exercises from this device. The 897 built-in offline exercises stay intact.',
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
    unitSystem !== profile.unitSystem ||
    weekStartsOn !== profile.weekStartsOn ||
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

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.bgCanvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={{ backgroundColor: palette.bgCanvas }}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar & Identity Header (tap avatar for WhatsApp-style drawer) */}
        <Animated.View entering={FadeInDown.duration(300)} style={styles.avatarCard}>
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
                <User size={30} color={palette.accentInk} strokeWidth={2.5} />
              </View>
            )}
            <View style={styles.cameraBadge}>
              <Camera size={12} color={palette.inkPrimary} strokeWidth={2.6} />
            </View>
          </Pressable>

          <View style={styles.avatarCopy}>
            <Text style={styles.profileName} numberOfLines={1}>
              {fullName}
            </Text>
            <Text style={styles.profileMeta} numberOfLines={1}>
              {age || profile.age} yrs · {GOAL_LABELS[selectedGoals[0] ?? profile.goal]}
            </Text>
          </View>
        </Animated.View>

        {/* Live Theme Customizer */}
        <ThemePickerSection />

        {/* Personal Information */}
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <User size={16} color={palette.accent} strokeWidth={2.4} />
            <Text style={styles.cardTitle}>Personal Information</Text>
          </View>
          <Text style={styles.cardSub}>Stored locally on this device.</Text>

          <View style={styles.row2}>
            <Field label="First Name" value={firstName} onChange={setFirstName} placeholder="Abhirup" />
            <Field label="Last Name" value={lastName} onChange={setLastName} placeholder="Optional" />
          </View>

          <Field
            label="Home Gym / Fitness Center (Optional)"
            value={homeGym}
            onChange={setHomeGym}
            placeholder="e.g. Gold's Gym, Iron Den"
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

          {/* Gender chips */}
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

          {/* Units & Week Start */}
          <View style={styles.row2}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.fieldLabel}>Unit Preference</Text>
              <View style={styles.segRow}>
                {(['metric', 'imperial'] as UnitSystem[]).map((u) => {
                  const active = unitSystem === u;
                  return (
                    <Pressable
                      key={u}
                      onPress={() => handleSwitchUnits(u)}
                      style={[styles.segBtn, active && styles.segBtnActive]}
                    >
                      <Text style={[styles.segText, active && styles.segTextActive]}>
                        {u === 'metric' ? 'kg / cm' : 'lb / in'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.fieldLabel}>Week Starts On</Text>
              <View style={styles.segRow}>
                {(['monday', 'sunday'] as WeekStart[]).map((w) => {
                  const active = weekStartsOn === w;
                  return (
                    <Pressable
                      key={w}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setWeekStartsOn(w);
                      }}
                      style={[styles.segBtn, active && styles.segBtnActive]}
                    >
                      <Text style={[styles.segText, active && styles.segTextActive]}>
                        {w === 'monday' ? 'Mon' : 'Sun'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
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
              label={`Waist (${lengthLabel}, Optional)`}
              value={waist}
              onChange={(v) => setWaist(v.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="Optional"
            />
          </View>
        </View>

        {/* Daily Nutrition & Macro Targets */}
        <View style={styles.card}>
          <View style={styles.cardHeadBetween}>
            <View style={styles.cardHead}>
              <Flame size={16} color={palette.macroCarbs} strokeWidth={2.4} />
              <Text style={styles.cardTitle}>Nutrition &amp; Macro Targets</Text>
            </View>
            <Pressable onPress={handleRecalculateTargets} style={styles.recalcBtn}>
              <Calculator size={13} color={palette.accent} strokeWidth={2.4} />
              <Text style={styles.recalcText}>Auto</Text>
            </Pressable>
          </View>

          <View style={styles.row2}>
            <Field
              label="Target Calories"
              value={calories}
              onChange={(v) => setCalories(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
            />
            <Field
              label="Hydration (ml)"
              value={hydration}
              onChange={(v) => setHydration(v.replace(/[^0-9]/g, ''))}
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

        {/* Fitness Goals & Rhythm */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Fitness Goals</Text>
          <Text style={styles.cardSub}>Select one or more targets you are pursuing.</Text>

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

        {/* Data Backup & Cross-Device Sync */}
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Database size={16} color={palette.accent} strokeWidth={2.4} />
            <Text style={styles.cardTitle}>Data Backup &amp; Sync</Text>
          </View>
          <Text style={styles.cardSub}>
            Export your complete Gritlog data to JSON to back up or move to another device.
          </Text>

          <View style={styles.backupBox}>
            <Text style={styles.backupBoxTitle}>Export Full Backup (JSON)</Text>
            <Text style={styles.backupBoxDesc}>
              {counts.totalExercises} exercises ({counts.customExercises} custom), {counts.routines}{' '}
              routines, and {counts.workouts} logged workouts.
            </Text>
            <Pressable
              disabled={exporting}
              onPress={() => void handleExport()}
              style={styles.backupBtn}
            >
              <Download size={15} color={palette.inkPrimary} strokeWidth={2.4} />
              <Text style={styles.backupBtnText}>
                {exporting ? 'Preparing Backup...' : 'Export Backup File'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.backupBox}>
            <Text style={styles.backupBoxTitle}>Import Backup (JSON)</Text>
            <Text style={styles.backupBoxDesc}>
              Choose a previously saved Gritlog `.json` backup file from your device storage.
            </Text>
            <Pressable
              disabled={importing}
              onPress={() => void handleImport()}
              style={styles.backupBtn}
            >
              <Upload size={15} color={palette.inkPrimary} strokeWidth={2.4} />
              <Text style={styles.backupBtnText}>
                {importing ? 'Reading File...' : 'Choose Backup File'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Danger Zone */}
        <View style={[styles.card, styles.dangerCard]}>
          <View style={styles.cardHead}>
            <AlertTriangle size={16} color={palette.error} strokeWidth={2.4} />
            <Text style={[styles.cardTitle, { color: palette.error }]}>Danger Zone</Text>
          </View>
          <Text style={styles.cardSub}>
            Reset your profile, routines, and workouts back to defaults.
          </Text>
          <Pressable onPress={handleDangerReset} style={styles.dangerBtn}>
            <RotateCcw size={15} color={palette.error} strokeWidth={2.4} />
            <Text style={styles.dangerBtnText}>Reset All Data</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Sticky Floating Save Bar — appears immediately whenever any setting changes */}
      {(isDirty || savedFlash) && (
        <Animated.View
          entering={FadeInDown.duration(200)}
          exiting={FadeOutDown.duration(180)}
          style={styles.stickySaveBar}
        >
          <Button3D
            label={savedFlash ? 'Saved!' : 'Save Profile Changes'}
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
              <Pressable
                onPress={() => void handleTakeAvatarPhoto()}
                style={styles.photoActionTile}
              >
                <View style={styles.photoIconCircle}>
                  <Camera size={22} color={palette.accent} strokeWidth={2.2} />
                </View>
                <Text style={styles.photoActionLabel}>Camera</Text>
              </Pressable>

              <Pressable
                onPress={() => void handlePickAvatar()}
                style={styles.photoActionTile}
              >
                <View style={styles.photoIconCircle}>
                  <ImageIcon size={22} color={palette.accent} strokeWidth={2.2} />
                </View>
                <Text style={styles.photoActionLabel}>Gallery</Text>
              </Pressable>

              {avatarUri && (
                <Pressable
                  onPress={() => void handleRemoveAvatar()}
                  style={styles.photoActionTile}
                >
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

function Field({
  label,
  labelColor,
  value,
  onChange,
  placeholder,
  keyboardType,
}: {
  label: string;
  labelColor?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad';
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, labelColor ? { color: labelColor } : undefined]}>
        {label}
      </Text>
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
    scroll: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: 112,
      gap: 14,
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
    avatarCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 15,
      paddingVertical: 6,
    },
    avatarWrap: {
      width: 72,
      height: 72,
      borderRadius: 20,
      position: 'relative',
    },
    avatarImg: {
      width: 72,
      height: 72,
      borderRadius: 20,
      borderWidth: 2,
      borderColor: colors.accent,
    },
    avatarFallback: {
      width: 72,
      height: 72,
      borderRadius: 20,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cameraBadge: {
      position: 'absolute',
      right: -3,
      bottom: -3,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.bgElevated,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarCopy: {
      flex: 1,
      gap: 4,
    },
    profileName: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 23,
      letterSpacing: -0.5,
    },
    profileMeta: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
    },
    avatarBtns: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 4,
    },
    avatarActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    avatarRemoveBtn: {
      borderColor: colors.error,
      backgroundColor: colors.errorSoft,
    },
    avatarActionText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 11.5,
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
      fontSize: 16.5,
    },
    cardSub: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      lineHeight: 18,
      marginTop: -6,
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
      fontFamily: fonts.bodySemiBold,
      fontSize: 14,
      fontVariant: ['tabular-nums'],
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    chip: {
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    chipActive: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accent,
    },
    chipText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 12,
    },
    chipTextActive: {
      color: colors.accent,
      fontFamily: fonts.bodyBold,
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
      fontSize: 11,
    },
    segTextActive: {
      color: colors.accentInk,
    },
    recalcBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    recalcText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
    },
    goalList: {
      gap: 8,
    },
    goalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      padding: 12,
      borderRadius: radius.md,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    goalRowActive: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    goalCheck: {
      width: 20,
      height: 20,
      borderRadius: 10,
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
      fontFamily: fonts.bodyBold,
      fontSize: 13.5,
    },
    goalDesc: {
      color: colors.inkSecondary,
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
      height: 38,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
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
      fontFamily: fonts.monoBold,
      fontSize: 13,
    },
    dayCircleTextActive: {
      color: colors.accentInk,
    },
    backupBox: {
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 13,
      gap: 8,
    },
    backupBoxTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 13.5,
    },
    backupBoxDesc: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
      lineHeight: 17,
    },
    backupBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 42,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      marginTop: 2,
    },
    backupBtnText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyBold,
      fontSize: 13,
    },
    dangerCard: {
      borderColor: colors.error,
    },
    dangerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 44,
      borderRadius: radius.sm,
      backgroundColor: colors.errorSoft,
      borderWidth: 1.5,
      borderColor: colors.error,
    },
    dangerBtnText: {
      color: colors.error,
      fontFamily: fonts.bodyBold,
      fontSize: 13.5,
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
      borderWidth: 1.5,
      borderBottomWidth: 0,
      borderColor: colors.borderStrong,
      paddingHorizontal: spacing.lg,
      paddingTop: 12,
      paddingBottom: 34,
      gap: 18,
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 42,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderStrong,
    },
    photoSheetTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 19,
      letterSpacing: -0.3,
    },
    photoActionsRow: {
      flexDirection: 'row',
      gap: 26,
      paddingTop: 2,
    },
    photoActionTile: {
      alignItems: 'center',
      gap: 8,
    },
    photoIconCircle: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photoIconDanger: {
      borderColor: colors.error,
      backgroundColor: colors.errorSoft,
    },
    photoActionLabel: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 12.5,
    },
  });
