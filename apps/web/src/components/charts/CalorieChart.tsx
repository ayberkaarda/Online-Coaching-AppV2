'use client'

// Calories per day against the coach's target. A day without a record has no bar and says so
// in the tooltip and the caption; it is not a zero.

import type { JSX } from 'react'
import { Bar, BarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { chartColors, chartTooltipStyle } from '@/design/chart'
import type { NutritionDay } from '@/lib/coach/week'
import { formatInteger } from '@/lib/format'

export interface CalorieChartProps {
  days: readonly NutritionDay[]
  target: number | null
}

const weekday = (date: string, style: 'short' | 'long'): string =>
  new Date(`${date}T00:00:00`).toLocaleDateString('tr-TR', { weekday: style })

export function CalorieChart({ days, target }: CalorieChartProps): JSX.Element {
  const logged = days.filter((day) => day.kcal !== null)
  if (logged.length === 0) {
    return <p className="py-6 text-base text-fg-muted">Son 7 günde beslenme kaydı yok.</p>
  }

  const highest = Math.max(target ?? 0, ...logged.map((day) => day.kcal ?? 0))
  const missing = days.length - logged.length

  return (
    <figure>
      <div className="h-40 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={days.map((day) => ({ date: day.date, kcal: day.kcal }))}
            margin={{ top: 16, right: target === null ? 0 : 60, left: 0, bottom: 0 }}
          >
            <XAxis
              dataKey="date"
              tickFormatter={(date: string) => weekday(date, 'short')}
              stroke={chartColors.axis}
              fontSize={13}
              tickLine={false}
              axisLine={{ stroke: chartColors.grid }}
              interval={0}
            />
            <YAxis hide domain={[0, highest]} />
            <Tooltip
              contentStyle={chartTooltipStyle}
              cursor={{ fill: chartColors.grid, fillOpacity: 0.5 }}
              labelFormatter={(date) => weekday(String(date), 'long')}
              formatter={(value) => [`${formatInteger(Number(value))} kcal`, 'Kalori']}
              isAnimationActive={false}
            />
            <Bar
              dataKey="kcal"
              fill={chartColors.series1}
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            />
            {target === null ? null : (
              <ReferenceLine
                y={target}
                stroke="rgb(var(--color-fg))"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                label={({ viewBox }: { viewBox?: { x?: number; y?: number; width?: number } }) => (
                  <text
                    x={(viewBox?.x ?? 0) + (viewBox?.width ?? 0) + 8}
                    y={(viewBox?.y ?? 0) - 2}
                    className="fill-fg-muted text-sm"
                  >
                    hedef
                    <tspan
                      x={(viewBox?.x ?? 0) + (viewBox?.width ?? 0) + 8}
                      dy="1.2em"
                      className="fill-fg font-mono font-bold"
                    >
                      {formatInteger(target)}
                    </tspan>
                  </text>
                )}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {missing > 0 ? <p className="mt-1 text-sm text-fg-muted">{missing} gün kayıt yok.</p> : null}
      <figcaption className="sr-only">
        {days
          .map(
            (day) =>
              `${weekday(day.date, 'long')} ${day.kcal === null ? 'kayıt yok' : `${formatInteger(day.kcal)} kcal`}`
          )
          .join(', ')}
        {target === null ? '. Hedef belirlenmedi.' : `. Hedef ${formatInteger(target)} kcal.`}
      </figcaption>
    </figure>
  )
}
