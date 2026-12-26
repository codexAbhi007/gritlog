import * as Haptics from 'expo-haptics';
import { ChevronDown, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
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

import { Button3D } from '../../components/Button3D';
import { gritAlert } from '../../components/GritDialog';
import { getLocalDateString } from '../../domain/exercise';
import { cmToIn, inToCm, kgToLb, lbToKg, round1, type UserProfile } from '../../domain/profile';
import {
  addBodyMetricsLog,
  BODY_FAT_TYPE_LABELS,
  derivePhysiology,
  type BodyFatType,
} from '../../storage/analysisRepository';
import { saveProfile } from '../../storage/localProfileStore';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

interface LogBodyMetricsModalProps {
  visible: boolean;
  profile: UserProfile;
  onClose: () => void;
  onSaved: (updatedProfile: UserProfile) => void;
}

export function LogBodyMetricsModal({
  visible,
  profile,
  onClose,
  onSaved,
}: LogBodyMetricsModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const isImp = profile.unitSystem === 'imperial';
  const wUnit = isImp ? 'lb' : 'kg';
  const hUnit = isImp ? 'in' : 'cm';

  const [dateStr, setDateStr] = useState(getLocalDateString());
  const [weightStr, setWeightStr] = useState('');
  const [heightStr, setHeightStr] = useState('');
  const [bfStr, setBfStr] = useState('');
  const [bfType, setBfType] = useState<BodyFatType>('average');
  const [bfMenuOpen, setBfMenuOpen] = useState(false);
  const [muscleStr, setMuscleStr] = useState('');
  const [waterStr, setWaterStr] = useState('');
  const [boneStr, setBoneStr] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDateStr(getLocalDateString());
    setWeightStr(String(round1(isImp ? kgToLb(profile.weightKg) : profile.weightKg)));
    setHeightStr(String(isImp ? round1(cmToIn(profile.heightCm)) : Math.round(profile.heightCm)));
    setBfStr('');
    setBfType('average');
    setBfMenuOpen(false);
    setMuscleStr('');
    setWaterStr('');
    setBoneStr('');
    setNotes('');
  }, [visible, profile, isImp]);

  const toKg = (s: string) => {
    const v = parseFloat(s);
    if (Number.isNaN(v) || v <= 0) return null;
    return round1(isImp ? lbToKg(v) : v);
  };
  const toCm = (s: string) => {
    const v = parseFloat(s);
    if (Number.isNaN(v) || v <= 0) return null;
    return round1(isImp ? inToCm(v) : v);
  };
  const dispW = (kg: number) => `${round1(isImp ? kgToLb(kg) : kg)} ${wUnit}`;

  const preview = useMemo(() => {
    const wKg = toKg(weightStr) ?? profile.weightKg;
    const hCm = toCm(heightStr) ?? profile.heightCm;
    const bf = parseFloat(bfStr);
    const mus = parseFloat(muscleStr);
    const wat = parseFloat(waterStr);
    const boneKg = toKg(boneStr);
    return derivePhysiology(
      {
        weightKg: wKg,
        heightCm: hCm,
        bodyFatPct: bfType !== 'visceral' && !Number.isNaN(bf) && bf > 0 ? bf : null,
        visceralFat: bfType === 'visceral' && !Number.isNaN(bf) && bf > 0 ? bf : null,
        muscleRatePct: !Number.isNaN(mus) && mus > 0 ? mus : null,
        bodyWaterPct: !Number.isNaN(wat) && wat > 0 ? wat : null,
        boneMassKg: boneKg,
      },
      profile,
    );
  }, [weightStr, heightStr, bfStr, bfType, muscleStr, waterStr, boneStr, profile, isImp]);

  const handleSave = async () => {
    const wKg = toKg(weightStr);
    const hCm = toCm(heightStr);
    if (!wKg || !hCm) {
      gritAlert('Invalid Measurements', 'Enter valid numbers for body weight and height.');
      return;
    }

    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())
      ? dateStr.trim()
      : getLocalDateString();
    const parseOpt = (s: string) => {
      const v = parseFloat(s);
      return s.trim() && !Number.isNaN(v) && v > 0 ? v : null;
    };

    setSaving(true);
    try {
      const bfNum = parseOpt(bfStr);
      await addBodyMetricsLog({
        localDate: validDate,
        weightKg: wKg,
        heightCm: hCm,
        bodyFatPct: bfType === 'visceral' ? null : bfNum,
        bodyFatType: bfType,
        visceralFat: bfType === 'visceral' ? bfNum : null,
        muscleRatePct: parseOpt(muscleStr),
        bodyWaterPct: parseOpt(waterStr),
        boneMassKg: boneStr.trim() ? toKg(boneStr) : null,
        notes: notes.trim() || null,
      });

      // Keep UserProfile, Today, Settings & Calculators 100% synced!
      const updatedProfile: UserProfile = {
        ...profile,
        weightKg: wKg,
        heightCm: Math.round(hCm),
      };
      await saveProfile(updatedProfile);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved(updatedProfile);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Log Body Metrics</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <X size={18} color={palette.inkSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.row3}>
              <Field label="DATE" value={dateStr} onChange={setDateStr} maxLength={10} />
              <Field
                label={`WEIGHT (${wUnit})`}
                value={weightStr}
                onChange={(v) => setWeightStr(v.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
              />
              <Field
                label={`HEIGHT (${hUnit})`}
                value={heightStr}
                onChange={(v) => setHeightStr(v.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.sectionBox}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTag}>OPTIONAL SMART SCALE</Text>
                <Text style={styles.autoNote}>Auto-estimated if blank</Text>
              </View>
              <View style={styles.row2}>
                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>FAT TYPE</Text>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setBfMenuOpen((o) => !o);
                    }}
                    style={styles.dropdownBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Select body fat type"
                  >
                    <Text style={styles.dropdownText} numberOfLines={1}>
                      {BODY_FAT_TYPE_LABELS[bfType]}
                    </Text>
                    <ChevronDown size={15} color={palette.inkSecondary} strokeWidth={2.2} />
                  </Pressable>
                </View>
                <Field
                  label={bfType === 'visceral' ? 'VISCERAL LEVEL' : 'BODY FAT (%)'}
                  value={bfStr}
                  onChange={(v) => setBfStr(v.replace(/[^0-9.]/g, ''))}
                  placeholder={
                    bfType === 'visceral'
                      ? `Est ${preview.visceralFat}`
                      : `Est ${preview.bodyFatPct}%`
                  }
                  keyboardType="decimal-pad"
                />
              </View>
              {bfMenuOpen && (
                <View style={styles.dropdownMenu}>
                  {(['average', 'subcutaneous', 'visceral'] as BodyFatType[]).map((opt) => {
                    const active = bfType === opt;
                    return (
                      <Pressable
                        key={opt}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setBfType(opt);
                          setBfMenuOpen(false);
                        }}
                        style={[
                          styles.dropdownOption,
                          active && { backgroundColor: palette.accentSoft },
                        ]}
                      >
                        <Text
                          style={[
                            styles.dropdownOptText,
                            active && { color: palette.accent },
                          ]}
                        >
                          {BODY_FAT_TYPE_LABELS[opt]}
                        </Text>
                        <Text style={styles.dropdownOptHint}>
                          {opt === 'average'
                            ? 'Overall %'
                            : opt === 'subcutaneous'
                              ? 'Under-skin %'
                              : 'Scale level'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              <View style={styles.row3}>
                <Field
                  label="MUSCLE (%)"
                  value={muscleStr}
                  onChange={(v) => setMuscleStr(v.replace(/[^0-9.]/g, ''))}
                  placeholder={`${preview.muscleRatePct}%`}
                  keyboardType="decimal-pad"
                />
                <Field
                  label="WATER (%)"
                  value={waterStr}
                  onChange={(v) => setWaterStr(v.replace(/[^0-9.]/g, ''))}
                  placeholder={`${preview.bodyWaterPct}%`}
                  keyboardType="decimal-pad"
                />
                <Field
                  label={`BONE (${wUnit})`}
                  value={boneStr}
                  onChange={(v) => setBoneStr(v.replace(/[^0-9.]/g, ''))}
                  placeholder={dispW(preview.boneMassKg)}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {/* Derived Live Preview */}
            <View style={styles.sectionBox}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTag}>DERIVED METRICS</Text>
                <Text style={styles.scoreText}>Score {preview.bodyScore} / 100</Text>
              </View>
              <View style={styles.previewGrid}>
                <PreviewCell label="BMI" value={`${preview.bmi}`} />
                <PreviewCell label="LEAN MASS" value={dispW(preview.leanMassKg)} />
                <PreviewCell label="FAT MASS" value={dispW(preview.fatMassKg)} />
                <PreviewCell label="BMR" value={`${preview.bmr} kcal`} />
              </View>
            </View>

            <Field
              label="NOTES (OPTIONAL)"
              value={notes}
              onChange={setNotes}
              placeholder="Morning fasted, post-hydration..."
            />
          </ScrollView>

          <View style={styles.footer}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <Button3D
                label="Save Body Metrics"
                loading={saving}
                onPress={() => void handleSave()}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad';
  maxLength?: number;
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
        maxLength={maxLength}
        style={styles.input}
      />
    </View>
  );
}

function PreviewCell({ label, value }: { label: string; value: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.previewCell}>
      <Text style={styles.previewLbl}>{label}</Text>
      <Text style={styles.previewVal}>{value}</Text>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.72)',
      justifyContent: 'flex-end',
    },
    sheet: {
      maxHeight: '90%',
      backgroundColor: colors.bgCanvas,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderWidth: 1.5,
      borderBottomWidth: 0,
      borderColor: colors.borderStrong,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.lg,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    title: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 21,
      letterSpacing: -0.4,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scroll: {
      padding: spacing.lg,
      gap: 13,
      paddingBottom: 24,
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
      fontSize: 9.5,
      letterSpacing: 0.5,
    },
    input: {
      minHeight: 42,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 10,
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 13.5,
      fontVariant: ['tabular-nums'],
    },
    sectionBox: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 13,
      gap: 10,
    },
    sectionHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    sectionTag: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.7,
    },
    dropdownBtn: {
      minHeight: 42,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
    },
    dropdownText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    dropdownMenu: {
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.sm,
      overflow: 'hidden',
    },
    dropdownOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    dropdownOptText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
    },
    dropdownOptHint: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    autoNote: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11,
    },
    scoreText: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 11,
    },
    previewGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    previewCell: {
      minWidth: '47%',
      flexGrow: 1,
      backgroundColor: colors.bgElevated,
      borderRadius: radius.sm,
      padding: 10,
      gap: 2,
    },
    previewLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9,
      letterSpacing: 0.5,
    },
    previewVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 14.5,
      fontVariant: ['tabular-nums'],
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: spacing.lg,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    cancelBtn: {
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    cancelText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
    },
  });
