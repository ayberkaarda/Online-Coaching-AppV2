'use client'

// Weight on a real time axis. Every dot is a measurement; the line only joins them, so a long
// gap looks like a long gap.

import type { JSX } from 'react'
import {
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { chartColors, chartTooltipStyle } from '@/design/chart'
import { formatDelta, formatKg, formatNumber } from '@/lib/format'
import type { WeightPoint } from '@/lib/coach/progress'

const toTime = (date: string): number => new Date(`${date}T00:00:00`).getTime()
const shortDate = (time: number): string =>
  new Date(time).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })

/** Whole kilos around the data with a little room, so small changes stay visible but honest. */
function kiloTicks(values: readonly number[]): number[] {
  const low = Math.floor(Math.min(...values) - 0.3)
  const high = Math.ceil(Math.max(...values) + 0.3)
  const step = Math.max(1, Math.ceil((high - low) / 4))
  const ticks: number[] = []
  for (let tick = low; tick < high + step; tick += step) ticks.push(tick)
  return ticks
}

export function WeightChart({ points }: { points: readonly WeightPoint[] }): JSX.Element {
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last) {
    return <p className="py-6 text-base text-fg-muted">Henüz kilo ölçümü yok.</p>
  }

  const data = points.map((point) => ({ time: toTime(point.date), kg: point.kg }))
  const ticks = kiloTicks(points.map((point) => point.kg))
  const isSingle = points.length === 1

  return (
    <figure>
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 16, right: 48, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={chartColors.grid} vertical={false} />
            <XAxis
              dataKey="time"
              type="number"
              scale="time"
              domain={
                isSingle
                  ? [(time: number) => time - 86_400_000, (time: number) => time + 86_400_000]
                  : ['dataMin', 'dataMax']
              }
              ticks={isSingle ? data.map((point) => point.time) : undefined}
              tickFormatter={shortDate}
              tickCount={4}
              stroke={chartColors.axis}
              fontSize={13}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
              padding={{ left: 8, right: 8 }}
            />
            <YAxis
              width={32}
              stroke={chartColors.axis}
              fontSize={13}
              tickLine={false}
              axisLine={false}
              domain={[ticks[0] ?? 'auto', ticks.at(-1) ?? 'auto']}
              ticks={ticks}
              tickFormatter={formatNumber}
            />
            <Tooltip
              contentStyle={chartTooltipStyle}
              labelFormatter={(time) => shortDate(Number(time))}
              formatter={(value) => [formatKg(Number(value)), 'Kilo']}
              isAnimationActive={false}
            />
            <Line
              type="linear"
              dataKey="kg"
              stroke={chartColors.series1}
              strokeWidth={2}
              dot={{ r: 3, fill: chartColors.series1, strokeWidth: 0 }}
              activeDot={{ r: 5, strokeWidth: 0 }}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="kg"
                content={({ x, y, index, value }) =>
                  index === data.length - 1 ? (
                    <text
                      x={Number(x) + 10}
                      y={Number(y) + 5}
                      className="fill-fg font-mono text-base font-bold"
                    >
                      {formatNumber(Number(value))}
                    </text>
                  ) : null
                }
              />
            </Line>
          </LineChart>
        </ResponsiveContainer>
      </div>
      {isSingle ? <p className="text-sm text-fg-muted">Çizgi ikinci ölçümde başlar.</p> : null}
      <figcaption className="sr-only">
        {isSingle
          ? `Tek kilo ölçümü: ${formatKg(first.kg)}.`
          : `${points.length} kilo ölçümü. İlki ${formatKg(first.kg)}, sonuncusu ${formatKg(last.kg)}, fark ${formatDelta(last.kg - first.kg)}.`}
      </figcaption>
    </figure>
  )
}
