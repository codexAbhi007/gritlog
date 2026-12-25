import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { useTheme, useThemedStyles, type ThemePalette } from '../../theme/ThemeContext';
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

export function ColumnBarChart({
  labels,
  values,
  color,
  height = 156,
}: {
  labels: string[];
  values: number[];
  color: string;
  height?: number;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(makeStyles);

  if (values.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyText}>No workout volume logged in this range.</Text>
      </View>
    );
  }

  const width = 310;
  const padL = 12;
  const padR = 12;
  const padT = 14;
  const padB = 24;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const maxV = Math.max(...values, 1);
  const slotW = innerW / values.length;
  const barW = Math.min(28, Math.max(8, slotW * 0.56));

  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
      <Line
        x1={padL}
        y1={padT + innerH}
        x2={width - padR}
        y2={padT + innerH}
        stroke={palette.borderSubtle}
        strokeWidth={1}
      />
      {values.map((v, i) => {
        const barH = Math.max(4, (v / maxV) * innerH);
        const x = padL + i * slotW + (slotW - barW) / 2;
        const y = padT + innerH - barH;
        return (
          <Rect
            key={`bar-${i}`}
            x={x}
            y={y}
            width={barW}
            height={barH}
            rx={4}
            fill={color}
          />
        );
      })}
      <SvgText x={padL} y={height - 6} fill={palette.inkMuted} fontSize={9}>
        {labels[0]}
      </SvgText>
      {labels.length > 1 && (
        <SvgText x={width - padR} y={height - 6} fill={palette.inkMuted} fontSize={9} textAnchor="end">
          {labels[labels.length - 1]}
        </SvgText>
      )}
    </Svg>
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
  });
