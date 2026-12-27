import * as Haptics from 'expo-haptics';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../theme/ThemeContext';
import { fonts, radius, spacing } from '../theme/tokens';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

interface GritDateTimePickerModalProps {
  visible: boolean;
  mode: 'date' | 'time';
  value: Date;
  title?: string;
  maximumDate?: Date;
  onConfirm: (next: Date) => void;
  onCancel: () => void;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function GritDateTimePickerModal({
  visible,
  mode,
  value,
  title,
  maximumDate,
  onConfirm,
  onCancel,
}: GritDateTimePickerModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  // Date state
  const [draftDate, setDraftDate] = useState<Date>(() => new Date(value));
  const [viewYear, setViewYear] = useState<number>(value.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(value.getMonth());

  // Time state (12-hour UX, converted back to 24h Date on confirm)
  const [hour12, setHour12] = useState<number>(() => {
    const h = value.getHours() % 12;
    return h === 0 ? 12 : h;
  });
  const [minute, setMinute] = useState<number>(value.getMinutes());
  const [isPm, setIsPm] = useState<boolean>(value.getHours() >= 12);

  useEffect(() => {
    if (!visible) return;
    setDraftDate(new Date(value));
    setViewYear(value.getFullYear());
    setViewMonth(value.getMonth());
    const h = value.getHours();
    setHour12(h % 12 === 0 ? 12 : h % 12);
    setMinute(value.getMinutes());
    setIsPm(h >= 12);
  }, [visible, value]);

  const today = useMemo(() => startOfDay(new Date()), []);
  const maxDay = useMemo(
    () => (maximumDate ? startOfDay(maximumDate) : null),
    [maximumDate],
  );

  const weeks = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const flat: (Date | null)[] = [];
    for (let i = 0; i < startWeekday; i++) flat.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      flat.push(new Date(viewYear, viewMonth, d));
    }
    while (flat.length % 7 !== 0) flat.push(null);
    const rows: (Date | null)[][] = [];
    for (let i = 0; i < flat.length; i += 7) {
      rows.push(flat.slice(i, i + 7));
    }
    return rows;
  }, [viewYear, viewMonth]);

  const canGoNextMonth = useMemo(() => {
    if (!maxDay) return true;
    const nextFirst = new Date(viewYear, viewMonth + 1, 1);
    return nextFirst <= maxDay;
  }, [viewYear, viewMonth, maxDay]);

  const goPrevMonth = () => {
    void Haptics.selectionAsync();
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (!canGoNextMonth) return;
    void Haptics.selectionAsync();
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleConfirm = () => {
    void Haptics.selectionAsync();
    if (mode === 'date') {
      const next = new Date(value);
      next.setFullYear(draftDate.getFullYear(), draftDate.getMonth(), draftDate.getDate());
      onConfirm(next);
      return;
    }
    const next = new Date(value);
    let h24 = hour12 % 12;
    if (isPm) h24 += 12;
    next.setHours(h24, minute, 0, 0);
    onConfirm(next);
  };

  const headerLabel =
    title ?? (mode === 'date' ? 'Select Date' : 'Select Time');

  const formattedSelectedDate = `${MONTH_NAMES[draftDate.getMonth()].slice(0, 3)} ${draftDate.getDate()}, ${draftDate.getFullYear()}`;
  const formattedSelectedTime = `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${isPm ? 'PM' : 'AM'}`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.dialog} onPress={(e) => e.stopPropagation()}>
          {/* Top Accent-Themed Header */}
          <View style={styles.header}>
            <View style={{ gap: 2 }}>
              <Text style={styles.eyebrow}>{headerLabel.toUpperCase()}</Text>
              <Text style={styles.heroValue}>
                {mode === 'date' ? formattedSelectedDate : formattedSelectedTime}
              </Text>
            </View>
            <Pressable
              onPress={onCancel}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityLabel="Close picker"
            >
              <X size={16} color={palette.inkSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          {mode === 'date' ? (
            <View style={styles.body}>
              {/* Month Navigator */}
              <View style={styles.monthRow}>
                <Pressable onPress={goPrevMonth} style={styles.navBtn} hitSlop={8}>
                  <ChevronLeft size={18} color={palette.inkPrimary} strokeWidth={2.3} />
                </Pressable>
                <Text style={styles.monthTitle}>
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </Text>
                <Pressable
                  disabled={!canGoNextMonth}
                  onPress={goNextMonth}
                  style={[styles.navBtn, !canGoNextMonth && { opacity: 0.3 }]}
                  hitSlop={8}
                >
                  <ChevronRight size={18} color={palette.inkPrimary} strokeWidth={2.3} />
                </Pressable>
              </View>

              {/* Weekday Headers */}
              <View style={styles.weekRow}>
                {WEEKDAYS.map((wd, idx) => (
                  <Text key={`${wd}-${idx}`} style={styles.weekLbl}>
                    {wd}
                  </Text>
                ))}
              </View>

              {/* Calendar Grid — explicit 7-column rows (never wraps on Android sub-pixels) */}
              <View style={styles.calGrid}>
                {weeks.map((week, wIdx) => (
                  <View key={`wk-${wIdx}`} style={styles.calRow}>
                    {week.map((cell, dIdx) => {
                      if (!cell) {
                        return <View key={`blank-${wIdx}-${dIdx}`} style={styles.daySlot} />;
                      }
                      const disabled = Boolean(maxDay && cell > maxDay);
                      const selected = isSameDay(cell, draftDate);
                      const isToday = isSameDay(cell, today);

                      return (
                        <Pressable
                          key={cell.toISOString()}
                          disabled={disabled}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setDraftDate(cell);
                          }}
                          style={styles.daySlot}
                        >
                          <View
                            style={[
                              styles.dayCircle,
                              isToday && !selected && {
                                borderWidth: 1.5,
                                borderColor: withAlpha(palette.accent, 0.65),
                              },
                              selected && { backgroundColor: palette.accent },
                              disabled && { opacity: 0.28 },
                            ]}
                          >
                            <Text
                              style={[
                                styles.dayText,
                                isToday && !selected && { color: palette.accent },
                                selected && {
                                  color: palette.accentInk,
                                  fontFamily: fonts.monoBold,
                                },
                              ]}
                            >
                              {cell.getDate()}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>

              {/* Quick Today pill */}
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  const t = new Date();
                  setDraftDate(t);
                  setViewYear(t.getFullYear());
                  setViewMonth(t.getMonth());
                }}
                style={styles.quickPill}
              >
                <Text style={styles.quickPillText}>Jump to Today</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.body}>
              {/* 12-Hour Time Columns */}
              <View style={styles.timeGrid}>
                <TimeColumn
                  label="HOUR"
                  display={String(hour12).padStart(2, '0')}
                  onInc={() => {
                    void Haptics.selectionAsync();
                    setHour12((h) => (h === 12 ? 1 : h + 1));
                  }}
                  onDec={() => {
                    void Haptics.selectionAsync();
                    setHour12((h) => (h === 1 ? 12 : h - 1));
                  }}
                />

                <Text style={styles.colon}>:</Text>

                <TimeColumn
                  label="MIN"
                  display={String(minute).padStart(2, '0')}
                  onInc={() => {
                    void Haptics.selectionAsync();
                    setMinute((m) => (m + 1) % 60);
                  }}
                  onDec={() => {
                    void Haptics.selectionAsync();
                    setMinute((m) => (m + 59) % 60);
                  }}
                />

                <View style={styles.ampmCol}>
                  {(['AM', 'PM'] as const).map((period) => {
                    const active = period === 'PM' ? isPm : !isPm;
                    return (
                      <Pressable
                        key={period}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setIsPm(period === 'PM');
                        }}
                        style={[
                          styles.ampmBtn,
                          active && {
                            backgroundColor: palette.accent,
                            borderColor: palette.accent,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.ampmText,
                            active && { color: palette.accentInk },
                          ]}
                        >
                          {period}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Quick Minute Snap Chips */}
              <View style={styles.minChips}>
                {[0, 15, 30, 45].map((m) => {
                  const active = minute === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setMinute(m);
                      }}
                      style={[
                        styles.minChip,
                        active && {
                          backgroundColor: withAlpha(palette.accent, 0.16),
                          borderColor: palette.accent,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.minChipText,
                          active && { color: palette.accent },
                        ]}
                      >
                        :{String(m).padStart(2, '0')}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    const n = new Date();
                    const h = n.getHours();
                    setHour12(h % 12 === 0 ? 12 : h % 12);
                    setMinute(n.getMinutes());
                    setIsPm(h >= 12);
                  }}
                  style={styles.minChip}
                >
                  <Text style={styles.minChipText}>Now</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Footer Buttons */}
          <View style={styles.footer}>
            <Pressable onPress={onCancel} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleConfirm} style={styles.confirmBtn}>
              <Text style={styles.confirmText}>OK</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function TimeColumn({
  label,
  display,
  onInc,
  onDec,
}: {
  label: string;
  display: string;
  onInc: () => void;
  onDec: () => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.timeCol}>
      <Text style={styles.timeColLbl}>{label}</Text>
      <Pressable onPress={onInc} style={styles.stepArrow} hitSlop={6}>
        <ChevronRight
          size={16}
          color={palette.inkSecondary}
          strokeWidth={2.4}
          style={{ transform: [{ rotate: '-90deg' }] }}
        />
      </Pressable>
      <View style={styles.timeValBox}>
        <Text style={styles.timeVal}>{display}</Text>
      </View>
      <Pressable onPress={onDec} style={styles.stepArrow} hitSlop={6}>
        <ChevronRight
          size={16}
          color={palette.inkSecondary}
          strokeWidth={2.4}
          style={{ transform: [{ rotate: '90deg' }] }}
        />
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.72)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    dialog: {
      width: '100%',
      maxWidth: 348,
      backgroundColor: colors.bgSurface,
      borderRadius: radius.xl,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 14,
      backgroundColor: colors.bgElevated,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    eyebrow: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 1,
      includeFontPadding: false,
    },
    heroValue: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 22,
      fontVariant: ['tabular-nums'],
      lineHeight: 28,
      includeFontPadding: false,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 10,
      gap: 10,
    },
    monthRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    navBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15,
    },
    weekRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    weekLbl: {
      flex: 1,
      textAlign: 'center',
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      includeFontPadding: false,
    },
    calGrid: {
      gap: 4,
    },
    calRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    daySlot: {
      flex: 1,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayText: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoMedium,
      fontSize: 13,
      fontVariant: ['tabular-nums'],
      textAlign: 'center',
      includeFontPadding: false,
    },
    quickPill: {
      alignSelf: 'center',
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    quickPillText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    timeGrid: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      paddingVertical: 4,
    },
    timeCol: {
      alignItems: 'center',
      gap: 6,
    },
    timeColLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
      letterSpacing: 0.8,
    },
    stepArrow: {
      width: 58,
      height: 30,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    timeValBox: {
      width: 68,
      height: 54,
      borderRadius: radius.md,
      backgroundColor: colors.bgCanvas,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    timeVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 26,
      fontVariant: ['tabular-nums'],
      includeFontPadding: false,
    },
    colon: {
      color: colors.accent,
      fontFamily: fonts.displayBold,
      fontSize: 28,
      marginTop: 14,
    },
    ampmCol: {
      gap: 8,
      marginTop: 16,
      marginLeft: 2,
    },
    ampmBtn: {
      width: 52,
      height: 38,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ampmText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 12,
    },
    minChips: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 6,
      paddingTop: 2,
    },
    minChip: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    minChipText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    cancelBtn: {
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: radius.sm,
    },
    cancelText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 13.5,
    },
    confirmBtn: {
      paddingHorizontal: 22,
      paddingVertical: 9,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
    },
    confirmText: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 13.5,
    },
  });
