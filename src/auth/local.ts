import { AuthError, GUEST_USER, isEmail, MIN_PASSWORD, normalizeEmail, type AuthProvider, type User } from './auth'

/**
 * Accounts kept on this device only. Passwords are stored as salted PBKDF2
 * hashes, never in plain text. This keeps each person's data apart on a shared
 * device; it is not a substitute for a server, since anyone with the device
 * can read localStorage directly.
 */

interface StoredAccount extends User {
  salt: string
  hash: string
  createdAt: string
}

const ACCOUNTS_KEY = 'pixel-coach:accounts'
const SESSION_KEY = 'pixel-coach:session'
const ITERATIONS = 150_000

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** localStorage, or an in-memory stand-in where the browser blocks it (private mode, sandboxed previews). */
function deviceStorage(): Store {
  try {
    localStorage.getItem(SESSION_KEY)
    return localStorage
  } catch {
    const mem = new Map<string, string>()
    return {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => void mem.set(k, v),
      removeItem: (k) => void mem.delete(k),
    }
  }
}

export function createLocalAuth(storage: Store = deviceStorage()): AuthProvider {
  const accounts = (): StoredAccount[] => {
    try {
      return JSON.parse(storage.getItem(ACCOUNTS_KEY) ?? '[]') as StoredAccount[]
    } catch {
      return []
    }
  }
  const toUser = ({ id, email, name }: StoredAccount): User => ({ id, email, name })

  return {
    currentUser() {
      const id = storage.getItem(SESSION_KEY)
      if (id === GUEST_USER.id) return GUEST_USER
      const account = id ? accounts().find((a) => a.id === id) : undefined
      return account ? toUser(account) : null
    },

    async signUp({ email, password, name }) {
      email = normalizeEmail(email)
      if (!isEmail(email)) throw new AuthError('Enter a valid email address.')
      if (password.length < MIN_PASSWORD) throw new AuthError(`Use at least ${MIN_PASSWORD} characters for your password.`)
      const all = accounts()
      if (all.some((a) => a.email === email)) throw new AuthError('There is already an account with that email. Sign in instead.')
      const salt = toHex(crypto.getRandomValues(new Uint8Array(16)))
      const account: StoredAccount = {
        id: crypto.randomUUID(),
        email,
        name: name.trim(),
        salt,
        hash: await hashPassword(password, salt),
        createdAt: new Date().toISOString(),
      }
      storage.setItem(ACCOUNTS_KEY, JSON.stringify([...all, account]))
      storage.setItem(SESSION_KEY, account.id)
      return toUser(account)
    },

    async signIn(email, password) {
      const account = accounts().find((a) => a.email === normalizeEmail(email))
      // Same message either way, so the screen does not reveal which emails exist.
      if (!account || (await hashPassword(password, account.salt)) !== account.hash) {
        throw new AuthError('That email and password do not match.')
      }
      storage.setItem(SESSION_KEY, account.id)
      return toUser(account)
    },

    signInAsGuest() {
      storage.setItem(SESSION_KEY, GUEST_USER.id)
      return GUEST_USER
    },

    signOut() {
      storage.removeItem(SESSION_KEY)
    },
  }
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  if (!crypto.subtle) throw new AuthError('Sign-in needs a secure (https) page. Open the app over https or on localhost.')
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: ITERATIONS },
    key,
    256,
  )
  return toHex(new Uint8Array(bits))
}

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
const fromHex = (hex: string) => new Uint8Array(hex.match(/../g)!.map((h) => parseInt(h, 16)))
