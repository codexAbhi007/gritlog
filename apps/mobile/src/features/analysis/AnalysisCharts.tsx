import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { useTheme, useThemedStyles, withAlpha, type ThemePalette } from '../../theme/ThemeContext';
import { fonts, radius } from '../../theme/tokens';

export interface LineSeries {
  label: string;
  color: string;
  values: number[];
}

export function TrendLineChart({
  labels,
  series,
  unit = '',
  height = 176,
}: {
  labels: string[];
  series: LineSeries[];
  unit?: string;
  height?: number;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const width = 310;
  const padL = 38;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const allVals = series.flatMap((s) => s.values);
  if (allVals.length === 0 || labels.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyText}>Log entries to visualize trends over time.</Text>
      </View>
    );
  }

  let minV = Math.min(...allVals);
  let maxV = Math.max(...allVals);
  if (maxV - minV < 2) {
    minV = Math.max(0, minV - 5);
    maxV = maxV + 5;
  } else {
    const pad = (maxV - minV) * 0.14;
    minV = Math.max(0, minV - pad);
    maxV += pad;
  }

  const getX = (idx: number) =>
    labels.length === 1 ? padL + innerW / 2 : padL + (idx / (labels.length - 1)) * innerW;
  const getY = (val: number) =>
    padT + innerH - ((val - minV) / Math.max(1, maxV - minV)) * innerH;

  const yTicks = [minV, (minV + maxV) / 2, maxV];

  return (
    <View style={styles.wrap}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {yTicks.map((t, i) => {
          const y = getY(t);
          return (
            <Line
              key={`grid-${i}`}
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke={palette.borderSubtle}
              strokeDasharray="3,4"
              strokeWidth={1}
            />
          );
        })}

        {yTicks.map((t, i) => (
          <SvgText
            key={`ylbl-${i}`}
            x={padL - 6}
            y={getY(t) + 3}
            fill={palette.inkMuted}
            fontSize={9}
            textAnchor="end"
          >
            {Math.round(t)}
            {unit}
          </SvgText>
        ))}

        {series.map((s) => {
          const pts = s.values.map((v, i) => `${getX(i)},${getY(v)}`).join(' ');
          return (
            <Polyline
              key={s.label}
              points={pts}
              fill="none"
              stroke={s.color}
              strokeWidth={2.2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          );
        })}

        {series.map((s) =>
          s.values.map((v, i) => (
            <Circle
              key={`${s.label}-${i}`}
              cx={getX(i)}
              cy={getY(v)}
              r={labels.length === 1 ? 4.5 : 3}
              fill={s.color}
              stroke={palette.bgSurface}
              strokeWidth={1.5}
            />
          )),
        )}

        {/* X-Axis start / end labels */}
        <SvgText x={getX(0)} y={height - 6} fill={palette.inkMuted} fontSize={9} textAnchor={labels.length === 1 ? 'middle' : 'start'}>
          {labels[0]}
        </SvgText>
        {labels.length > 1 && (
          <SvgText
            x={getX(labels.length - 1)}
            y={height - 6}
            fill={palette.inkMuted}
            fontSize={9}
            textAnchor="end"
          >
            {labels[labels.length - 1]}
          </SvgText>
        )}
      </Svg>

      <View style={styles.legend}>
        {series.map((s) => (
          <View key={s.label} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: s.color }]} />
            <Text style={styles.legendText}>{s.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function formatAxisVal(v: number): string {
  if (v >= 10000) return `${(v / 1000).toFixed(0)}k`;
  if (v >= 1000) {
    const k = v / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
  }
  return String(Math.round(v));
}

function niceCeiling(rawMax: number): number {
  if (rawMax <= 0) return 100;
  if (rawMax <= 10) return Math.ceil(rawMax / 2) * 2;
  const pow = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const norm = rawMax / pow;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 4 ? 4 : norm <= 5 ? 5 : norm <= 8 ? 8 : 10;
  return step * pow;
}

export function ColumnBarChart({
  labels,
  values,
  color,
  unit = '',
  height = 204,
}: {
  labels: string[];
  values: number[];
  color: string;
  unit?: string;
  height?: number;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (values.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyText}>No workout volume logged in this range.</Text>
      </View>
    );
  }

  const safeSelected =
    selectedIdx !== null && selectedIdx < values.length ? selectedIdx : null;

  const width = 320;
  const padL = 42;
  const padR = 14;
  const padT = 24;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const rawMax = Math.max(...values, 0);
  const ceilMax = niceCeiling(rawMax);
  const yTicks = [0, ceilMax / 2, ceilMax];
  const avgVal = values.reduce((a, b) => a + b, 0) / values.length;
  const peakIdx = values.indexOf(rawMax);

  const slotW = innerW / values.length;
  const barW = Math.min(34, Math.max(8, slotW * (values.length <= 4 ? 0.36 : 0.56)));
  const labelStep = values.length <= 7 ? 1 : Math.ceil(values.length / 5);
  const showAllBarValues = values.length <= 7;

  return (
    <View style={styles.wrap}>
      {/* Compact inline summary / selected-bar readout */}
      <View style={styles.metaBar}>
        {safeSelected !== null ? (
          <>
            <Text style={styles.metaLabel}>Selected · {labels[safeSelected]}</Text>
            <Text style={[styles.metaValue, { color }]}>
              {Math.round(values[safeSelected]).toLocaleString()}
              {unit ? ` ${unit}` : ''}
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.metaLabel}>
              Avg {Math.round(avgVal).toLocaleString()}
              {unit ? ` ${unit}` : ''}
            </Text>
            <Text style={styles.metaValue}>
              Peak {Math.round(rawMax).toLocaleString()}
              {unit ? ` ${unit}` : ''}
              {labels[peakIdx] ? ` (${labels[peakIdx]})` : ''}
            </Text>
          </>
        )}
      </View>

      <View style={{ position: 'relative' }}>
        <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
          {/* Horizontal Y-axis dashed gridlines + Y ticks */}
          {yTicks.map((t, i) => {
            const y = padT + innerH - (t / Math.max(1, ceilMax)) * innerH;
            return (
              <Line
                key={`ygrid-${i}`}
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={i === 0 ? palette.borderStrong : palette.borderSubtle}
                strokeDasharray={i === 0 ? undefined : '3,4'}
                strokeWidth={1}
              />
            );
          })}

          {/* Y-axis spine */}
          <Line
            x1={padL}
            y1={padT}
            x2={padL}
            y2={padT + innerH}
            stroke={palette.borderSubtle}
            strokeWidth={1}
          />

          {/* Y-axis numeric labels */}
          {yTicks.map((t, i) => {
            const y = padT + innerH - (t / Math.max(1, ceilMax)) * innerH;
            return (
              <SvgText
                key={`ylbl-${i}`}
                x={padL - 7}
                y={y + 3.5}
                fill={palette.inkMuted}
                fontSize={9.5}
                textAnchor="end"
              >
                {formatAxisVal(t)}
              </SvgText>
            );
          })}

          {/* Bars */}
          {values.map((v, i) => {
            const cx = padL + i * slotW + slotW / 2;
            const x = cx - barW / 2;
            const barH = v <= 0 ? 0 : Math.max(3, (v / Math.max(1, ceilMax)) * innerH);
            const y = padT + innerH - barH;
            const isSelected = safeSelected === i;
            const isDimmed = safeSelected !== null && !isSelected;

            return (
              <Rect
                key={`bar-${i}`}
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={Math.min(5, barW / 2)}
                fill={isDimmed ? withAlpha(color, 0.34) : color}
                stroke={isSelected ? palette.inkPrimary : 'none'}
                strokeWidth={isSelected ? 1 : 0}
              />
            );
          })}

          {/* Value labels above bars */}
          {values.map((v, i) => {
            const cx = padL + i * slotW + slotW / 2;
            const barH = v <= 0 ? 0 : Math.max(3, (v / Math.max(1, ceilMax)) * innerH);
            const y = padT + innerH - barH;
            const isSelected = safeSelected === i;
            const showVal =
              isSelected || showAllBarValues || (i === peakIdx && safeSelected === null);
            if (!showVal) return null;

            return (
              <SvgText
                key={`val-${i}`}
                x={cx}
                y={Math.max(10, y - 6)}
                fill={isSelected ? color : palette.inkSecondary}
                fontSize={9.5}
                textAnchor="middle"
              >
                {formatAxisVal(v)}
              </SvgText>
            );
          })}

          {/* X-axis tick marks */}
          {values.map((_, i) => {
            const cx = padL + i * slotW + slotW / 2;
            const isSelected = safeSelected === i;
            return (
              <Line
                key={`xtick-${i}`}
                x1={cx}
                y1={padT + innerH}
                x2={cx}
                y2={padT + innerH + 4}
                stroke={isSelected ? color : palette.borderStrong}
                strokeWidth={1}
              />
            );
          })}

          {/* X-axis centered labels */}
          {values.map((_, i) => {
            const cx = padL + i * slotW + slotW / 2;
            const isSelected = safeSelected === i;
            const showXLabel =
              i === 0 || i === values.length - 1 || i % labelStep === 0 || isSelected;
            if (!showXLabel) return null;

            return (
              <SvgText
                key={`xlbl-${i}`}
                x={cx}
                y={height - 10}
                fill={isSelected ? palette.inkPrimary : palette.inkMuted}
                fontSize={9.5}
                textAnchor="middle"
              >
                {labels[i]}
              </SvgText>
            );
          })}
        </Svg>

        {/* Transparent touch targets aligned directly over each bar column */}
        <View
          style={[
            styles.touchRow,
            { left: `${(padL / width) * 100}%`, right: `${(padR / width) * 100}%` },
          ]}
        >
          {values.map((_, i) => (
            <Pressable
              key={`hit-${i}`}
              style={{ flex: 1 }}
              onPress={() => {
                void Haptics.selectionAsync();
                setSelectedIdx((cur) => (cur === i ? null : i));
              }}
              accessibilityRole="button"
              accessibilityLabel={`${labels[i]}: ${Math.round(values[i])}${unit ? ` ${unit}` : ''}`}
            />
          ))}
        </View>
      </View>

      <Text style={styles.axisCaption}>
        Tap any bar to inspect · Date (MM-DD){unit ? ` vs Volume (${unit})` : ''}
      </Text>
    </View>
  );
}

const makeStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    wrap: {
      gap: 8,
    },
    emptyWrap: {
      paddingVertical: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    emptyText: {
      color: colors.inkMuted,
      fontFamily: fonts.bodyRegular,
      fontSize: 12.5,
    },
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 14,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    dot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    legendText: {
      color: colors.inkSecondary,
      fontFamily: fonts.bodyRegular,
      fontSize: 11,
    },
    metaBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: radius.sm,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    metaLabel: {
      color: colors.inkSecondary,
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      fontVariant: ['tabular-nums'],
    },
    metaValue: {
      color: colors.inkPrimary,
      fontFamily: fonts.monoBold,
      fontSize: 11.5,
      fontVariant: ['tabular-nums'],
    },
    touchRow: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      flexDirection: 'row',
    },
    axisCaption: {
      color: colors.inkMuted,
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      textAlign: 'center',
    },
  });
