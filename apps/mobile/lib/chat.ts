// When a message counts as read. Pure, tested with node.

interface ThreadMessage {
  id: string
  receiver_id: string
  read_at: string | null
}

export interface ThreadView {
  /** The thread is the screen in front. */
  focused: boolean
  /** The app is in the foreground. */
  active: boolean
  /** Id of the lowest message on the screen. */
  lowestVisibleId: string | null
}

/**
 * Loaded messages that the viewer has now seen: the thread is open in front of them and shows
 * the newest message. Scrolled up, everything stays unread until they come back down.
 */
export function messagesToMarkRead(
  newestFirst: readonly ThreadMessage[],
  userId: string,
  view: ThreadView
): string[] {
  const newest = newestFirst[0]
  if (!view.focused || !view.active || !newest || view.lowestVisibleId !== newest.id) return []
  return newestFirst
    .filter((message) => message.receiver_id === userId && !message.read_at)
    .map((message) => message.id)
}
