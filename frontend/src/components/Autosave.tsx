'use client'

import { GHOST_BUTTON } from '#/components/Form'
import { useCallback, useEffect, useRef, useState } from 'react'

/** How long to wait after the last change before saving. */
export const SAVE_DELAY_MS = 1000

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

/*
 * Answers changed in this tab live here in the module, by store key, rather
 * than in a component, so they outlast it:
 * - Answers that didn't save when you left the page are sent again when you
 *   come back, and the tab asks before closing until they're saved.
 * - Coming back shows your latest answers, even when Next.js shows an older
 *   copy of the page, as it does after the Back button.
 * Only event handlers and effects write to them, so they stay empty on the
 * server, where they'd be shared between visitors.
 */
type Store = {
  /** Whose answers these are. They're dropped when someone else signs in. */
  userId: string | null
  /** Every answer changed in this tab, by id. */
  changed: Map<string, unknown>
  /** The ones that haven't saved yet. */
  unsaved: Map<string, unknown>
}

const stores = new Map<string, Store>()

/** The store for `key`, emptied first if it holds someone else's answers. */
function storeFor(key: string, userId: string | null): Store {
  let store = stores.get(key)
  if (!store || store.userId !== userId) {
    store = { userId, changed: new Map(), unsaved: new Map() }
    stores.set(key, store)
    updateUnloadWarning()
  }
  return store
}

function warnBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault()
}

/**
 * Asks before closing the tab or reloading while any answers aren't saved.
 * This stays on after leaving their page, until they save.
 */
function updateUnloadWarning() {
  if ([...stores.values()].some((store) => store.unsaved.size > 0)) {
    window.addEventListener('beforeunload', warnBeforeUnload)
  } else {
    window.removeEventListener('beforeunload', warnBeforeUnload)
  }
}

/**
 * Saves answers a moment after the last change, by calling `save` with the
 * ones that changed, by id. Answers that don't save are kept and sent again
 * with the next save, or when the page opens again.
 *
 * `key` names the store, one per kind of answers. `save` should keep the same
 * identity between renders. `changed` is every answer this person changed in
 * this tab, to put over the saved answers when the page opens.
 */
export function useAutosave<T>(
  key: string,
  userId: string | null,
  save: (answers: Record<string, T>) => Promise<{ ok: boolean }>,
) {
  // Read once while rendering. Only the handlers and effects below write.
  const [changed] = useState(() => {
    const store = stores.get(key)
    return store?.userId === userId
      ? (Object.fromEntries(store.changed) as Record<string, T>)
      : {}
  })
  const [status, setStatus] = useState<SaveStatus>(() => {
    const store = stores.get(key)
    return store?.userId === userId && store.unsaved.size > 0 ? 'error' : 'idle'
  })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const saveNow = useCallback(async () => {
    clearTimeout(timer.current)
    const store = storeFor(key, userId)
    if (store.unsaved.size === 0) return
    const sending = new Map(store.unsaved)
    setStatus('saving')

    let ok = false
    try {
      ok = (await save(Object.fromEntries(sending) as Record<string, T>)).ok
    } catch (error) {
      // e.g. offline
      console.error('Saving answers failed:', error)
    }
    // Someone else signed in while it was sending.
    if (stores.get(key) !== store) return
    if (!ok) {
      setStatus('error')
      return
    }
    // Forget what was saved, unless it changed again while saving.
    for (const [id, answer] of sending) {
      if (store.unsaved.get(id) === answer) store.unsaved.delete(id)
    }
    updateUnloadWarning()
    if (store.unsaved.size === 0) setStatus('saved')
  }, [key, userId, save])

  const queueSave = useCallback(
    (id: string, answer: T) => {
      const store = storeFor(key, userId)
      store.changed.set(id, answer)
      store.unsaved.set(id, answer)
      updateUnloadWarning()
      setStatus('saving')
      clearTimeout(timer.current)
      timer.current = setTimeout(() => void saveNow(), SAVE_DELAY_MS)
    },
    [key, userId, saveNow],
  )

  useEffect(() => {
    // Sends anything that didn't save last time, and forgets someone else's
    // answers from earlier in this tab.
    const retry = setTimeout(() => void saveNow())
    return () => {
      clearTimeout(retry)
      // Save right away when leaving the page for another one in the app.
      void saveNow()
    }
  }, [saveNow])

  return { status, changed, queueSave, saveNow }
}

export function SaveMessage({
  status,
  onRetry,
}: {
  status: SaveStatus
  onRetry: () => void
}) {
  if (status === 'error') {
    return (
      <div
        role="alert"
        className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2"
      >
        <p className="font-semibold text-late">Your changes didn’t save.</p>
        <button type="button" onClick={onRetry} className={GHOST_BUTTON}>
          Try again
        </button>
      </div>
    )
  }
  // Takes up its line even when empty, so content below doesn't jump when it
  // appears. A status region, so screen readers announce "Saved" (WCAG 4.1.3).
  return (
    <p role="status" className="mt-5 min-h-[1lh] text-small text-ink-2">
      {status === 'saving' && 'Saving…'}
      {status === 'saved' && 'Saved'}
    </p>
  )
}
