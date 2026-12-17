export interface User {
  id: string
  email: string
  name: string
}

/**
 * Sign-in backend. The app only talks to this interface, so the on-device
 * provider can be swapped for a cloud one (such as Supabase) later without
 * touching the screens.
 */
export interface AuthProvider {
  currentUser(): User | null
  signUp(input: { email: string; password: string; name: string }): Promise<User>
  signIn(email: string, password: string): Promise<User>
  /** Go straight in without an account. Guest data stays on this device. */
  signInAsGuest(): User
  signOut(): void
}

/** An error whose message is fine to show on the sign-in screen. */
export class AuthError extends Error {}

export const MIN_PASSWORD = 8

/** The one guest user on a device, so pressing Login again returns to the same data. */
export const GUEST_USER: User = { id: 'guest', email: '', name: '' }

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}
