/**
 * Owner unlock state is memory-only by design.
 * It is never written to localStorage/sessionStorage, so refresh, app restart
 * or returning from the customer side requires the PIN again.
 */
let unlockToken: string | null = null;
let expiresAt: string | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function setOwnerUnlock(token: string, expiry?: string): void {
  unlockToken = token;
  expiresAt = expiry ?? null;
  emit();
}

export function clearOwnerUnlock(): void {
  if (!unlockToken && !expiresAt) return;
  unlockToken = null;
  expiresAt = null;
  emit();
}

export function getOwnerUnlockToken(): string | null {
  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
    unlockToken = null;
    expiresAt = null;
    return null;
  }
  return unlockToken;
}

export function isOwnerUnlocked(): boolean {
  return Boolean(getOwnerUnlockToken());
}

export function subscribeOwnerLock(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
