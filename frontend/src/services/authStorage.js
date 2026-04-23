const AUTH_USER_KEY = 'user'
const AUTH_TOKEN_KEY = 'token'

function safeGetStorage(storageType) {
  if (typeof window === 'undefined') return null

  try {
    const storage = window[storageType]
    const probeKey = '__auth_storage_probe__'
    storage.setItem(probeKey, '1')
    storage.removeItem(probeKey)
    return storage
  } catch {
    return null
  }
}

function getSessionStore() {
  return safeGetStorage('sessionStorage')
}

function getLocalStore() {
  return safeGetStorage('localStorage')
}

function migrateLegacyAuth(localStore, sessionStore) {
  if (!localStore || !sessionStore) return

  const legacyUser = localStore.getItem(AUTH_USER_KEY)
  const legacyToken = localStore.getItem(AUTH_TOKEN_KEY)
  if (!legacyUser && !legacyToken) return

  const hasSessionAuth = Boolean(
    sessionStore.getItem(AUTH_USER_KEY) || sessionStore.getItem(AUTH_TOKEN_KEY)
  )
  if (hasSessionAuth) return

  if (legacyUser) sessionStore.setItem(AUTH_USER_KEY, legacyUser)
  if (legacyToken) sessionStore.setItem(AUTH_TOKEN_KEY, legacyToken)

  localStore.removeItem(AUTH_USER_KEY)
  localStore.removeItem(AUTH_TOKEN_KEY)
}

export function getAuthStorage() {
  const sessionStore = getSessionStore()
  const localStore = getLocalStore()

  if (sessionStore) {
    migrateLegacyAuth(localStore, sessionStore)
    return sessionStore
  }

  return localStore
}

export function getAuthToken() {
  const storage = getAuthStorage()
  return storage?.getItem(AUTH_TOKEN_KEY) || null
}

export function getAuthUser() {
  const storage = getAuthStorage()
  const rawUser = storage?.getItem(AUTH_USER_KEY)
  if (!rawUser) return null

  try {
    return JSON.parse(rawUser)
  } catch {
    return null
  }
}

export function setAuthSession({ user, token }) {
  const storage = getAuthStorage()
  const localStore = getLocalStore()
  if (!storage) return

  if (user) {
    const serializedUser = typeof user === 'string' ? user : JSON.stringify(user)
    storage.setItem(AUTH_USER_KEY, serializedUser)
  }

  if (token) {
    storage.setItem(AUTH_TOKEN_KEY, token)
  }

  // Keep student auth in a single storage scope to avoid cross-tab token leaks.
  if (storage !== localStore && localStore) {
    localStore.removeItem(AUTH_USER_KEY)
    localStore.removeItem(AUTH_TOKEN_KEY)
  }
}

export function clearAuthSession() {
  const sessionStore = getSessionStore()
  const localStore = getLocalStore()

  sessionStore?.removeItem(AUTH_USER_KEY)
  sessionStore?.removeItem(AUTH_TOKEN_KEY)

  localStore?.removeItem(AUTH_USER_KEY)
  localStore?.removeItem(AUTH_TOKEN_KEY)
}
