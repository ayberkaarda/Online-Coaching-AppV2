// Weight over time: one thin line, dots where something was measured, the newest value marked.
// Touch or drag to read a day; the list under it on the progress tab is the same data as text.

import type { ProgressTrend } from '@repo/api-client'
import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Line, Path } from 'react-native-svg'

import { joinSegments, nearestPoint, weightScale, type ChartPoint } from '../../lib/chart'
import { formatNumber, formatWeightChange, parseDay, shortDate } from '../../lib/format'
import { useTheme } from '../../lib/theme'
import { Body, Mono } from '../ui'

const HEIGHT = 168
const TOP = 10
const BOTTOM = 10
const LEFT = 8
/** Room for the tick labels on the right. */
const RIGHT = 40

export function WeightChart({ trend }: { trend: ProgressTrend }) {
  const theme = useTheme()
  const [width, setWidth] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)

  const points: ChartPoint[] = trend.points.flatMap((point, day) =>
    point.weight_kg === null ? [] : [{ day, value: point.weight_kg, date: point.date }]
  )
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last) return null

  const scale = weightScale(points.map((point) => point.value))
  // Starts at the first measurement: an empty left half would only say "no data" twice.
  const days = Math.max(1, last.day - first.day)
  const plot = Math.max(1, width - LEFT - RIGHT)
  const x = (day: number) => LEFT + ((day - first.day) / days) * plot
  const y = (value: number) =>
    TOP + ((scale.max - value) / (scale.max - scale.min)) * (HEIGHT - TOP - BOTTOM)

  const shown = points.find((point) => point.date === selected) ?? last
  const pick = (locationX: number) =>
    setSelected(nearestPoint(points, first.day + ((locationX - LEFT) / plot) * days)?.date ?? null)

  const summary =
    points.length === 1
      ? 'Çizgi ikinci ölçümde başlar.'
      : `${shortDate(parseDay(first.date))} gününden beri ${formatWeightChange(last.value - first.value)}`

  return (
    <View style={{ gap: 12 }}>
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <Mono variant="monoXl">{formatNumber(shown.value, 1)}</Mono>
          <Body color="textSecondary">{`kg, ${shortDate(parseDay(shown.date))}`}</Body>
        </View>
        <Body variant="bodySm" color="textSecondary">
          {summary}
        </Body>
      </View>
      {points.length > 1 ? (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Kilo grafiği. ${points.length} ölçüm. İlk ${formatNumber(first.value, 1)}, son ${formatNumber(last.value, 1)} kilogram.`}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(event) => pick(event.nativeEvent.locationX)}
          onResponderMove={(event) => pick(event.nativeEvent.locationX)}
          style={{ height: HEIGHT }}
        >
          {width > 0 ? (
            <View style={{ pointerEvents: 'none' }}>
              <Svg width={width} height={HEIGHT}>
                {scale.ticks.map((tick) => (
                  <Line
                    key={tick}
                    x1={0}
                    x2={width - RIGHT + 6}
                    y1={y(tick)}
                    y2={y(tick)}
                    stroke={theme.colors.border}
                    strokeWidth={1}
                  />
                ))}
                {shown !== last ? (
                  <Line
                    x1={x(shown.day)}
                    x2={x(shown.day)}
                    y1={TOP}
                    y2={HEIGHT - BOTTOM}
                    stroke={theme.colors.borderControl}
                    strokeWidth={1}
                  />
                ) : null}
                {joinSegments(points).map((segment) => (
                  <Path
                    key={segment[0]?.date}
                    d={segment
                      .map(
                        (point, index) => `${index ? 'L' : 'M'}${x(point.day)} ${y(point.value)}`
                      )
                      .join('')}
                    fill="none"
                    stroke={theme.colors.accent}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ))}
                {points.map((point) =>
                  point === shown ? (
                    <Circle
                      key={point.date}
                      cx={x(point.day)}
                      cy={y(point.value)}
                      r={6}
                      fill={theme.colors.accent}
                    />
                  ) : points.length <= 45 ? (
                    <Circle
                      key={point.date}
                      cx={x(point.day)}
                      cy={y(point.value)}
                      r={2.5}
                      fill={theme.colors.accent}
                    />
                  ) : null
                )}
              </Svg>
              {scale.ticks.map((tick) => (
                <Mono
                  key={tick}
                  variant="caption"
                  color="textSecondary"
                  maxFontSizeMultiplier={1.2}
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: y(tick) - 9,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {formatNumber(tick, 1)}
                </Mono>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      {points.length > 1 ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginTop: -8,
            marginRight: RIGHT - 6,
          }}
        >
          {[first, last].map((point) => (
            <Body key={point.date} variant="caption" color="textSecondary">
              {shortDate(parseDay(point.date))}
            </Body>
          ))}
        </View>
      ) : null}
    </View>
  )
}
