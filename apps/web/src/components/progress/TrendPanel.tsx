'use client'

// Weight and body measurements over 7, 30 or 90 days. The client and the coach see the same
// series; it comes from one query (`useProgressTrend`).

import type { JSX } from 'react'
import { useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  DEFAULT_TREND_RANGE_DAYS,
  PROGRESS_METRICS,
  TREND_RANGE_DAYS,
  summarizeMetric,
  useProgressTrend,
  type ProgressMetricKey,
  type ProgressMetricMeta,
  type TrendRangeDays,
} from '@repo/api-client'

import { ChipFilter, QueryState, Skeleton, field } from '@/components/ui'
import { chartColors, chartTooltipStyle } from '@/design/chart'
import { formatDayMonth, formatDelta, formatNumber } from '@/lib/format'

export function TrendPanel({ clientId }: { clientId: string }): JSX.Element {
  const [rangeDays, setRangeDays] = useState<TrendRangeDays>(DEFAULT_TREND_RANGE_DAYS)
  const [metricKey, setMetricKey] = useState<ProgressMetricKey>('weight_kg')
  const metric = PROGRESS_METRICS.find((item) => item.key === metricKey) ?? PROGRESS_METRICS[0]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <ChipFilter
          label="Trend aralığı"
          value={String(rangeDays)}
          onChange={(value) =>
            setRangeDays(TREND_RANGE_DAYS.find((days) => String(days) === value) ?? rangeDays)
          }
          options={TREND_RANGE_DAYS.map((days) => ({ value: String(days), label: `${days} gün` }))}
        />
        <div className="w-44">
          <label htmlFor="progress-metric" className="sr-only">
            Grafik metriği
          </label>
          <select
            id="progress-metric"
            value={metricKey}
            onChange={(e) => setMetricKey(e.target.value as ProgressMetricKey)}
            className={field}
          >
            {PROGRESS_METRICS.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label} ({item.unit})
              </option>
            ))}
          </select>
        </div>
      </div>
      <ProgressTrendChart clientId={clientId} rangeDays={rangeDays} metric={metric} />
    </div>
  )
}

interface ProgressTrendChartProps {
  clientId: string
  rangeDays: TrendRangeDays
  metric: ProgressMetricMeta
}

function ProgressTrendChart({ clientId, rangeDays, metric }: ProgressTrendChartProps): JSX.Element {
  const { data: trend, isLoading, isError, error, refetch } = useProgressTrend(clientId, rangeDays)

  const summary = trend ? summarizeMetric(trend, metric.key) : null

  return (
    <QueryState
      isLoading={isLoading}
      isError={isError}
      error={error}
      isEmpty={trend !== undefined && trend.measuredDays === 0}
      skeleton={<Skeleton className="h-[21.5rem] w-full sm:h-[20.25rem]" />}
      emptyMessage="Seçili aralıkta kayıtlı ölçüm yok."
      onRetry={() => void refetch()}
    >
      {trend && summary ? (
        <div className="space-y-3">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm text-fg-muted">
            <span>Seçili aralıkta {trend.measuredDays} ölçüm günü kayıtlı.</span>
            {summary.last ? (
              <span className="text-base font-bold text-fg">
                Son ölçüm {formatDayMonth(summary.last.date)}, {formatNumber(summary.last.value)}{' '}
                {metric.unit}
                {summary.delta !== null && summary.count > 1 ? (
                  <span className="font-normal text-fg-muted">
                    , ilkinden {formatDelta(summary.delta, metric.unit)}
                  </span>
                ) : null}
              </span>
            ) : (
              <span>Bu aralıkta {metric.label.toLocaleLowerCase('tr-TR')} ölçümü yok.</span>
            )}
          </p>

          <figure>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend.points} margin={{ top: 5, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke={chartColors.grid} vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke={chartColors.axis}
                    fontSize={13}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    stroke={chartColors.axis}
                    fontSize={13}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatNumber}
                    domain={['dataMin - 1', 'dataMax + 1']}
                  />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey={metric.key}
                    name={`${metric.label} (${metric.unit})`}
                    // Days without a measurement stay a gap. Set explicitly instead of relying
                    // on the library default; progress-trend.test.tsx reads the drawn path.
                    connectNulls={false}
                    stroke={chartColors.series1}
                    fill={chartColors.series1}
                    fillOpacity={0.12}
                    strokeWidth={2}
                    dot={{ r: 4, fill: chartColors.series1 }}
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <figcaption className="sr-only">
              {metric.label} trendi, son {trend.rangeDays} gün. {trend.measuredDays} ölçüm günü.
              {summary.first && summary.last
                ? ` İlk ölçüm ${summary.first.value} ${metric.unit}, son ölçüm ${summary.last.value} ${metric.unit}.`
                : ''}{' '}
              Ölçüm yapılmayan günlerde çizgi kesilir; ara değer üretilmez.
            </figcaption>
          </figure>
        </div>
      ) : null}
    </QueryState>
  )
}
