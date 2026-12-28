import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useGenerateDiet: vi.fn(),
}))
vi.mock('@/lib/activity/emit', () => ({ recordActivityEvent: vi.fn() }))

import { DietGeneratorForm } from '@/components/nutrition/DietGeneratorForm'
import { useGenerateDiet } from '@repo/api-client'

const mutateAsync = vi.fn()
const RESULT = { status: 'success', target_calories: 1200, ai_analysis: '', diet_plan: {} }

beforeEach(() => {
  mutateAsync.mockReset()
  vi.mocked(useGenerateDiet).mockReturnValue({
    mutateAsync,
    isPending: false,
  } as unknown as ReturnType<typeof useGenerateDiet>)
})

async function generate(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Oluştur' }))
}

describe('DietGeneratorForm', () => {
  it('shows which foods were left out and what was not applied', async () => {
    mutateAsync.mockResolvedValue({
      ...RESULT,
      excluded_foods: ['Ceviz', 'Fıstık Ezmesi'],
      notices: ['Bu isteğin tamamını uygulayamadık: “kivi yemem”.'],
    })
    render(<DietGeneratorForm foods={[]} onGenerated={vi.fn()} />)
    await generate()

    expect(await screen.findByText(/Ceviz, Fıstık Ezmesi/)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('kivi yemem')
  })

  it('works with a backend that does not send the new fields', async () => {
    const onGenerated = vi.fn()
    mutateAsync.mockResolvedValue(RESULT)
    render(<DietGeneratorForm foods={[]} onGenerated={onGenerated} />)
    await generate()

    expect(onGenerated).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('does not send a weight loss request for a minor and says why', async () => {
    render(<DietGeneratorForm foods={[]} onGenerated={vi.fn()} />)
    await userEvent.clear(screen.getByLabelText('Yaş'))
    await userEvent.type(screen.getByLabelText('Yaş'), '17')
    await userEvent.selectOptions(screen.getByLabelText('Hedef'), 'cut')
    await generate()

    expect(await screen.findByRole('alert')).toHaveTextContent('18 yaş altı')
    expect(mutateAsync).not.toHaveBeenCalled()
  })
})
