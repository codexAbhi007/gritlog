import * as Haptics from 'expo-haptics';
import { Minus, Plus, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button3D } from '../../components/Button3D';
import { TextField } from '../../components/TextField';
import {
  displayWeightToGrams,
  TRACKING_META_MAP,
  type Exercise,
  type LoadMode,
} from '../../domain/exercise';
import type { UnitSystem } from '../../domain/profile';
import type { LogSetInput } from '../../storage/exerciseRepository';
import { colors, fonts, radius, spacing } from '../../theme/tokens';

interface LogSetModalProps {
  visible: boolean;
  exercise: Exercise | null;
  units: UnitSystem;
  onClose: () => void;
  onSaveLog: (input: LogSetInput) => Promise<void>;
}

const cleanDecimal = (v: string) => {
  const f = v.replace(/[^0-9.]/g, '');
  const parts = f.split('.');
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : f;
};

export function LogSetModal({
  visible,
  exercise,
  units,
  onClose,
  onSaveLog,
}: LogSetModalProps) {
  const [loadMode, setLoadMode] = useState<LoadMode>('weight');
  const [weight, setWeight] = useState('');
  const [pinNumber, setPinNumber] = useState('');
  const [reps, setReps] = useState('');
  const [durationSec, setDurationSec] = useState('');
  const [distanceM, setDistanceM] = useState('');
  const [rpe, setRpe] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible || !exercise) return;
    setLoadMode(exercise.isPinLoaded ? exercise.defaultLoadMode : 'weight');
    setWeight('');
    setPinNumber('');
    setReps('');
    setDurationSec('');
    setDistanceM('');
    setRpe('');
    setNotes('');
    setError('');
  }, [visible, exercise]);

  if (!exercise) return null;

  const meta = TRACKING_META_MAP[exercise.trackingType];
  const weightUnit = units === 'imperial' ? 'lb' : 'kg';

  const nudgePin = (delta: number) => {
    void Haptics.selectionAsync();
    const cur = parseFloat(pinNumber || '0');
    const next = Math.max(0.5, Math.round((cur + delta) * 2) / 2);
    setPinNumber(String(next));
    if (error) setError('');
  };

  const handleSave = async () => {
    if (meta.needsLoad) {
      if (loadMode === 'pin') {
        const p = parseFloat(pinNumber);
        if (!pinNumber.trim() || Number.isNaN(p) || p <= 0 || p > 50) {
          setError('Enter a valid pin number (e.g. 1 – 50, half-steps allowed).');
          return;
        }
      } else {
        const w = parseFloat(weight);
        if (!weight.trim() || Number.isNaN(w) || w < 0 || w > 1000) {
          setError(`Enter a valid weight in ${weightUnit}.`);
          return;
        }
      }
    }

    if (meta.needsReps) {
      const r = parseInt(reps, 10);
      if (!reps.trim() || Number.isNaN(r) || r <= 0 || r > 500) {
        setError('Enter valid reps (1 – 500).');
        return;
      }
    }

    if (meta.needsTime) {
      const s = parseInt(durationSec, 10);
      if (!durationSec.trim() || Number.isNaN(s) || s <= 0 || s > 86400) {
        setError('Enter valid duration in seconds.');
        return;
      }
    }

    if (meta.needsDistance) {
      const d = parseFloat(distanceM);
      if (!distanceM.trim() || Number.isNaN(d) || d <= 0 || d > 200000) {
        setError('Enter valid distance in meters.');
        return;
      }
    }

    let rpeNum: number | null = null;
    if (rpe.trim()) {
      const val = parseFloat(rpe);
      if (Number.isNaN(val) || val < 1 || val > 10) {
        setError('RPE must be between 1 and 10.');
        return;
      }
      rpeNum = val;
    }

    setSaving(true);
    try {
      await onSaveLog({
        exerciseId: exercise.id,
        trackingType: exercise.trackingType,
        loadMode: meta.needsLoad ? loadMode : null,
        weightGrams:
          meta.needsLoad && loadMode === 'weight'
            ? displayWeightToGrams(parseFloat(weight), weightUnit)
            : null,
        pinNumber: meta.needsLoad && loadMode === 'pin' ? parseFloat(pinNumber) : null,
        displayUnit: meta.needsLoad ? (loadMode === 'pin' ? 'pin' : weightUnit) : null,
        reps: meta.needsReps ? parseInt(reps, 10) : null,
        durationSeconds: meta.needsTime ? parseInt(durationSec, 10) : null,
        distanceMeters: meta.needsDistance ? Math.round(parseFloat(distanceM)) : null,
        rpe: rpeNum,
        notes: notes.trim() || null,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
            <View style={styles.headerCopy}>
              <Text style={styles.kicker}>LOG SET · {meta.label.toUpperCase()}</Text>
              <Text style={styles.title} numberOfLines={2}>
                {exercise.name}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <X size={18} color={colors.inkSecondary} strokeWidth={2.5} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {meta.needsLoad && exercise.isPinLoaded && (
              <View style={styles.modeSwitch}>
                {(
                  [
                    { id: 'weight', label: `WEIGHT (${weightUnit.toUpperCase()})` },
                    { id: 'pin', label: 'PIN #' },
                  ] as const
                ).map((opt) => {
                  const active = loadMode === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setLoadMode(opt.id);
                        setError('');
                      }}
                      style={[styles.modeBtn, active && styles.modeBtnActive]}
                    >
                      <Text style={[styles.modeText, active && styles.modeTextActive]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {meta.needsLoad && loadMode === 'pin' && (
              <View style={styles.pinWrap}>
                <TextField
                  label="Pin Slot"
                  value={pinNumber}
                  onChangeText={(t) => {
                    setPinNumber(cleanDecimal(t));
                    if (error) setError('');
                  }}
                  placeholder="e.g. 6 or 6.5"
                  keyboardType="decimal-pad"
                  unit="PIN"
                  maxLength={5}
                />
                <View style={styles.nudgeRow}>
                  <Pressable onPress={() => nudgePin(-1)} style={styles.nudgeBtn}>
                    <Minus size={14} color={colors.inkPrimary} strokeWidth={2.6} />
                    <Text style={styles.nudgeText}>1</Text>
                  </Pressable>
                  <Pressable onPress={() => nudgePin(0.5)} style={styles.nudgeBtn}>
                    <Plus size={14} color={colors.accentVolt} strokeWidth={2.6} />
                    <Text style={[styles.nudgeText, { color: colors.accentVolt }]}>0.5</Text>
                  </Pressable>
                  <Pressable onPress={() => nudgePin(1)} style={styles.nudgeBtn}>
                    <Plus size={14} color={colors.inkPrimary} strokeWidth={2.6} />
                    <Text style={styles.nudgeText}>1</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {meta.needsLoad && loadMode === 'weight' && (
              <TextField
                label="Weight"
                value={weight}
                onChangeText={(t) => {
                  setWeight(cleanDecimal(t));
                  if (error) setError('');
                }}
                placeholder={units === 'imperial' ? '135' : '60'}
                keyboardType="decimal-pad"
                unit={weightUnit.toUpperCase()}
                maxLength={6}
              />
            )}

            {meta.needsReps && (
              <TextField
                label="Reps"
                value={reps}
                onChangeText={(t) => {
                  setReps(t.replace(/[^0-9]/g, ''));
                  if (error) setError('');
                }}
                placeholder="10"
                keyboardType="number-pad"
                unit="REPS"
                maxLength={4}
              />
            )}

            {meta.needsTime && (
              <TextField
                label="Duration"
                value={durationSec}
                onChangeText={(t) => {
                  setDurationSec(t.replace(/[^0-9]/g, ''));
                  if (error) setError('');
                }}
                placeholder="60"
                keyboardType="number-pad"
                unit="SEC"
                maxLength={5}
              />
            )}

            {meta.needsDistance && (
              <TextField
                label="Distance"
                value={distanceM}
                onChangeText={(t) => {
                  setDistanceM(cleanDecimal(t));
                  if (error) setError('');
                }}
                placeholder="1000"
                keyboardType="decimal-pad"
                unit="M"
                maxLength={7}
              />
            )}

            <View style={styles.optRow}>
              <TextField
                label="RPE"
                optional
                value={rpe}
                onChangeText={(t) => setRpe(cleanDecimal(t))}
                placeholder="8"
                keyboardType="decimal-pad"
                unit="/10"
                maxLength={3}
                containerStyle={styles.rpeField}
              />
              <TextField
                label="Note"
                optional
                value={notes}
                onChangeText={setNotes}
                placeholder="Clean reps"
                maxLength={80}
                containerStyle={styles.noteField}
              />
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </ScrollView>

          <View style={styles.footer}>
            <Button3D label="Save Set" onPress={() => void handleSave()} loading={saving} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: 12,
  },
  headerCopy: {
    flex: 1,
    gap: 3,
  },
  kicker: {
    color: colors.accentVolt,
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
    letterSpacing: 1,
  },
  title: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 22,
    letterSpacing: -0.5,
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
  scroll: {
    flexGrow: 0,
  },
  content: {
    padding: spacing.lg,
    gap: 14,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: colors.accentVolt,
  },
  modeText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 11.5,
    letterSpacing: 0.6,
  },
  modeTextActive: {
    color: colors.accentVoltInk,
  },
  pinWrap: {
    gap: 8,
  },
  nudgeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  nudgeBtn: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  nudgeText: {
    color: colors.inkPrimary,
    fontFamily: fonts.monoBold,
    fontSize: 12.5,
  },
  optRow: {
    flexDirection: 'row',
    gap: 12,
  },
  rpeField: {
    width: 116,
  },
  noteField: {
    flex: 1,
  },
  errorText: {
    color: colors.error,
    fontFamily: fonts.bodySemiBold,
    fontSize: 12.5,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
});
