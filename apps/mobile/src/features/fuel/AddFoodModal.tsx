import * as Haptics from 'expo-haptics';
import { ArrowLeft, Pencil, Plus, Search, Trash2, X } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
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
import { roundMacro, type FoodItem } from '../../domain/nutrition';
import {
  listFoods,
  listRecentFoods,
  saveCustomFood,
  softDeleteFood,
  updateFood,
} from '../../storage/nutritionRepository';
import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

interface AddFoodModalProps {
  visible: boolean;
  mealName?: string;
  readOnlyLibrary?: boolean;
  onClose: () => void;
  onPick?: (food: FoodItem, servings: number) => Promise<void>;
}

const SERVING_PRESETS = ['0.5', '1', '1.5', '2', '3'];

export function AddFoodModal({
  visible,
  mealName,
  readOnlyLibrary = false,
  onClose,
  onPick,
}: AddFoodModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [query, setQuery] = useState('');
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [recentFoods, setRecentFoods] = useState<FoodItem[]>([]);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);
  const [servingsStr, setServingsStr] = useState('1');
  const [creating, setCreating] = useState(false);

  // Custom food form
  const [fName, setFName] = useState('');
  const [fServing, setFServing] = useState('100g');
  const [fCal, setFCal] = useState('');
  const [fPro, setFPro] = useState('');
  const [fCarb, setFCarb] = useState('');
  const [fFat, setFFat] = useState('');
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async (q = query) => {
    const [list, recents] = await Promise.all([listFoods(q), listRecentFoods(6)]);
    setFoods(list);
    setRecentFoods(recents);
  }, [query]);

  useEffect(() => {
    if (!visible) return;
    setSelectedFood(null);
    setEditingFoodId(null);
    setCreating(false);
    setServingsStr('1');
    void refresh('');
    setQuery('');
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => {
      void refresh(query);
    }, 100);
    return () => clearTimeout(t);
  }, [query, visible, refresh]);

  const openEditCustom = (item: FoodItem) => {
    void Haptics.selectionAsync();
    setEditingFoodId(item.id);
    setFName(item.name);
    setFServing(item.servingLabel);
    setFCal(String(item.calories));
    setFPro(String(item.proteinG));
    setFCarb(String(item.carbsG));
    setFFat(String(item.fatG));
    setCreating(true);
  };

  const handleSaveCustom = async () => {
    if (!fName.trim()) {
      gritAlert('Food Name Required', 'Enter a name for this food item.');
      return;
    }
    const cal = parseFloat(fCal) || 0;
    const pro = parseFloat(fPro) || 0;
    const carb = parseFloat(fCarb) || 0;
    const fat = parseFloat(fFat) || 0;
    setSaving(true);
    try {
      const payload = {
        name: fName,
        servingLabel: fServing,
        calories: cal,
        proteinG: pro,
        carbsG: carb,
        fatG: fat,
      };
      const saved = editingFoodId
        ? await updateFood(editingFoodId, payload)
        : await saveCustomFood(payload);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setFName('');
      setFServing('100g');
      setFCal('');
      setFPro('');
      setFCarb('');
      setFFat('');
      setEditingFoodId(null);
      setCreating(false);
      await refresh(query);
      if (!readOnlyLibrary) setSelectedFood(saved);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAdd = async () => {
    if (!selectedFood || !onPick) return;
    const mult = Math.max(0.1, parseFloat(servingsStr) || 1);
    setSaving(true);
    try {
      await onPick(selectedFood, mult);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustom = (item: FoodItem) => {
    gritAlert('Delete Custom Food?', `Remove "${item.name}" from your library?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await softDeleteFood(item.id);
          await refresh(query);
        },
      },
    ]);
  };

  const mult = Math.max(0.1, parseFloat(servingsStr) || 1);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.header}>
          {creating || selectedFood ? (
            <Pressable
              onPress={() => {
                setCreating(false);
                setEditingFoodId(null);
                setSelectedFood(null);
              }}
              style={styles.iconBtn}
            >
              <ArrowLeft size={18} color={palette.inkPrimary} strokeWidth={2.3} />
            </Pressable>
          ) : null}
          <Text style={styles.headerTitle} numberOfLines={1}>
            {creating
              ? editingFoodId
                ? 'Edit Custom Food'
                : 'New Custom Food'
              : selectedFood
                ? selectedFood.name
                : readOnlyLibrary
                  ? 'Food Library'
                  : mealName
                    ? `Add to ${mealName}`
                    : 'Add Food'}
          </Text>
          {!creating && !selectedFood && (
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                setCreating(true);
              }}
              style={styles.addBtn}
            >
              <Plus size={16} color={palette.accentInk} strokeWidth={2.6} />
            </Pressable>
          )}
          <Pressable onPress={onClose} style={styles.iconBtn}>
            <X size={18} color={palette.inkSecondary} strokeWidth={2.4} />
          </Pressable>
        </View>

        {creating ? (
          <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">
              <View style={styles.field}>
                <Text style={styles.label}>FOOD NAME</Text>
                <TextInput
                  value={fName}
                  onChangeText={setFName}
                  placeholder="e.g. Chicken Roll"
                  placeholderTextColor={palette.inkMuted}
                  style={styles.input}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>SERVING SIZE LABEL</Text>
                <TextInput
                  value={fServing}
                  onChangeText={setFServing}
                  placeholder="e.g. 100g, 1 bowl, 1 piece"
                  placeholderTextColor={palette.inkMuted}
                  style={styles.input}
                />
              </View>
              <View style={styles.row2}>
                <View style={styles.field}>
                  <Text style={styles.label}>CALORIES (KCAL)</Text>
                  <TextInput
                    value={fCal}
                    onChangeText={(v) => setFCal(v.replace(/[^0-9.]/g, ''))}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={palette.inkMuted}
                    style={styles.input}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>PROTEIN (G)</Text>
                  <TextInput
                    value={fPro}
                    onChangeText={(v) => setFPro(v.replace(/[^0-9.]/g, ''))}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={palette.inkMuted}
                    style={styles.input}
                  />
                </View>
              </View>
              <View style={styles.row2}>
                <View style={styles.field}>
                  <Text style={styles.label}>CARBS (G)</Text>
                  <TextInput
                    value={fCarb}
                    onChangeText={(v) => setFCarb(v.replace(/[^0-9.]/g, ''))}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={palette.inkMuted}
                    style={styles.input}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>FAT (G)</Text>
                  <TextInput
                    value={fFat}
                    onChangeText={(v) => setFFat(v.replace(/[^0-9.]/g, ''))}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={palette.inkMuted}
                    style={styles.input}
                  />
                </View>
              </View>
            </ScrollView>
            <View style={styles.footer}>
              <Button3D
                label={editingFoodId ? 'Update Food' : 'Save Food'}
                loading={saving}
                onPress={() => void handleSaveCustom()}
              />
            </View>
          </View>
        ) : selectedFood ? (
          <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">
              <View style={styles.previewCard}>
                <Text style={styles.previewServing}>
                  Base serving: {selectedFood.servingLabel}
                </Text>
                <Text style={styles.previewCal}>
                  {Math.round(selectedFood.calories * mult)} kcal
                </Text>
                <View style={styles.macroPreviewRow}>
                  <Text style={styles.macroPreviewItem}>
                    P {roundMacro(selectedFood.proteinG * mult)}g
                  </Text>
                  <Text style={styles.macroPreviewItem}>
                    C {roundMacro(selectedFood.carbsG * mult)}g
                  </Text>
                  <Text style={styles.macroPreviewItem}>
                    F {roundMacro(selectedFood.fatG * mult)}g
                  </Text>
                </View>
              </View>

              <Text style={styles.label}>SERVINGS</Text>
              <View style={styles.presetRow}>
                {SERVING_PRESETS.map((p) => {
                  const active = servingsStr === p;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setServingsStr(p);
                      }}
                      style={[styles.presetBtn, active && styles.presetBtnActive]}
                    >
                      <Text style={[styles.presetText, active && styles.presetTextActive]}>
                        {p}×
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>CUSTOM MULTIPLIER</Text>
                <TextInput
                  value={servingsStr}
                  onChangeText={(v) => setServingsStr(v.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
              </View>
            </ScrollView>
            <View style={styles.footer}>
              <Button3D
                label={`Add · ${Math.round(selectedFood.calories * mult)} kcal`}
                loading={saving}
                onPress={() => void handleConfirmAdd()}
              />
            </View>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <View style={styles.searchWrap}>
              <View style={styles.searchBar}>
                <Search size={16} color={palette.inkMuted} strokeWidth={2.2} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search foods..."
                  placeholderTextColor={palette.inkMuted}
                  style={styles.searchInput}
                />
                {query.length > 0 && (
                  <Pressable onPress={() => setQuery('')} hitSlop={8}>
                    <X size={15} color={palette.inkMuted} />
                  </Pressable>
                )}
              </View>
            </View>

            {!readOnlyLibrary && query.trim().length === 0 && recentFoods.length > 0 && (
              <View style={styles.recentWrap}>
                <Text style={[styles.label, { paddingHorizontal: spacing.lg }]}>RECENT</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.recentRow}
                >
                  {recentFoods.map((rf) => (
                    <Pressable
                      key={rf.id}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setServingsStr('1');
                        setSelectedFood(rf);
                      }}
                      style={styles.recentChip}
                    >
                      <Text style={styles.recentChipText} numberOfLines={1}>
                        {rf.name}
                      </Text>
                      <Text style={styles.recentChipCal}>{rf.calories}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            <FlatList
              data={foods}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    if (readOnlyLibrary) {
                      if (item.source === 'custom') openEditCustom(item);
                      return;
                    }
                    void Haptics.selectionAsync();
                    setServingsStr('1');
                    setSelectedFood(item);
                  }}
                  style={styles.foodRow}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.foodName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.foodMeta}>
                      {item.servingLabel} · P {item.proteinG}g · C {item.carbsG}g · F {item.fatG}g
                    </Text>
                  </View>
                  <Text style={styles.foodCal}>{item.calories}</Text>
                  {item.source === 'custom' && (
                    <>
                      <Pressable onPress={() => openEditCustom(item)} hitSlop={8}>
                        <Pencil size={13} color={palette.inkSecondary} />
                      </Pressable>
                      <Pressable onPress={() => handleDeleteCustom(item)} hitSlop={8}>
                        <Trash2 size={14} color={palette.inkMuted} />
                      </Pressable>
                    </>
                  )}
                </Pressable>
              )}
            />
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.bgCanvas,
      paddingTop: 14,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      paddingHorizontal: spacing.lg,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    headerTitle: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 19,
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
    addBtn: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchWrap: {
      paddingHorizontal: spacing.lg,
      paddingVertical: 10,
    },
    searchBar: {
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
    recentWrap: {
      gap: 6,
      paddingBottom: 10,
    },
    recentRow: {
      paddingHorizontal: spacing.lg,
      gap: 7,
    },
    recentChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      maxWidth: 180,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.bgSurface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    recentChipText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
      flexShrink: 1,
    },
    recentChipCal: {
      color: colors.accent,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      fontVariant: ['tabular-nums'],
    },
    listContent: {
      paddingHorizontal: spacing.lg,
      paddingBottom: 32,
      gap: 8,
    },
    foodRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      paddingHorizontal: 13,
      paddingVertical: 12,
    },
    foodName: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
    },
    foodMeta: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10.5,
    },
    foodCal: {
      color: colors.accent,
      fontFamily: fonts.monoBold,
      fontSize: 13,
      fontVariant: ['tabular-nums'],
    },
    formScroll: {
      padding: spacing.lg,
      gap: 14,
    },
    field: {
      flex: 1,
      gap: 5,
    },
    row2: {
      flexDirection: 'row',
      gap: 10,
    },
    label: {
      color: colors.inkMuted,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 0.7,
    },
    input: {
      minHeight: 44,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      color: colors.inkPrimary,
      fontFamily: fonts.bodyRegular,
      fontSize: 14,
    },
    previewCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: withAlpha(colors.accent, 0.45),
      borderRadius: radius.lg,
      padding: 18,
      alignItems: 'center',
      gap: 6,
    },
    previewServing: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
    },
    previewCal: {
      color: colors.accent,
      fontFamily: fonts.displayBold,
      fontSize: 34,
      fontVariant: ['tabular-nums'],
    },
    macroPreviewRow: {
      flexDirection: 'row',
      gap: 16,
    },
    macroPreviewItem: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12.5,
    },
    presetRow: {
      flexDirection: 'row',
      gap: 7,
    },
    presetBtn: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: radius.sm,
      backgroundColor: colors.bgSurface,
      borderWidth: 1.2,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },
    presetBtnActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    presetText: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 12.5,
    },
    presetTextActive: {
      color: colors.accentInk,
    },
    footer: {
      paddingHorizontal: spacing.lg,
      paddingTop: 10,
      paddingBottom: 24,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
  });
