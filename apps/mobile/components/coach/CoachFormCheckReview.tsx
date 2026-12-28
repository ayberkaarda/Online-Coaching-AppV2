// Forms of one client: the waiting one next to the form before it, the answer, then the past.

import { useFormChecks, useReviewFormCheck, type FormCheckWithUrls } from '@repo/api-client'
import { useState } from 'react'
import { View } from 'react-native'

import { formatNumber, relativeDay, shortDate } from '../../lib/format'
import { FormHistory, formWeightText } from '../form/FormHistory'
import { PosePhoto } from '../form/PosePhoto'
import {
  Body,
  Button,
  ChipGroup,
  ErrorState,
  Heading,
  Input,
  SectionHeader,
  SkeletonRows,
  type ChipOption,
} from '../ui'

type Pose = 'front' | 'back'
const POSES: ChipOption<Pose>[] = [
  { value: 'front', label: 'Ön' },
  { value: 'back', label: 'Arka' },
]

const photoOf = (form: FormCheckWithUrls, pose: Pose): string | null =>
  pose === 'front' ? form.frontPoseSignedUrl : form.backPoseSignedUrl
const hasPose = (form: FormCheckWithUrls | undefined, pose: Pose): boolean =>
  pose === 'front' ? Boolean(form?.front_pose_path) : Boolean(form?.back_pose_path)
const caption = (form: FormCheckWithUrls): string =>
  `${shortDate(new Date(form.created_at))}, ${formatNumber(form.current_weight, 1)} kg`

interface PendingFormProps {
  form: FormCheckWithUrls
  before?: FormCheckWithUrls
  draft: string
  onDraft: (text: string) => void
}

function PendingForm({ form, before, draft, onDraft }: PendingFormProps) {
  const review = useReviewFormCheck()
  const [pose, setPose] = useState<Pose>('front')
  const answer = draft.trim()

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 2 }}>
        <Heading variant="displayMd">{`${relativeDay(new Date(form.created_at))} geldi`}</Heading>
        <Body color="textSecondary">{formWeightText(form, before)}</Body>
      </View>
      {hasPose(form, 'back') ? (
        <ChipGroup label="Poz" options={POSES} value={pose} onChange={setPose} />
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {before && hasPose(before, pose) ? (
          <PosePhoto
            key={`${before.id}${pose}`}
            url={photoOf(before, pose)}
            label={caption(before)}
          />
        ) : null}
        <PosePhoto key={`${form.id}${pose}`} url={photoOf(form, pose)} label={caption(form)} />
        {before && hasPose(before, pose) ? null : <View style={{ flex: 1 }} />}
      </View>
      {form.notes ? <Body>{`“${form.notes}”`}</Body> : null}
      <Input
        label="Yanıtın"
        placeholder="Ne iyi, neyi değiştirsin?"
        value={draft}
        onChangeText={onDraft}
        multiline
        style={{ minHeight: 104, textAlignVertical: 'top' }}
        editable={!review.isPending}
      />
      <Button
        title="Yanıtı gönder"
        size="lg"
        pending={review.isPending}
        disabled={answer.length === 0}
        onPress={() =>
          review.mutate(
            { formCheckId: form.id, clientId: form.client_id, coachFeedback: answer },
            { onSuccess: () => onDraft('') }
          )
        }
      />
    </View>
  )
}

interface CoachFormCheckReviewProps {
  clientId: string
  /** Answers being written, by form id. They live above, so changing the section keeps them. */
  drafts: Record<string, string>
  onDraft: (formId: string, text: string) => void
}

export function CoachFormCheckReview({ clientId, drafts, onDraft }: CoachFormCheckReviewProps) {
  const query = useFormChecks(clientId)
  if (query.isLoading) return <SkeletonRows rows={5} label="Formlar yükleniyor" />
  if (query.isError) {
    return <ErrorState message="Formlar yüklenemedi" onRetry={() => void query.refetch()} />
  }

  const forms = query.data ?? []
  const past = forms.filter((form) => form.status !== 'pending')
  // Oldest first, like the queue.
  const waiting = forms.filter((form) => form.status === 'pending').reverse()

  if (forms.length === 0) return <Body color="textSecondary">Henüz form göndermedi.</Body>

  return (
    <View style={{ gap: 36 }}>
      {waiting.length === 0 ? <Body color="textSecondary">Yanıt bekleyen form yok.</Body> : null}
      {waiting.map((form) => (
        <PendingForm
          key={form.id}
          form={form}
          before={forms[forms.indexOf(form) + 1]}
          draft={drafts[form.id] ?? ''}
          onDraft={(text) => onDraft(form.id, text)}
        />
      ))}
      {past.length > 0 ? (
        <View style={{ gap: 16 }}>
          <SectionHeader title="Geçmiş" />
          <FormHistory forms={past} viewer="coach" />
        </View>
      ) : null}
    </View>
  )
}
