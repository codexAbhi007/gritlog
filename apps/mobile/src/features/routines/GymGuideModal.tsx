import {
  BookOpen,
  Calendar,
  Flame,
  Gauge,
  Link2,
  Repeat,
  SlidersHorizontal,
  Timer,
  TrendingUp,
  X,
} from 'lucide-react-native';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius, spacing } from '../../theme/tokens';

interface GymGuideModalProps {
  visible: boolean;
  onClose: () => void;
}

const GUIDE_SECTIONS = [
  {
    icon: Calendar,
    title: 'How Routines & Splits Work',
    body: 'A routine is your weekly blueprint (e.g., 6 Day PPL or Upper/Lower). Toggle one routine as Active and assign its days to Monday–Sunday. Gritlog automatically surfaces today’s session on your Home dashboard.',
  },
  {
    icon: Timer,
    title: 'Rest Timers (Universal & Custom)',
    body: 'Universal rest starts OFF (0s). Flip it ON inside Edit Routine to set default rest Between Sets and Between Exercises. Need longer recovery on heavy squats or shorter rest on curls? Tap the Rest pill on any exercise to override it.',
  },
  {
    icon: TrendingUp,
    title: 'Rep Ranges & Double Progression',
    body: 'Use a single target (e.g., 10 reps) or a Rep Range (e.g., 8 to 10). Stay at the same weight until you cleanly hit the top of the range on all working sets — then bump load slightly next session and rebuild from the bottom of the range.',
  },
  {
    icon: Gauge,
    title: 'RIR (Reps in Reserve)',
    body: 'RIR measures how many clean reps you still had left in the tank.\n• RIR 0 = Muscular failure (could not complete another rep)\n• RIR 1–2 = Sweet spot for hypertrophy & strength\n• RIR 3+ = Warmup, technique work, or light recovery',
  },
  {
    icon: Flame,
    title: 'Set Types (Color-Coded)',
    body: 'Tap any set badge to pick its type:\n• W — Warm Up (amber): lighter prep sets to groove form\n• 1 — Normal (accent): core working sets driving growth\n• D — Drop Set (cyan): lower the weight immediately after reaching fatigue for extra reps\n• F — Failure (orange-red): pushed safely to zero reps left in reserve',
  },
  {
    icon: Link2,
    title: 'Supersets',
    body: 'Open an exercise’s ⋮ menu and tap Add to Superset to pair it with the adjacent movement. Perform both exercises back-to-back with minimal rest, then take your full rest after the pair. Great for time efficiency and agonist/antagonist pumps.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Pin-Loaded Machines',
    body: 'Many gym stacks lack weight labels. Mark any exercise as Pin-Loaded to toggle live between KG/LB and PIN # (supports half-steps like 4.5). Both formats store cleanly in your universal offline database.',
  },
  {
    icon: Repeat,
    title: 'Smart Row Auto-Fill',
    body: 'When editing Set #2’s weight, pin #, reps, or set type, all consecutive rows below it automatically match. During a live workout, already checked-off sets stay safely locked so your completed log never gets overwritten.',
  },
] as const;

export function GymGuideModal({ visible, onClose }: GymGuideModalProps) {
  const { palette: colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View style={styles.iconBadge}>
                <BookOpen size={17} color={colors.accentVolt} strokeWidth={2.5} />
              </View>
              <View>
                <Text style={styles.title}>Gym &amp; Routine Guide</Text>
                <Text style={styles.subtitle}>Everything you need to build smart splits</Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close guide">
              <X size={18} color={colors.inkSecondary} strokeWidth={2.5} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Quick Set-Type Color Legend */}
            <View style={styles.legendCard}>
              <Text style={styles.legendTag}>SET TYPE COLORS</Text>
              <View style={styles.legendRow}>
                <LegendChip code="W" label="Warmup" color="#F7B955" />
                <LegendChip code="1" label="Normal" color={colors.accentVolt} />
                <LegendChip code="D" label="Drop" color="#5CE1E6" />
                <LegendChip code="F" label="Failure" color="#FF5A36" />
              </View>
            </View>

            {GUIDE_SECTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <View key={item.title} style={styles.card}>
                  <View style={styles.cardHead}>
                    <View style={styles.cardIcon}>
                      <Icon size={16} color={colors.accentVolt} strokeWidth={2.4} />
                    </View>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                  </View>
                  <Text style={styles.cardBody}>{item.body}</Text>
                </View>
              );
            })}

            <Text style={styles.tipFoot}>
              Tip: A workout counts toward streaks &amp; stats once it has at least 1 completed set
              and 1 minute of training time.
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function LegendChip({ code, label, color }: { code: string; label: string; color: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.legendChip, { borderColor: color }]}>
      <Text style={[styles.legendCode, { color }]}>{code}</Text>
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.74)',
      justifyContent: 'flex-end',
    },
    sheet: {
      height: '88%',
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
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
      gap: 10,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      flex: 1,
    },
    iconBadge: {
      width: 38,
      height: 38,
      borderRadius: radius.sm,
      backgroundColor: colors.accentVoltSoft,
      borderWidth: 1,
      borderColor: colors.accentVolt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 20,
      letterSpacing: -0.4,
    },
    subtitle: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 12,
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
      padding: spacing.lg,
      gap: 12,
      paddingBottom: 34,
    },
    legendCard: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 14,
      gap: 10,
    },
    legendTag: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoBold,
      fontSize: 10,
      letterSpacing: 1,
    },
    legendRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    legendChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      borderWidth: 1.2,
      backgroundColor: colors.bgElevated,
    },
    legendCode: {
      fontFamily: fonts.monoBold,
      fontSize: 12,
    },
    legendText: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 12,
    },
    card: {
      backgroundColor: colors.bgSurface,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      padding: 15,
      gap: 8,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    cardIcon: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: colors.bgElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitle: {
      flex: 1,
      color: colors.inkPrimary,
      fontFamily: fonts.displayBold,
      fontSize: 15.5,
    },
    cardBody: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 13.5,
      lineHeight: 20,
    },
    tipFoot: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      textAlign: 'center',
      paddingTop: 6,
      lineHeight: 16,
    },
  });
