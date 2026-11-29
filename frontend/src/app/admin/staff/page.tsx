import type { Metadata } from 'next'

import { StaffView } from '#/components/Admin'
import { listStaffAccounts } from '#/lib/supabase/staff'

export const metadata: Metadata = {
  title: 'Staff | Yale University',
}

export default async function StaffPage() {
  return <StaffView data={await listStaffAccounts()} />
}
