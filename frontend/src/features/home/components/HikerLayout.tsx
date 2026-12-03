import { Outlet } from 'react-router-dom'

import { useAuth } from '../../../app/AuthContext'
import { useProfile } from '../../../app/ProfileContext'
import HikerAppShell from './HikerAppShell'

// Shared by visitors and signed-in hikers. Pages that need an account are
// wrapped in RequireHiker.
export default function HikerLayout() {
  const { user } = useAuth()
  const profileState = useProfile()
  const profile = profileState.status === 'loaded' ? profileState.profile : null

  return (
    <HikerAppShell isSignedIn={user !== null} profile={profile}>
      <Outlet />
    </HikerAppShell>
  )
}
