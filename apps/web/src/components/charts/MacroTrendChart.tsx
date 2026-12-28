'use client'

import type { JSX } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { DailyLog } from '@repo/types'

import { chartColors, chartTooltipStyle } from '@/design/chart'

const DAYS = 14
const SERIES = [
  { key: 'protein', label: 'Protein', color: chartColors.series1 },
  { key: 'carb', label: 'Karbonhidrat', color: chartColors.series2 },
  { key: 'fat', label: 'Yağ', color: chartColors.series3 },
] as const

/** Grams of each macro in the last 14 reports. `reports` comes newest first. */
export function MacroTrendChart({ reports }: { reports: readonly DailyLog[] }): JSX.Element {
  const data = reports
    .slice(0, DAYS)
    .map((report) => ({
      date: new Date(`${report.log_date}T00:00:00`).toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'short',
      }),
      protein: report.macros.protein,
      carb: report.macros.carb,
      fat: report.macros.fat,
    }))
    .reverse()

  if (data.length === 0) {
    return <p className="py-4 text-base text-fg-muted">Henüz günlük rapor girmedi.</p>
  }

  return (
    <figure>
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid stroke={chartColors.grid} vertical={false} />
            <XAxis
              dataKey="date"
              stroke={chartColors.axis}
              fontSize={13}
              tickLine={false}
              axisLine={false}
              minTickGap={16}
            />
            <YAxis
              stroke={chartColors.axis}
              fontSize={13}
              tickLine={false}
              axisLine={false}
              unit=" g"
            />
            <Tooltip
              contentStyle={chartTooltipStyle}
              cursor={{ fill: chartColors.grid, fillOpacity: 0.5 }}
              formatter={(value) => `${String(value)} g`}
              isAnimationActive={false}
            />
            <Legend wrapperStyle={{ fontSize: '14px', paddingTop: '8px' }} />
            {SERIES.map((series, index) => (
              <Bar
                key={series.key}
                dataKey={series.key}
                name={series.label}
                stackId="macros"
                fill={series.color}
                // A thin gap in the page colour keeps the stacked parts apart.
                stroke="rgb(var(--color-canvas))"
                strokeWidth={1}
                radius={index === SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                maxBarSize={32}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        Son {data.length} raporun protein, karbonhidrat ve yağ gramları.
      </figcaption>
    </figure>
  )
}
