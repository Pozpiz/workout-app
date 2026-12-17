import { describe, expect, it } from 'vitest'
import { AuthError } from '../auth/auth'
import { createLocalAuth } from '../auth/local'
import { claimLegacyData, dataKey, LEGACY_KEY, loadData } from '../state/store'

function memoryStorage() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    raw: m,
  }
}

describe('local auth', () => {
  it('lets a guest in with one tap and keeps them signed in', () => {
    const s = memoryStorage()
    const guest = createLocalAuth(s).signInAsGuest()
    expect(createLocalAuth(s).currentUser()).toEqual(guest)
    expect(createLocalAuth(s).signInAsGuest().id).toBe(guest.id)
  })

  it('signs up, keeps the session, signs out and back in', async () => {
    const s = memoryStorage()
    const auth = createLocalAuth(s)
    const user = await auth.signUp({ email: ' Jo@Example.com ', password: 'longenough', name: 'Jo' })
    expect(user.email).toBe('jo@example.com')
    expect(createLocalAuth(s).currentUser()).toEqual(user)
    auth.signOut()
    expect(auth.currentUser()).toBeNull()
    expect(await auth.signIn('JO@example.com', 'longenough')).toEqual(user)
  })

  it('never stores the password itself', async () => {
    const s = memoryStorage()
    await createLocalAuth(s).signUp({ email: 'a@b.co', password: 'secret-pass', name: 'A' })
    expect([...s.raw.values()].join()).not.toContain('secret-pass')
  })

  it('rejects wrong passwords, duplicates and weak input', async () => {
    const auth = createLocalAuth(memoryStorage())
    await auth.signUp({ email: 'a@b.co', password: 'password1', name: 'A' })
    await expect(auth.signIn('a@b.co', 'password2')).rejects.toBeInstanceOf(AuthError)
    await expect(auth.signIn('nobody@b.co', 'password1')).rejects.toBeInstanceOf(AuthError)
    await expect(auth.signUp({ email: 'a@b.co', password: 'password1', name: 'A' })).rejects.toThrow(/already/)
    await expect(auth.signUp({ email: 'not-an-email', password: 'password1', name: 'A' })).rejects.toThrow(/email/)
    await expect(auth.signUp({ email: 'c@d.co', password: 'short', name: 'C' })).rejects.toThrow(/8 characters/)
  })
})

describe('per-account data', () => {
  it('moves data saved before sign-in to the first account only', () => {
    const s = memoryStorage()
    s.setItem(LEGACY_KEY, JSON.stringify({ version: 1, workouts: [], sleep: [], profile: { name: 'Old' } }))
    claimLegacyData('u1', s)
    claimLegacyData('u2', s)
    expect(loadData(dataKey('u1'), s).profile?.name).toBe('Old')
    expect(loadData(dataKey('u2'), s).profile).toBeUndefined()
    expect(s.getItem(LEGACY_KEY)).toBeNull()
  })
})
