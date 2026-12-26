import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  Droplets,
  Pencil,
  Plus,
  Trash2,
  Utensils,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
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
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import { gritAlert } from '../../components/GritDialog';
import { GritSpinner } from '../../components/Loaders';
import { getLocalDateString } from '../../domain/exercise';
import type {
  DailyNutritionSummary,
  FoodItem,
  Meal,
  NutritionTrendPoint,
} from '../../domain/nutrition';
import type { UserProfile } from '../../domain/profile';
import {
  addMealItem,
  copyMealsFromDate,
  createMeal,
  getDailyNutrition,
  getNutritionTrend,
  removeMealItem,
  softDeleteMeal,
  updateMeal,
  updateMealItemServings,
} from '../../storage/nutritionRepository';
import type { MealItem } from '../../domain/nutrition';
import {
  addHydrationLog,
  getHydrationForDate,
  listReminders,
} from '../../storage/reminderRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing, springConfigs } from '../../theme/tokens';
import { AddFoodModal } from './AddFoodModal';
import { LogMealModal } from './LogMealModal';

interface FuelScreenProps {
  profile: UserProfile;
  onDataChanged: () => void;
}

const WEEK_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDateLabel(d: Date): string {
  return `${WEEK_SHORT[d.getDay()]}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

export function FuelScreen({ profile, onDataChanged }: FuelScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [tab, setTab] = useState<'log' | 'trends'>('log');
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const [summary, setSummary] = useState<DailyNutritionSummary>({
    localDate: getLocalDateString(),
    meals: [],
    totals: { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  });
  const [waterMl, setWaterMl] = useState(0);
  const [waterGoalOverride, setWaterGoalOverride] = useState<number | null>(null);
  const [trendDays, setTrendDays] = useState<7 | 14>(7);
  const [trends, setTrends] = useState<NutritionTrendPoint[]>([]);

  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);
  const [editingItem, setEditingItem] = useState<MealItem | null>(null);
  const [editServingsStr, setEditServingsStr] = useState('1');
  const [foodPickerTarget, setFoodPickerTarget] = useState<{
    meal: Meal | null;
    readOnly: boolean;
  } | null>(null);

  const dateKey = getLocalDateString(selectedDate);
  const isToday = dateKey === getLocalDateString();
  const { targets } = profile;
  const waterGoalMl = waterGoalOverride ?? targets.hydrationMl;

  const refresh = useCallback(async () => {
    try {
      const [nut, hyd, rems, tr] = await Promise.all([
        getDailyNutrition(dateKey),
        getHydrationForDate(dateKey),
        listReminders(),
        getNutritionTrend(trendDays),
      ]);
      setSummary(nut);
      setWaterMl(hyd.totalMl);
      const wRem = rems.find((r) => r.templateKey === 'water');
      setWaterGoalOverride(wRem?.targetValue ?? null);
      setTrends(tr);
    } finally {
      setLoading(false);
    }
  }, [dateKey, trendDays]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const shiftDate = (delta: number) => {
    void Haptics.selectionAsync();
    const next = new Date(selectedDate);
    next.setDate(selectedDate.getDate() + delta);
    setSelectedDate(next);
  };

  const handleDatePick = (event: DateTimePickerEvent, d?: Date) => {
    if (Platform.OS === 'android') setDatePickerOpen(false);
    if (event.type === 'dismissed' || !d) return;
    void Haptics.selectionAsync();
    setSelectedDate(d);
  };

  const handleCreateOrUpdateMeal = async (input: {
    name: string;
    tag: string | null;
    mealTimeHhmm: string;
    notes: string | null;
  }) => {
    if (editingMeal) {
      await updateMeal(editingMeal.id, input);
    } else {
      await createMeal({ localDate: dateKey, ...input });
    }
    setEditingMeal(null);
    await refresh();
    onDataChanged();
  };

  const handleCopyYesterday = async () => {
    const prev = new Date(selectedDate);
    prev.setDate(selectedDate.getDate() - 1);
    const prevKey = getLocalDateString(prev);
    const copied = await copyMealsFromDate(prevKey, dateKey);
    if (copied === 0) {
      gritAlert('Nothing to copy', 'No meals were logged on the previous day.');
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await refresh();
    onDataChanged();
  };

  const handleSaveItemServings = async () => {
    if (!editingItem) return;
    const mult = Math.max(0.1, parseFloat(editServingsStr) || editingItem.servings);
    await updateMealItemServings(editingItem.id, mult);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEditingItem(null);
    await refresh();
    onDataChanged();
  };

  const handleAddFood = async (food: FoodItem, servings: number) => {
    if (!foodPickerTarget?.meal) return;
    await addMealItem({ mealId: foodPickerTarget.meal.id, food, servings });
    await refresh();
    onDataChanged();
  };

  const handleRemoveItem = async (itemId: string) => {
    void Haptics.selectionAsync();
    await removeMealItem(itemId);
    await refresh();
    onDataChanged();
  };

  const handleDeleteMeal = (meal: Meal) => {
    gritAlert('Delete Meal?', `Remove "${meal.name}" and its food items?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await softDeleteMeal(meal.id);
          await refresh();
          onDataChanged();
        },
      },
    ]);
  };

  const handleQuickWater = async (ml: number) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await addHydrationLog(ml, dateKey);
    await refresh();
    onDataChanged();
  };

  const remainCal = Math.max(0, targets.dailyCalories - summary.totals.calories);

  return (
    <View style={styles.root}>
      {/* Sub-tabs: Daily Log | Trends */}
      <View style={styles.topControls}>
        <View style={styles.segRow}>
          {(['log', 'trends'] as const).map((t) => {
            const active = tab === t;
            return (
              <Pressable
                key={t}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setTab(t);
                }}
                style={[styles.segBtn, active && styles.segBtnActive]}
              >
                <Text style={[styles.segText, active && styles.segTextActive]}>
                  {t === 'log' ? 'Daily Log' : 'Trends'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => setFoodPickerTarget({ meal: null, readOnly: true })}
          style={styles.libBtn}
          accessibilityLabel="Open Food Library"
        >
          <BookOpen size={15} color={palette.inkPrimary} strokeWidth={2.2} />
        </Pressable>
        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setMealModalOpen(true);
          }}
          style={styles.addBtn}
          accessibilityLabel="Log meal"
        >
          <Plus size={18} color={palette.accentInk} strokeWidth={2.6} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {tab === 'log' ? (
          <>
            {/* Minimalist Date Switcher Bar */}
            <View style={styles.dateBar}>
              <Pressable onPress={() => shiftDate(-1)} style={styles.dateNavBtn}>
                <ChevronLeft size={16} color={palette.inkSecondary} />
              </Pressable>
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setDatePickerOpen(true);
                }}
                style={styles.dateCenter}
              >
                <Calendar size={14} color={palette.accent} strokeWidth={2.2} />
                <Text style={styles.dateText}>{formatDateLabel(selectedDate)}</Text>
              </Pressable>
              <Pressable
                onPress={() => shiftDate(1)}
                disabled={isToday}
                style={[styles.dateNavBtn, isToday && { opacity: 0.3 }]}
              >
                <ChevronRight size={16} color={palette.inkSecondary} />
              </Pressable>
              {!isToday && (
                <Pressable
                  onPress={() => setSelectedDate(new Date())}
                  style={styles.todayChip}
                >
                  <Text style={styles.todayChipText}>Today</Text>
                </Pressable>
              )}
            </View>

            {datePickerOpen && Platform.OS === 'android' && (
              <DateTimePicker
                value={selectedDate}
                mode="date"
                display="default"
                maximumDate={new Date()}
                themeVariant={palette.isDark ? 'dark' : 'light'}
                positiveButton={{ label: 'OK', textColor: palette.accent }}
                negativeButton={{ label: 'Cancel', textColor: palette.inkSecondary }}
                onChange={handleDatePick}
              />
            )}

            {datePickerOpen && Platform.OS === 'ios' && (
              <View
                style={{
                  backgroundColor: palette.bgSurface,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: palette.borderSubtle,
                  overflow: 'hidden',
                }}
              >
                <DateTimePicker
                  value={selectedDate}
                  mode="date"
                  display="spinner"
                  maximumDate={new Date()}
                  themeVariant={palette.isDark ? 'dark' : 'light'}
                  onChange={handleDatePick}
                />
                <Pressable
                  onPress={() => setDatePickerOpen(false)}
                  style={{
                    paddingVertical: 10,
                    alignItems: 'center',
                    borderTopWidth: 1,
                    borderTopColor: palette.borderSubtle,
                  }}
                >
                  <Text
                    style={{
                      color: palette.accent,
                      fontFamily: fonts.displayBold,
                      fontSize: 14,
                    }}
                  >
                    Done
                  </Text>
                </Pressable>
              </View>
            )}

            {/* 2x2 Daily Nutrition Summary */}
            <Animated.View entering={FadeInDown.duration(220)} style={styles.summaryCard}>
              <View style={styles.summaryHead}>
                <Text style={styles.summaryTitle}>Daily Summary</Text>
                <Text style={styles.summaryRemain}>
                  {summary.totals.calories > targets.dailyCalories
                    ? `+${summary.totals.calories - targets.dailyCalories} over`
                    : `${remainCal} kcal left`}
                </Text>
              </View>

              <View style={styles.macroGrid}>
                <MacroTile
                  label="Calories"
                  value={summary.totals.calories}
                  target={targets.dailyCalories}
                  unit=""
                  shade={1}
                />
                <MacroTile
                  label="Protein"
                  value={summary.totals.proteinG}
                  target={targets.proteinGrams}
                  unit="g"
                  shade={0.8}
                />
                <MacroTile
                  label="Carbs"
                  value={summary.totals.carbsG}
                  target={targets.carbsGrams}
                  unit="g"
                  shade={0.55}
                />
                <MacroTile
                  label="Fat"
                  value={summary.totals.fatG}
                  target={targets.fatGrams}
                  unit="g"
                  shade={0.35}
                />
              </View>

              {/* Synced Water Strip */}
              <View style={styles.waterRow}>
                <View style={styles.waterInfo}>
                  <Droplets size={14} color={palette.accent} strokeWidth={2.2} />
                  <Text style={styles.waterText}>
                    {waterMl} / {waterGoalMl} ml
                  </Text>
                </View>
                <View style={styles.waterBtns}>
                  <Pressable onPress={() => void handleQuickWater(250)} style={styles.waterPill}>
                    <Text style={styles.waterPillText}>+250</Text>
                  </Pressable>
                  <Pressable onPress={() => void handleQuickWater(500)} style={styles.waterPill}>
                    <Text style={styles.waterPillText}>+500</Text>
                  </Pressable>
                </View>
              </View>
            </Animated.View>

            {/* Meals List */}
            <View style={styles.mealsHead}>
              <Text style={styles.sectionLabel}>
                MEALS ({summary.meals.length})
              </Text>
              <View style={styles.mealsHeadBtns}>
                <Pressable
                  onPress={() => void handleCopyYesterday()}
                  style={styles.inlineGhostBtn}
                  accessibilityLabel="Copy meals from previous day"
                >
                  <Copy size={12} color={palette.inkSecondary} strokeWidth={2.2} />
                  <Text style={styles.inlineGhostText}>Copy Prev</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setEditingMeal(null);
                    setMealModalOpen(true);
                  }}
                  style={styles.inlineAddBtn}
                >
                  <Plus size={13} color={palette.accent} strokeWidth={2.4} />
                  <Text style={styles.inlineAddText}>Add Meal</Text>
                </Pressable>
              </View>
            </View>

            {loading ? (
              <View style={{ paddingVertical: 48, alignItems: 'center', justifyContent: 'center' }}>
                <GritSpinner size={50} />
              </View>
            ) : summary.meals.length === 0 ? (
              <View style={styles.emptyCard}>
                <Utensils size={24} color={palette.inkMuted} strokeWidth={1.9} />
                <Text style={styles.emptyTitle}>No meals logged</Text>
                <Text style={styles.emptySub}>
                  Tap + to add breakfast, lunch, shake, or dinner.
                </Text>
              </View>
            ) : (
              summary.meals.map((meal) => (
                <View key={meal.id} style={styles.mealCard}>
                  <View style={styles.mealHead}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={styles.mealTitleRow}>
                        <Text style={styles.mealName} numberOfLines={1}>
                          {meal.name}
                        </Text>
                        {meal.tag && (
                          <View style={styles.tagPill}>
                            <Text style={styles.tagText}>{meal.tag}</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.mealMeta}>
                        {meal.mealTimeHhmm} · {meal.totals.calories} kcal · P {meal.totals.proteinG}g · C {meal.totals.carbsG}g · F {meal.totals.fatG}g
                      </Text>
                    </View>
                    <View style={styles.mealActions}>
                      <Pressable
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setEditingMeal(meal);
                          setMealModalOpen(true);
                        }}
                        hitSlop={8}
                        accessibilityLabel="Edit meal"
                      >
                        <Pencil size={13} color={palette.inkSecondary} />
                      </Pressable>
                      <Pressable onPress={() => handleDeleteMeal(meal)} hitSlop={8}>
                        <Trash2 size={14} color={palette.inkMuted} />
                      </Pressable>
                    </View>
                  </View>

                  {meal.items.length > 0 && (
                    <View style={styles.itemsList}>
                      {meal.items.map((it) => (
                        <View key={it.id} style={styles.itemRow}>
                          <Pressable
                            style={{ flex: 1, gap: 1 }}
                            onPress={() => {
                              void Haptics.selectionAsync();
                              setEditServingsStr(String(it.servings));
                              setEditingItem(it);
                            }}
                          >
                            <Text style={styles.itemName} numberOfLines={1}>
                              {it.name}
                            </Text>
                            <Text style={styles.itemMeta}>
                              {it.servings}× {it.servingLabel} · P {it.proteinG}g · C {it.carbsG}g · F {it.fatG}g
                            </Text>
                          </Pressable>
                          <Text style={styles.itemCal}>{it.calories}</Text>
                          <Pressable
                            onPress={() => void handleRemoveItem(it.id)}
                            hitSlop={8}
                          >
                            <X size={13} color={palette.inkMuted} />
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  )}

                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setFoodPickerTarget({ meal, readOnly: false });
                    }}
                    style={styles.addFoodRow}
                  >
                    <Plus size={14} color={palette.accent} strokeWidth={2.4} />
                    <Text style={styles.addFoodText}>Add Food</Text>
                  </Pressable>
                </View>
              ))
            )}
          </>
        ) : (
          <NutritionTrendsCard
            points={trends}
            days={trendDays}
            targetCalories={targets.dailyCalories}
            onChangeDays={setTrendDays}
          />
        )}
      </ScrollView>

      <LogMealModal
        visible={mealModalOpen}
        editingMeal={editingMeal}
        onClose={() => {
          setMealModalOpen(false);
          setEditingMeal(null);
        }}
        onCreate={handleCreateOrUpdateMeal}
      />

      <AddFoodModal
        visible={Boolean(foodPickerTarget)}
        mealName={foodPickerTarget?.meal?.name}
        readOnlyLibrary={foodPickerTarget?.readOnly ?? false}
        onClose={() => setFoodPickerTarget(null)}
        onPick={handleAddFood}
      />

      {/* Inline Food Quantity Editor Sheet */}
      <Modal
        visible={Boolean(editingItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingItem(null)}
      >
        <Pressable style={styles.qtyBackdrop} onPress={() => setEditingItem(null)}>
          <Pressable style={styles.qtySheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.qtyHead}>
              <Text style={styles.qtyTitle} numberOfLines={1}>
                {editingItem?.name}
              </Text>
              <Pressable onPress={() => setEditingItem(null)} hitSlop={8}>
                <X size={17} color={palette.inkSecondary} />
              </Pressable>
            </View>
            <Text style={styles.qtySub}>
              Serving: {editingItem?.servingLabel}
            </Text>
            <View style={styles.qtyPresets}>
              {['0.5', '1', '1.5', '2', '3'].map((p) => {
                const active = editServingsStr === p;
                return (
                  <Pressable
                    key={p}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setEditServingsStr(p);
                    }}
                    style={[styles.qtyChip, active && styles.qtyChipActive]}
                  >
                    <Text style={[styles.qtyChipText, active && styles.qtyChipTextActive]}>
                      {p}×
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={editServingsStr}
              onChangeText={(v) => setEditServingsStr(v.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="1"
              placeholderTextColor={palette.inkMuted}
              style={styles.qtyInput}
            />
            <Pressable
              onPress={() => void handleSaveItemServings()}
              style={styles.qtySaveBtn}
            >
              <Text style={styles.qtySaveText}>Update Servings</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function MacroTile({
  label,
  value,
  target,
  unit,
  shade,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  shade: number;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;

  return (
    <View style={styles.macroTile}>
      <View style={styles.macroTileTop}>
        <Text style={styles.macroTileLbl}>{label}</Text>
        <Text style={styles.macroTilePct}>{pct}%</Text>
      </View>
      <Text style={styles.macroTileVal}>
        {value}
        <Text style={styles.macroTileTarget}>
          {unit} / {target}
          {unit}
        </Text>
      </Text>
      <View style={styles.macroTrack}>
        <View
          style={[
            styles.macroFill,
            {
              width: `${pct}%`,
              backgroundColor: withAlpha(palette.accent, shade),
            },
          ]}
        />
      </View>
    </View>
  );
}

function NutritionTrendsCard({
  points,
  days,
  targetCalories,
  onChangeDays,
}: {
  points: NutritionTrendPoint[];
  days: 7 | 14;
  targetCalories: number;
  onChangeDays: (d: 7 | 14) => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const logged = points.filter((p) => p.calories > 0);
  const avgCal =
    logged.length > 0
      ? Math.round(logged.reduce((a, p) => a + p.calories, 0) / logged.length)
      : 0;
  const avgPro =
    logged.length > 0
      ? Math.round(logged.reduce((a, p) => a + p.proteinG, 0) / logged.length)
      : 0;
  const maxVal = Math.max(targetCalories, ...points.map((p) => p.calories), 1000);

  return (
    <View style={styles.summaryCard}>
      <View style={styles.summaryHead}>
        <Text style={styles.summaryTitle}>Calorie Trend</Text>
        <View style={styles.trendRangeRow}>
          {([7, 14] as const).map((d) => (
            <Pressable
              key={d}
              onPress={() => {
                void Haptics.selectionAsync();
                onChangeDays(d);
              }}
              style={[styles.rangeChip, days === d && styles.rangeChipActive]}
            >
              <Text style={[styles.rangeChipText, days === d && styles.rangeChipTextActive]}>
                {d}D
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.avgRow}>
        <View style={styles.avgTile}>
          <Text style={styles.avgLbl}>AVG CALORIES</Text>
          <Text style={styles.avgVal}>{avgCal} kcal</Text>
        </View>
        <View style={styles.avgTile}>
          <Text style={styles.avgLbl}>AVG PROTEIN</Text>
          <Text style={styles.avgVal}>{avgPro} g</Text>
        </View>
      </View>

      <View style={styles.chartRow}>
        {points.map((pt, idx) => (
          <TrendBar
            key={pt.localDate}
            label={pt.label}
            value={pt.calories}
            maxVal={maxVal}
            index={idx}
            accent={palette.accent}
          />
        ))}
      </View>
      <Text style={styles.trendNote}>
        Target baseline: {targetCalories.toLocaleString()} kcal · {logged.length}/{days} days logged
      </Text>
    </View>
  );
}

function TrendBar({
  label,
  value,
  maxVal,
  index,
  accent,
}: {
  label: string;
  value: number;
  maxVal: number;
  index: number;
  accent: string;
}) {
  const styles = useThemedStyles(makeStyles);
  const targetH = value > 0 ? Math.max(8, (value / maxVal) * 110) : 3;
  const h = useSharedValue(3);

  useEffect(() => {
    h.value = withDelay(index * 30, withSpring(targetH, springConfigs.glide));
  }, [targetH, index, h]);

  const anim = useAnimatedStyle(() => ({ height: h.value }));

  return (
    <View style={styles.trendCol}>
      <Animated.View
        style={[
          styles.trendBar,
          anim,
          { backgroundColor: value > 0 ? accent : withAlpha(accent, 0.14) },
        ]}
      />
      <Text style={styles.trendLbl}>{label}</Text>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.bgCanvas,
    },
    topControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: spacing.lg,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    segRow: {
      flex: 1,
      flexDirection: 'row',
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.pill,
      padding: 3,
      gap: 3,
    },
    segBtn: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: radius.pill,
      alignItems: 'center',
    },
    segBtnActive: {
      backgroundColor: colors.accent,
    },
    segText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
    segTextActive: {
      color: colors.accentInk,
    },
    libBtn: {
      width: 36,
      height: 36,
      borderRadius: radius.md,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addBtn: {
      width: 36,
      height: 36,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scroll: {
      padding: spacing.lg,
      paddingBottom: 42,
      gap: 13,
    },
    dateBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    dateNavBtn: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dateCenter: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    dateText: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoMedium,
      fontSize: 12.5,
    },
    todayChip: {
      paddingHorizontal: 10,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: withAlpha(colors.accent, 0.14),
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.4),
      alignItems: 'center',
      justifyContent: 'center',
    },
    todayChipText: {
      color: colors.accent,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    summaryCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 15,
      gap: 12,
    },
    summaryHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    summaryTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
    },
    summaryRemain: {
      color: colors.accent,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
      fontVariant: ['tabular-nums'],
    },
    macroGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    macroTile: {
      width: '48.5%',
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 11,
      gap: 6,
    },
    macroTileTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    macroTileLbl: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
    },
    macroTilePct: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    macroTileVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
      fontVariant: ['tabular-nums'],
    },
    macroTileTarget: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    macroTrack: {
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.bgSurface,
      overflow: 'hidden',
    },
    macroFill: {
      height: 5,
      borderRadius: 3,
    },
    waterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    waterInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    waterText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
      fontVariant: ['tabular-nums'],
    },
    waterBtns: {
      flexDirection: 'row',
      gap: 6,
    },
    waterPill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    waterPillText: {
      color: colors.accent,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    mealsHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 2,
    },
    sectionLabel: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10.5,
      letterSpacing: 0.7,
    },
    mealsHeadBtns: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    inlineGhostBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    inlineGhostText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 11.5,
    },
    mealActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingTop: 2,
    },
    qtyBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.68)',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
    },
    qtySheet: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      borderRadius: radius.lg,
      padding: 16,
      gap: 12,
    },
    qtyHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    qtyTitle: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
    },
    qtySub: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    qtyPresets: {
      flexDirection: 'row',
      gap: 6,
    },
    qtyChip: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.bgElevated,
      alignItems: 'center',
    },
    qtyChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    qtyChipText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
    },
    qtyChipTextActive: {
      color: colors.accentInk,
    },
    qtyInput: {
      minHeight: 42,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      color: colors.inkPrimary,
      fontFamily: fonts.monoMedium,
      fontSize: 14,
      textAlign: 'center',
    },
    qtySaveBtn: {
      backgroundColor: colors.accent,
      borderRadius: radius.md,
      paddingVertical: 11,
      alignItems: 'center',
    },
    qtySaveText: {
      color: colors.accentInk,
      fontFamily: fonts.displayBold,
      fontSize: 14,
    },
    inlineAddBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    inlineAddText: {
      color: colors.accent,
      fontFamily: fonts.bodyMedium,
      fontSize: 12,
    },
    emptyCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      paddingVertical: 28,
      paddingHorizontal: 20,
      alignItems: 'center',
      gap: 6,
    },
    emptyTitle: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15.5,
    },
    emptySub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
      textAlign: 'center',
    },
    mealCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: 14,
      gap: 10,
    },
    mealHead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 10,
    },
    mealTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    mealName: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
    },
    tagPill: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: radius.pill,
      backgroundColor: withAlpha(colors.accent, 0.14),
    },
    tagText: {
      color: colors.accent,
      fontFamily: fonts.monoMedium,
      fontSize: 9.5,
    },
    mealMeta: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
      fontVariant: ['tabular-nums'],
    },
    itemsList: {
      gap: 6,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    itemName: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13,
    },
    itemMeta: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10,
    },
    itemCal: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
      fontVariant: ['tabular-nums'],
    },
    addFoodRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 9,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    addFoodText: {
      color: colors.accent,
      fontFamily: fonts.bodyMedium,
      fontSize: 12.5,
    },
    trendRangeRow: {
      flexDirection: 'row',
      gap: 5,
    },
    rangeChip: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: radius.pill,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    rangeChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    rangeChipText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    rangeChipTextActive: {
      color: colors.accentInk,
    },
    avgRow: {
      flexDirection: 'row',
      gap: 8,
    },
    avgTile: {
      flex: 1,
      backgroundColor: colors.bgElevated,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      padding: 11,
      gap: 2,
    },
    avgLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 9.5,
    },
    avgVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 17,
      fontVariant: ['tabular-nums'],
    },
    chartRow: {
      height: 132,
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      paddingTop: 8,
      gap: 4,
    },
    trendCol: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 5,
      height: '100%',
    },
    trendBar: {
      width: '65%',
      maxWidth: 16,
      borderRadius: 4,
    },
    trendLbl: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 9.5,
    },
    trendNote: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
      textAlign: 'center',
    },
  });
