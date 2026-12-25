import {
  Dumbbell,
  RotateCcw,
  Shield,
  TrendingUp,
  User,
  Utensils,
} from 'lucide-react-native';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button3D } from '../../components/Button3D';
import {
  ACTIVITY_LABELS,
  FOCUS_AREA_LABELS,
  formatHeight,
  formatWeight,
  GOAL_LABELS,
  HEALTH_LIMITATION_LABELS,
  type UserProfile,
} from '../../domain/profile';
import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';
import { ThemePickerSection } from '../settings/ThemePickerSection';

function ComingSoonModule({
  icon: Icon,
  tag,
  title,
  desc,
  accent,
  bullets,
}: {
  icon: typeof Dumbbell;
  tag: string;
  title: string;
  desc: string;
  accent: string;
  bullets: string[];
}) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Animated.View entering={FadeInDown.duration(340)} style={styles.emptyCard}>
        <View style={[styles.emptyIcon, { borderColor: accent }]}>
          <Icon size={28} color={accent} strokeWidth={2.4} />
        </View>
        <Text style={[styles.emptyTag, { color: accent }]}>{tag}</Text>
        <Text style={styles.emptyTitle}>{title}</Text>
        <Text style={styles.emptyDesc}>{desc}</Text>

        <View style={styles.bulletList}>
          {bullets.map((b) => (
            <View key={b} style={styles.bulletRow}>
              <View style={[styles.bulletDot, { backgroundColor: accent }]} />
              <Text style={styles.bulletText}>{b}</Text>
            </View>
          ))}
        </View>
      </Animated.View>
    </ScrollView>
  );
}

export function TrainTab() {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <ComingSoonModule
      icon={Dumbbell}
      tag="NEXT MILESTONE · WORKOUTS"
      title="Gym Tracker"
      desc="Built for one-hand logging on the gym floor with zero internet required."
      accent={colors.accentVolt}
      bullets={[
        'Custom workout templates & splits',
        '3D set-completion buttons + auto rest timer',
        'Previous-session ghost weights & PR detection',
        'Feeds directly into future XP & Rank tiers',
      ]}
    />
  );
}

export function FuelTab() {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <ComingSoonModule
      icon={Utensils}
      tag="NEXT MILESTONE · NUTRITION"
      title="Fuel & Macros"
      desc="Fast, frictionless food logging designed around your calibrated targets."
      accent={colors.macroCarbs}
      bullets={[
        'Quick-add kcal / P / C / F in seconds',
        'Saved meals & copy-yesterday shortcut',
        'Offline custom food library',
        'Daily protein & hydration streak tracking',
      ]}
    />
  );
}

export function ProgressTab() {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <ComingSoonModule
      icon={TrendingUp}
      tag="NEXT MILESTONE · ANALYTICS + RPG"
      title="Progress & Ranks"
      desc="Track strength trends, bodyweight curves, and your future Gritlog rank ladder."
      accent={colors.macroProtein}
      bullets={[
        'Consistency heatmap & weekly adherence',
        'Estimated 1RM curves & PR timeline',
        'Body weight moving-average trend',
        'Gamified RPG Ranks: Iron → Bronze → Titan',
      ]}
    />
  );
}

export function ProfileTab({
  profile,
  onResetOnboarding,
}: {
  profile: UserProfile;
  onResetOnboarding: () => void;
}) {
  const { palette } = useTheme();
  const colors = palette;
  const styles = useThemedStyles(makeStyles);
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ');

  return (
    <ScrollView
      style={{ backgroundColor: palette.bgCanvas }}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <Animated.View entering={FadeInDown.duration(340)} style={styles.profileHeader}>
        <View style={[styles.avatar, { backgroundColor: palette.accent }]}>
          <User size={28} color={palette.accentInk} strokeWidth={2.6} />
        </View>
        <View style={styles.profileHeadCopy}>
          <Text style={[styles.profileName, { color: palette.inkPrimary }]}>{fullName}</Text>
          <Text style={[styles.profileMeta, { color: palette.inkSecondary }]}>
            {profile.age} yrs · {GOAL_LABELS[profile.goal]}
          </Text>
        </View>
      </Animated.View>

      {/* Theme Customizer (Color Swatches + System / Light / Dark) */}
      <ThemePickerSection />

      <Animated.View
        entering={FadeInDown.delay(70).duration(340)}
        style={[
          styles.infoCard,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}
      >
        <Text style={[styles.cardHeading, { color: palette.inkSecondary }]}>
          LOCAL PROFILE SNAPSHOT
        </Text>
        <InfoRow label="Units" value={profile.unitSystem.toUpperCase()} />
        <InfoRow label="Weight" value={formatWeight(profile.weightKg, profile.unitSystem)} />
        <InfoRow label="Target Weight" value={formatWeight(profile.targetWeightKg, profile.unitSystem)} />
        <InfoRow label="Height" value={formatHeight(profile.heightCm, profile.unitSystem)} />
        <InfoRow
          label="Waist"
          value={
            profile.waistCm !== null
              ? profile.unitSystem === 'imperial'
                ? `${Math.round((profile.waistCm / 2.54) * 10) / 10} in`
                : `${profile.waistCm} cm`
              : 'Not set'
          }
        />
        <InfoRow label="Week Starts On" value={profile.weekStartsOn.toUpperCase()} />
        <InfoRow label="Activity" value={ACTIVITY_LABELS[profile.activityLevel]} />
        <InfoRow
          label="Focus Areas"
          value={(profile.focusAreas ?? ['full_body'])
            .map((a) => FOCUS_AREA_LABELS[a])
            .join(', ')}
        />
        <InfoRow
          label="Health / Limits"
          value={(profile.healthLimitations ?? ['none'])
            .map((h) => HEALTH_LIMITATION_LABELS[h])
            .join(', ')}
        />
        <InfoRow label="Rhythm" value={`${profile.trainingDaysPerWeek} days / week`} />
        <InfoRow
          label="Daily Target"
          value={`${profile.targets.dailyCalories.toLocaleString()} kcal`}
          accent
        />
      </Animated.View>

      <Animated.View
        entering={FadeInDown.delay(130).duration(340)}
        style={[
          styles.infoCard,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}
      >
        <View style={styles.rankInline}>
          <Shield size={16} color={palette.accent} strokeWidth={2.4} />
          <Text style={[styles.cardHeading, { color: palette.inkSecondary }]}>
            RPG RANK &amp; CLOUD SYNC
          </Text>
        </View>
        <Text style={[styles.noteText, { color: palette.inkSecondary }]}>
          Account sign-in, Vercel web progress dashboard, and the Iron → Titan RPG rank engine
          are architected in docs/ARCHITECTURE.md for upcoming releases.
        </Text>
      </Animated.View>

      <Button3D
        label="Reset & Replay Onboarding"
        variant="secondary"
        onPress={onResetOnboarding}
        leftIcon={<RotateCcw size={16} color={palette.inkPrimary} strokeWidth={2.6} />}
      />
    </ScrollView>
  );
}

function InfoRow({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  const { palette } = useTheme();
  const colors = palette;
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.infoRow, { borderBottomColor: palette.borderSubtle }]}>
      <Text style={[styles.infoLabel, { color: palette.inkSecondary }]}>{label}</Text>
      <Text
        style={[
          styles.infoValue,
          { color: accent ? palette.accent : palette.inkPrimary },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) => StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 118,
    gap: 14,
  },
  emptyCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 22,
    gap: 12,
    marginTop: 12,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTag: {
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
    letterSpacing: 1.2,
  },
  emptyTitle: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 28,
    letterSpacing: -0.8,
  },
  emptyDesc: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  bulletList: {
    gap: 10,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bulletDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  bulletText: {
    flex: 1,
    color: colors.inkPrimary,
    fontFamily: fonts.bodyMedium,
    fontSize: 13.5,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 6,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: radius.md,
    backgroundColor: colors.accentVolt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileHeadCopy: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    color: colors.inkPrimary,
    fontFamily: fonts.displayBold,
    fontSize: 24,
    letterSpacing: -0.6,
  },
  profileMeta: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoMedium,
    fontSize: 12,
  },
  infoCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    padding: 18,
    gap: 10,
  },
  cardHeading: {
    color: colors.inkSecondary,
    fontFamily: fonts.monoBold,
    fontSize: 10.5,
    letterSpacing: 1.1,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  infoLabel: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyMedium,
    fontSize: 13.5,
  },
  infoValue: {
    color: colors.inkPrimary,
    fontFamily: fonts.monoBold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  rankInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  noteText: {
    color: colors.inkSecondary,
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
  },
});
