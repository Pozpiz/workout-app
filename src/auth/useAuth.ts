import { useCallback, useMemo, useState } from 'react'
import type { AuthProvider, User } from './auth'
import { createLocalAuth } from './local'

/** The app's sign-in state. Swap `createLocalAuth` for a cloud provider here. */
export function useAuth(provider?: AuthProvider) {
  const auth = useMemo(() => provider ?? createLocalAuth(), [provider])
  const [user, setUser] = useState<User | null>(() => auth.currentUser())

  const signIn = useCallback(async (email: string, password: string) => setUser(await auth.signIn(email, password)), [auth])
  const signUp = useCallback(
    async (input: { email: string; password: string; name: string }) => setUser(await auth.signUp(input)),
    [auth],
  )
  const signInAsGuest = useCallback(() => setUser(auth.signInAsGuest()), [auth])
  const signOut = useCallback(() => {
    auth.signOut()
    setUser(null)
  }, [auth])

  return { user, signIn, signUp, signInAsGuest, signOut }
}
