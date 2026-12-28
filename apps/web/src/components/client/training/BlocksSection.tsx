'use client'

import type { JSX } from 'react'

import { useMesocycles } from '@repo/api-client'

import { BlockWeeks } from '@/components/training/BlockWeeks'
import { GOAL_LABELS } from '@/components/training/labels'
import { EmptyState, QueryState, SkeletonTable } from '@/components/ui'

/** The blocks the coach planned, in order. Only the coach changes them. */
export function BlocksSection({ clientId }: { clientId: string }): JSX.Element {
  const blocksQuery = useMesocycles(clientId)
  const blocks = blocksQuery.data ?? []
  const totalWeeks = blocks.reduce((sum, block) => sum + block.weeks, 0)

  return (
    <section aria-labelledby="blocks-title" className="max-w-3xl space-y-3">
      <h2 id="blocks-title" className="text-20 font-bold text-fg">
        Antrenman blokları
      </h2>
      <QueryState
        isLoading={blocksQuery.isLoading}
        isError={blocksQuery.isError}
        error={blocksQuery.error}
        onRetry={() => void blocksQuery.refetch()}
        skeleton={<SkeletonTable rows={3} cols={2} />}
      >
        {blocks.length === 0 ? (
          <EmptyState
            title="Henüz blok yok"
            description="Koçun programını dönemlere ayırınca sırası ve süresi burada görünür."
          />
        ) : (
          <>
            <p className="text-base text-fg-muted">
              Koçun programını {blocks.length} bloğa ayırdı, toplam {totalWeeks} hafta.
            </p>
            <ol className="divide-y divide-border border-y border-border">
              {blocks.map((block) => (
                <li key={block.id} className="space-y-2 py-4">
                  <h3 className="text-base font-bold [overflow-wrap:anywhere] text-fg">
                    {block.name}
                  </h3>
                  <BlockWeeks weeks={block.weeks} deloadWeek={block.deload_week} />
                  <p className="text-base text-fg-muted">
                    {GOAL_LABELS[block.goal]}, {block.weeks} hafta
                    {block.deload_week ? `, ${block.deload_week}. hafta hafif` : ''}
                  </p>
                </li>
              ))}
            </ol>
          </>
        )}
      </QueryState>
    </section>
  )
}
