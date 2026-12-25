import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius } from '../../theme/tokens';

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 180) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

/**
 * Semi-circle WHO BMI Gauge matching Screenshot #2 (Under / Normal / Over / Obese + needle).
 */
export function BmiGaugeChart({
  bmi,
  category,
  categoryColor,
}: {
  bmi: number;
  category: string;
  categoryColor: string;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const cx = 130;
  const cy = 122;
  const r = 88;
  const strokeW = 20;

  // Map BMI 15..40 across 0..180 degrees
  const clamped = Math.max(15, Math.min(40, bmi));
  const bmiToAngle = (val: number) => ((val - 15) / 25) * 180;
  const needleAngle = bmiToAngle(clamped);
  const tip = polarToCartesian(cx, cy, r - 6, needleAngle);

  const segments = [
    { start: 15, end: 18.5, color: withAlpha(palette.accent, 0.25), label: 'Under' },
    { start: 18.5, end: 25, color: withAlpha(palette.accent, 0.9), label: 'Normal' },
    { start: 25, end: 30, color: withAlpha(palette.accent, 0.55), label: 'Over' },
    { start: 30, end: 40, color: withAlpha(palette.accent, 0.32), label: 'Obese' },
  ];

  return (
    <View style={styles.gaugeBox}>
      <Svg width={260} height={148} viewBox="0 0 260 148">
        {segments.map((seg) => {
          const a1 = bmiToAngle(seg.start);
          const a2 = bmiToAngle(seg.end);
          const isActive = category.toLowerCase().startsWith(seg.label.toLowerCase().slice(0, 4));
          return (
            <Path
              key={seg.label}
              d={describeArc(cx, cy, r, a1 + 0.9, a2 - 0.9)}
              stroke={isActive ? palette.accent : seg.color}
              strokeWidth={strokeW}
              fill="none"
              strokeLinecap="butt"
            />
          );
        })}

        {segments.map((seg) => {
          const a1 = bmiToAngle(seg.start);
          const a2 = bmiToAngle(seg.end);
          const mid = polarToCartesian(cx, cy, r + 23, (a1 + a2) / 2);
          const isActive = category.toLowerCase().startsWith(seg.label.toLowerCase().slice(0, 4));
          return (
            <SvgText
              key={`${seg.label}-lbl`}
              x={mid.x}
              y={mid.y}
              fill={isActive ? palette.accent : palette.inkMuted}
              fontSize={9.5}
              fontWeight="700"
              textAnchor="middle"
            >
              {seg.label}
            </SvgText>
          );
        })}

        {/* Scale anchors */}
        <SvgText x={cx - r} y={cy + 16} fill={palette.inkMuted} fontSize={9.5} textAnchor="middle">
          15
        </SvgText>
        <SvgText x={cx + r} y={cy + 16} fill={palette.inkMuted} fontSize={9.5} textAnchor="middle">
          40
        </SvgText>

        {/* Needle */}
        <Line
          x1={cx}
          y1={cy}
          x2={tip.x}
          y2={tip.y}
          stroke={palette.inkPrimary}
          strokeWidth={4}
          strokeLinecap="round"
        />
        <Circle cx={cx} cy={cy} r={8} fill={palette.bgSurface} stroke={palette.inkPrimary} strokeWidth={3} />
      </Svg>

      <View style={styles.gaugeReadout}>
        <Text style={styles.gaugeValue}>
          <Text style={{ color: palette.inkPrimary }}>{bmi}</Text>
          <Text style={styles.gaugeUnit}> kg/m² · </Text>
          <Text style={{ color: palette.accent, fontSize: 13.5 }}>{category}</Text>
        </Text>
      </View>
    </View>
  );
}

/**
 * Segmented horizontal range strip with a live marker pin (used for Body Fat % ACE bands).
 */
export function SegmentedRangeBar({
  value,
  bands,
  unit = '%',
}: {
  value: number;
  bands: { label: string; range: string; min: number; max: number; color: string }[];
  unit?: string;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const minAll = bands[0]?.min ?? 0;
  const maxAll = bands[bands.length - 1]?.max ?? 40;
  const pct = Math.max(2, Math.min(98, ((value - minAll) / Math.max(1, maxAll - minAll)) * 100));

  return (
    <View style={styles.rangeContainer}>
      <View style={styles.rangeTrack}>
        {bands.map((b, idx) => {
          const flex = Math.max(1, b.max - b.min);
          const shadeAlpha = 0.22 + (idx / Math.max(1, bands.length - 1)) * 0.78;
          return (
            <View
              key={b.label}
              style={[
                styles.rangeSeg,
                { flex, backgroundColor: withAlpha(palette.accent, shadeAlpha) },
              ]}
            />
          );
        })}
        <View
          style={[
            styles.rangeMarker,
            {
              left: `${pct}%`,
              backgroundColor: palette.inkPrimary,
              borderColor: palette.bgCanvas,
            },
          ]}
        />
      </View>
      <View style={styles.rangeLegend}>
        {bands.map((b) => {
          const isActive = value >= b.min && value < b.max;
          return (
            <View key={b.label} style={styles.rangeLegendItem}>
              <Text
                style={[
                  styles.rangeLegendName,
                  { color: isActive ? palette.accent : palette.inkSecondary },
                ]}
                numberOfLines={1}
              >
                {b.label}
              </Text>
              <Text style={styles.rangeLegendVal}>{b.range}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Clean Lean Mass vs Fat Mass stacked composition bar.
 */
export function StackedMassBar({
  leanValue,
  fatValue,
  unit,
  leanPct,
}: {
  leanValue: number;
  fatValue: number;
  unit: string;
  leanPct: number;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const lPct = Math.max(5, Math.min(95, leanPct));
  const fPct = 100 - lPct;

  return (
    <View style={styles.stackWrap}>
      <View style={styles.stackBar}>
        <View style={[styles.stackSeg, { width: `${lPct}%`, backgroundColor: palette.accent }]} />
        <View
          style={[
            styles.stackSeg,
            { width: `${fPct}%`, backgroundColor: withAlpha(palette.accent, 0.25) },
          ]}
        />
      </View>
      <View style={styles.stackLegend}>
        <View style={styles.stackLegendItem}>
          <View style={[styles.dot, { backgroundColor: palette.accent }]} />
          <Text style={styles.stackText}>
            Lean Mass: <Text style={styles.stackVal}>{leanValue} {unit}</Text> ({Math.round(lPct)}%)
          </Text>
        </View>
        <View style={styles.stackLegendItem}>
          <View style={[styles.dot, { backgroundColor: withAlpha(palette.accent, 0.3) }]} />
          <Text style={styles.stackText}>
            Fat Mass: <Text style={styles.stackVal}>{fatValue} {unit}</Text> ({Math.round(fPct)}%)
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Minimalist horizontal bar comparison chart (used for BMR tiers, Ideal Weight formulas, 1RM %, HR Zones).
 */
export function HorizontalBarList({
  items,
}: {
  items: {
    label: string;
    sub?: string;
    valueText: string;
    ratio: number; // 0..1
    color: string;
    highlight?: boolean;
  }[];
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.barList}>
      {items.map((item) => {
        const widthPct = `${Math.max(8, Math.min(100, Math.round(item.ratio * 100)))}%` as const;
        return (
          <View
            key={item.label}
            style={[styles.barRow, item.highlight && styles.barRowHighlight]}
          >
            <View style={styles.barTop}>
              <View style={styles.barLeft}>
                <Text style={[styles.barLabel, item.highlight && { fontFamily: fonts.bodyBold }]}>
                  {item.label}
                </Text>
                {item.sub ? <Text style={styles.barSub}>{item.sub}</Text> : null}
              </View>
              <Text style={[styles.barValue, { color: item.color }]}>{item.valueText}</Text>
            </View>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: widthPct, backgroundColor: item.color }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    gaugeBox: {
      alignItems: 'center',
      paddingVertical: 6,
      gap: 4,
    },
    gaugeReadout: {
      marginTop: -6,
    },
    gaugeValue: {
      color: colors.inkSecondary,
      fontFamily: fonts.displayBold,
      fontSize: 16,
      fontVariant: ['tabular-nums'],
    },
    gaugeUnit: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 12,
    },
    rangeContainer: {
      gap: 10,
      paddingTop: 4,
    },
    rangeTrack: {
      flexDirection: 'row',
      height: 16,
      borderRadius: 8,
      overflow: 'visible',
      gap: 2,
      position: 'relative',
    },
    rangeSeg: {
      height: 16,
      borderRadius: 4,
    },
    rangeMarker: {
      position: 'absolute',
      top: -5,
      marginLeft: -4,
      width: 8,
      height: 26,
      borderRadius: 4,
      borderWidth: 2,
    },
    rangeLegend: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 4,
    },
    rangeLegendItem: {
      flex: 1,
      alignItems: 'center',
      gap: 1,
    },
    rangeLegendName: {
      fontFamily: fonts.monoBold,
      fontSize: 8.5,
    },
    rangeLegendVal: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 8,
    },
    markerReadout: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11.5,
      textAlign: 'center',
    },
    stackWrap: {
      gap: 10,
    },
    stackBar: {
      flexDirection: 'row',
      height: 18,
      borderRadius: 9,
      overflow: 'hidden',
      gap: 2,
    },
    stackSeg: {
      height: 18,
    },
    stackLegend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 14,
    },
    stackLegendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    stackText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyMedium,
      fontSize: 12,
    },
    stackVal: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
    },
    barList: {
      gap: 9,
    },
    barRow: {
      gap: 5,
      padding: 9,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    barRowHighlight: {
      borderColor: colors.borderStrong,
      backgroundColor: colors.bgElevated,
    },
    barTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    barLeft: {
      flex: 1,
      gap: 1,
    },
    barLabel: {
      color: colors.inkPrimary,
      fontFamily: fonts.bodySemiBold,
      fontSize: 13,
    },
    barSub: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 11,
    },
    barValue: {
      fontFamily: fonts.monoBold,
      fontSize: 12.5,
      fontVariant: ['tabular-nums'],
    },
    barTrack: {
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.bgSurface,
      overflow: 'hidden',
    },
    barFill: {
      height: 7,
      borderRadius: 4,
    },
  });
