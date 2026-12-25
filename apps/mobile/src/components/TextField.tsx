import { AlertCircle } from 'lucide-react-native';
import { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { fonts, radius } from '../theme/tokens';
import { useTheme, useThemedStyles, type ThemePalette } from '../theme/ThemeContext';

interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string;
  optional?: boolean;
  unit?: string;
  hint?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  maxLength?: number;
  containerStyle?: ViewStyle;
}

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  optional = false,
  unit,
  hint,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  maxLength,
  containerStyle,
}: TextFieldProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>
          {label}
          {!optional && <Text style={styles.requiredStar}> *</Text>}
        </Text>
        {optional && <Text style={styles.optionalTag}>OPTIONAL</Text>}
      </View>

      <View
        style={[
          styles.inputShell,
          focused && styles.inputShellFocused,
          Boolean(error) && styles.inputShellError,
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.inkMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          maxLength={maxLength}
          selectionColor={colors.accentVolt}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, Boolean(unit) && styles.inputNumeric]}
          accessibilityLabel={label}
        />
        {unit ? (
          <View style={styles.unitPill}>
            <Text style={styles.unitText}>{unit}</Text>
          </View>
        ) : null}
      </View>

      {error ? (
        <View style={styles.errorRow}>
          <AlertCircle size={13} color={colors.error} strokeWidth={2.4} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={styles.hintText}>{hint}</Text>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  container: {
    gap: 7,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    color: colors.inkPrimary,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    letterSpacing: 0.2,
  },
  requiredStar: {
    color: colors.accentVolt,
  },
  optionalTag: {
    color: colors.inkMuted,
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    paddingHorizontal: 14,
  },
  inputShellFocused: {
    borderColor: colors.accentVolt,
    backgroundColor: colors.bgElevated,
  },
  inputShellError: {
    borderColor: colors.error,
    backgroundColor: colors.errorSoft,
  },
  input: {
    flex: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    paddingVertical: 12,
  },
  inputNumeric: {
    fontFamily: fonts.monoBold,
    fontVariant: ['tabular-nums'],
    fontSize: 17,
  },
  unitPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  unitText: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  errorText: {
    flex: 1,
    color: colors.error,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
  },
  hintText: {
    color: colors.inkMuted,
    fontFamily: fonts.bodyRegular,
    fontSize: 11.5,
  },
});
