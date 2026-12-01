import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useAuth } from '../../../app/AuthContext'
import { ApiError } from '../../../lib/api'
import {
  deactivateGuide,
  deleteGuide,
  listGuideAccounts,
  reactivateGuide,
  renameGuide,
  type GuideAccount,
  type GuideDutyStatus,
} from '../../../lib/coordinator-api'
import PageHeader from '../../booking/components/PageHeader'
import StatusBadge from '../../booking/components/StatusBadge'
import StatusCard from '../../booking/components/StatusCard'
import type { StatusTone } from '../../booking/lib/booking-status'
import ConfirmAction from '../components/ConfirmAction'
import { useCoordinatorSummary } from '../lib/coordinator-summary'
import { dispatchErrorMessage, type Notice } from '../lib/dispatch'
import { primaryButtonClass, secondaryButtonClass } from '../lib/ui'

type Tab = 'active' | 'deactivated'

const tabs: { id: Tab; label: string; empty: string }[] = [
  {
    id: 'active',
    label: 'Active',
    empty:
      'No active guides. Guides appear here once their account request is approved.',
  },
  {
    id: 'deactivated',
    label: 'Deactivated',
    empty: 'No guide accounts are deactivated.',
  },
]

const dutyBadge: Record<GuideDutyStatus, { label: string; tone: StatusTone }> =
  {
    AVAILABLE: { label: 'In queue', tone: 'success' },
    ASSIGNED: { label: 'On a trek', tone: 'pending' },
    OFF_DUTY: { label: 'Off duty', tone: 'pending' },
  }

const MAX_FULL_NAME_LENGTH = 150

type ListState =
  | { status: 'loading' }
  | { status: 'loaded'; guides: GuideAccount[] }
  | { status: 'error' }

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value))
}

function matchesSearch(guide: GuideAccount, search: string) {
  const query = search.trim().toLowerCase()
  return (
    !query ||
    guide.fullName.toLowerCase().includes(query) ||
    guide.email.toLowerCase().includes(query)
  )
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError && error.code === 'GUIDE_ON_TREK') {
    return 'This guide is on an assigned trek. Complete the trek before deactivating them.'
  }
  return dispatchErrorMessage(error, fallback)
}

export default function GuideAccountsPage() {
  const { user } = useAuth()
  const { refresh: refreshSummary } = useCoordinatorSummary()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab =
    tabs.find((tab) => tab.id === searchParams.get('status')) ?? tabs[0]
  const [state, setState] = useState<ListState>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadGuides() {
      try {
        const idToken = await user!.getIdToken()
        const guides = await listGuideAccounts(idToken)
        if (isCurrent) setState({ status: 'loaded', guides })
      } catch {
        if (isCurrent) setState({ status: 'error' })
      }
    }

    void loadGuides()
    return () => {
      isCurrent = false
    }
  }, [user, reloadKey])

  // Runs one account action, then shows its outcome and reloads the list.
  // Resolves to whether the action succeeded.
  async function run(
    action: (idToken: string) => Promise<Notice>,
    fallback: string,
  ) {
    setNotice(null)
    try {
      const idToken = await user!.getIdToken()
      setNotice(await action(idToken))
      return true
    } catch (error) {
      setNotice({ tone: 'error', text: errorMessage(error, fallback) })
      return false
    } finally {
      setReloadKey((key) => key + 1)
      refreshSummary()
    }
  }

  const handlers: RowHandlers = {
    rename: (guide, fullName) =>
      run(async (idToken) => {
        const updated = await renameGuide(idToken, guide.id, fullName)
        return { tone: 'success', text: `Name updated to ${updated.fullName}.` }
      }, 'We couldn’t update the name. Please try again.'),
    deactivate: async (guide) => {
      await run(async (idToken) => {
        const result = await deactivateGuide(idToken, guide.id)
        return result.loginDisabled
          ? {
              tone: 'success',
              text: `${guide.fullName}’s account is deactivated. They left the queue and can no longer sign in to the guide app.`,
            }
          : {
              tone: 'error',
              text: `${guide.fullName}’s account is deactivated and TrailSync refuses their requests, but their guide app login couldn’t be disabled. Disable it in Firebase Console › Authentication.`,
            }
      }, 'We couldn’t deactivate this guide. Please try again.')
    },
    reactivate: async (guide) => {
      await run(async (idToken) => {
        const result = await reactivateGuide(idToken, guide.id)
        return result.loginEnabled
          ? {
              tone: 'success',
              text: `${guide.fullName}’s account is active again. They can sign in and report in from the guide app.`,
            }
          : {
              tone: 'error',
              text: `${guide.fullName}’s account is active again, but their guide app login couldn’t be re-enabled. Enable it in Firebase Console › Authentication.`,
            }
      }, 'We couldn’t reactivate this guide. Please try again.')
    },
    remove: async (guide) => {
      await run(async (idToken) => {
        const result = await deleteGuide(idToken, guide.id)
        return result.loginDeleted
          ? {
              tone: 'success',
              text: `${guide.fullName}’s account was deleted. The email can be used to apply again.`,
            }
          : {
              tone: 'error',
              text: `${guide.fullName}’s account was deleted, but their guide app login couldn’t be removed. Delete it in Firebase Console › Authentication.`,
            }
      }, 'We couldn’t delete this guide. Please try again.')
    },
  }

  const guides = state.status === 'loaded' ? state.guides : []
  const inTab = guides.filter((guide) =>
    activeTab.id === 'active' ? !guide.deactivatedAt : guide.deactivatedAt,
  )
  const shown = inTab.filter((guide) => matchesSearch(guide, search))
  const count = (tab: Tab) =>
    guides.filter((guide) =>
      tab === 'active' ? !guide.deactivatedAt : guide.deactivatedAt,
    ).length

  return (
    <>
      <PageHeader eyebrow="Coordinator" title="Manage guides">
        Correct a guide’s name, or deactivate a guide who no longer works with
        TrailSync. Deactivating keeps their trek history and can be undone. Only
        guides with no trek history can be deleted permanently.
      </PageHeader>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          aria-label="Account status"
          className="inline-flex self-start rounded-xl border border-[#d5e1da] bg-white p-1"
          role="tablist"
        >
          {tabs.map((tab) => (
            <button
              aria-selected={tab.id === activeTab.id}
              className={`rounded-lg px-4 py-2 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] ${tab.id === activeTab.id ? 'bg-[#477a69] text-white' : 'text-[#52675e] hover:bg-[#f3f6f2]'}`}
              key={tab.id}
              onClick={() => {
                setNotice(null)
                setSearchParams({ status: tab.id })
              }}
              role="tab"
              type="button"
            >
              {tab.label}
              {state.status === 'loaded' && ` (${count(tab.id)})`}
            </button>
          ))}
        </div>
        <label className="sm:w-72">
          <span className="sr-only">Search guides</span>
          <input
            className="block w-full rounded-lg border border-[#d5e1da] bg-white px-3 py-2 text-sm text-[#173a2e] placeholder:text-[#8a9b93] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email"
            type="search"
            value={search}
          />
        </label>
      </div>

      {notice && (
        <p
          className={`mb-5 rounded-xl border px-4 py-3 text-sm font-semibold ${notice.tone === 'success' ? 'border-[#b9d8c8] bg-[#eef7f1] text-[#006b43]' : 'border-rose-200 bg-rose-50 text-rose-700'}`}
          role={notice.tone === 'error' ? 'alert' : 'status'}
        >
          {notice.text}
        </p>
      )}

      {state.status === 'loading' && (
        <StatusCard role="status">Loading guides…</StatusCard>
      )}
      {state.status === 'error' && (
        <StatusCard title="Guides couldn’t load">
          We couldn’t load the guide accounts. Please try again later.
        </StatusCard>
      )}
      {state.status === 'loaded' && inTab.length === 0 && (
        <StatusCard title="Nothing here">{activeTab.empty}</StatusCard>
      )}
      {state.status === 'loaded' && inTab.length > 0 && shown.length === 0 && (
        <StatusCard title="No matches">
          No guides match “{search.trim()}”.
        </StatusCard>
      )}
      {shown.length > 0 && (
        <ul className="grid gap-3">
          {shown.map((guide) => (
            <GuideAccountRow guide={guide} handlers={handlers} key={guide.id} />
          ))}
        </ul>
      )}
    </>
  )
}

type RowHandlers = {
  rename: (guide: GuideAccount, fullName: string) => Promise<boolean>
  deactivate: (guide: GuideAccount) => Promise<void>
  reactivate: (guide: GuideAccount) => Promise<void>
  remove: (guide: GuideAccount) => Promise<void>
}

function GuideAccountRow({
  guide,
  handlers,
}: {
  guide: GuideAccount
  handlers: RowHandlers
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [name, setName] = useState(guide.fullName)
  const [isSaving, setIsSaving] = useState(false)
  const isDeactivated = Boolean(guide.deactivatedAt)
  const onTrek = guide.dutyStatus === 'ASSIGNED'
  const nameId = `guide-name-${guide.id}`
  const badge = isDeactivated
    ? { label: 'Deactivated', tone: 'declined' as StatusTone }
    : dutyBadge[guide.dutyStatus]

  async function handleRename(event: FormEvent) {
    event.preventDefault()
    setIsSaving(true)
    try {
      if (await handlers.rename(guide, name)) setIsEditing(false)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <li className="rounded-2xl border border-[#d5e1da] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-[#173a2e]">{guide.fullName}</p>
          <a
            className="mt-1 block truncate text-sm text-[#007e4f] underline-offset-4 hover:underline"
            href={`mailto:${guide.email}`}
          >
            {guide.email}
          </a>
          <p className="mt-2 text-xs text-[#70857b]">
            Guide since {formatDate(guide.createdAt)} ·{' '}
            {guide.completedTreks === 1
              ? '1 completed trek'
              : `${guide.completedTreks} completed treks`}
          </p>
          {isDeactivated && (
            <p className="mt-1 text-xs text-[#70857b]">
              Deactivated {formatDate(guide.deactivatedAt!)}
              {guide.deactivatedBy && ` by ${guide.deactivatedBy.fullName}`}
            </p>
          )}
        </div>
        <StatusBadge label={badge.label} tone={badge.tone} />
      </div>

      {isEditing ? (
        <form
          className="mt-4 rounded-xl bg-[#f7f9f6] p-4"
          onSubmit={(event) => void handleRename(event)}
        >
          <label
            className="text-sm font-semibold text-[#173a2e]"
            htmlFor={nameId}
          >
            Full name
          </label>
          <input
            className="mt-2 block w-full rounded-lg border border-[#d5e1da] bg-white px-3 py-2 text-sm text-[#173a2e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
            disabled={isSaving}
            id={nameId}
            maxLength={MAX_FULL_NAME_LENGTH}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
          <p className="mt-1 text-xs text-[#70857b]">
            The email can’t be changed here; it is the guide’s sign-in.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              className={primaryButtonClass}
              disabled={isSaving || !name.trim()}
              type="submit"
            >
              {isSaving ? 'Saving…' : 'Save name'}
            </button>
            <button
              className={secondaryButtonClass}
              disabled={isSaving}
              onClick={() => {
                setName(guide.fullName)
                setIsEditing(false)
              }}
              type="button"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap items-start gap-2">
          <button
            className={secondaryButtonClass}
            onClick={() => {
              setName(guide.fullName)
              setIsEditing(true)
            }}
            type="button"
          >
            Edit name
          </button>

          {!isDeactivated && onTrek && (
            <p className="self-center text-sm text-[#70857b]">
              On a trek — complete it before deactivating.
            </p>
          )}
          {!isDeactivated && !onTrek && (
            <ConfirmAction
              busyLabel="Deactivating…"
              confirmLabel="Yes, deactivate"
              label="Deactivate"
              onConfirm={() => handlers.deactivate(guide)}
              question={`Deactivate ${guide.fullName}? They leave the queue and can’t sign in to the guide app until reactivated. Their trek history is kept.`}
              tone="danger"
            />
          )}
          {isDeactivated && (
            <ConfirmAction
              busyLabel="Reactivating…"
              confirmLabel="Yes, reactivate"
              label="Reactivate"
              onConfirm={() => handlers.reactivate(guide)}
              question={`Reactivate ${guide.fullName}? They can sign in again and start off duty.`}
            />
          )}

          {guide.canDelete ? (
            <ConfirmAction
              busyLabel="Deleting…"
              confirmLabel="Delete permanently"
              label="Delete"
              onConfirm={() => handlers.remove(guide)}
              question={`Permanently delete ${guide.fullName}’s account and guide app login? This can’t be undone.`}
              tone="danger"
            />
          ) : (
            <p className="self-center text-xs text-[#70857b]">
              Has trek history, so it can’t be deleted — deactivate instead.
            </p>
          )}
        </div>
      )}
    </li>
  )
}
