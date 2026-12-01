import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { deletePostdoc, saveProfileFor } from '#/app/admin/overview/actions'
import { AdminPostdoc } from '#/components/AdminPostdoc'
import { todayInNewHaven } from '#/lib/dates'
import { isUuid } from '#/lib/ids'
import { loadPostdocDetail } from '#/lib/supabase/progress'

type Props = { params: Promise<{ userId: string }> }

// The admin layout shows non-admins a "staff only" page instead, and
// row-level security only gives admins other people's rows.

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { userId } = await params
  const detail = isUuid(userId) ? await loadPostdocDetail(userId) : 'not-found'
  const name =
    detail && detail !== 'not-found'
      ? detail.profile?.fullName || detail.accountName || detail.email
      : ''
  return {
    title: `${name ? `${name} | ` : ''}Completion overview | Yale University`,
  }
}

export default async function PostdocPage({ params }: Props) {
  const { userId } = await params
  if (!isUuid(userId)) notFound()
  const detail = await loadPostdocDetail(userId)
  if (detail === 'not-found') notFound()
  if (detail === null) {
    return (
      <>
        <h1 className="mb-2.5 text-h1 text-yale-blue">Postdoc</h1>
        <p role="alert" className="font-semibold text-late">
          Couldn’t load this postdoc. Reload the page to try again.
        </p>
      </>
    )
  }
  return (
    <AdminPostdoc
      detail={detail}
      today={todayInNewHaven()}
      save={saveProfileFor.bind(null, userId)}
      remove={deletePostdoc.bind(null, userId)}
    />
  )
}
