let memoryToken: string | null = sessionStorage.getItem("healthtrace_token");

export function getToken(): string | null {
  return memoryToken;
}

export function setToken(token: string | null): void {
  memoryToken = token;
  if (token) sessionStorage.setItem("healthtrace_token", token);
  else sessionStorage.removeItem("healthtrace_token");
}

export function clearToken(): void {
  setToken(null);
  sessionStorage.removeItem("healthtrace_user");
}

export function saveUser(user: unknown): void {
  sessionStorage.setItem("healthtrace_user", JSON.stringify(user));
}

export function loadUser<T>(): T | null {
  const raw = sessionStorage.getItem("healthtrace_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export const UNAUTHORIZED_EVENT = "healthtrace:unauthorized";
