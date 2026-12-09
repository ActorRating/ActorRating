/**
 * Fail-open localStorage / sessionStorage helpers.
 * Restricted webviews (iOS Mail SFSafariViewController, private mode) can throw
 * SecurityError on any storage access — never let that crash the page.
 */

function storageGet(store: Storage | undefined, key: string): string | null {
  if (!store) return null
  try {
    return store.getItem(key)
  } catch {
    return null
  }
}

function storageSet(store: Storage | undefined, key: string, value: string): boolean {
  if (!store) return false
  try {
    store.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function storageRemove(store: Storage | undefined, key: string): void {
  if (!store) return
  try {
    store.removeItem(key)
  } catch {
    // ignore
  }
}

function localStore(): Storage | undefined {
  if (typeof window === "undefined") return undefined
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

function sessionStore(): Storage | undefined {
  if (typeof window === "undefined") return undefined
  try {
    return window.sessionStorage
  } catch {
    return undefined
  }
}

export function getLocalStorageItem(key: string): string | null {
  return storageGet(localStore(), key)
}

export function setLocalStorageItem(key: string, value: string): boolean {
  return storageSet(localStore(), key, value)
}

export function removeLocalStorageItem(key: string): void {
  storageRemove(localStore(), key)
}

export function getSessionStorageItem(key: string): string | null {
  return storageGet(sessionStore(), key)
}

export function setSessionStorageItem(key: string, value: string): boolean {
  return storageSet(sessionStore(), key, value)
}

export function removeSessionStorageItem(key: string): void {
  storageRemove(sessionStore(), key)
}
