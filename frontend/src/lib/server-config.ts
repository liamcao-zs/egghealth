const STORAGE_KEY = "healthtrace_api_base";
const DEFAULT_NATIVE = "http://10.0.2.2:8080/api/v1";

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
}

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean((window as CapacitorWindow).Capacitor?.isNativePlatform?.());
}

export function normalizeServerUrl(value: string): string {
  let normalized = value.trim().replace(/\/+$/, "");
  if (!normalized) return "";
  if (!/^https?:\/\//i.test(normalized) && !normalized.startsWith("/")) {
    normalized = `http://${normalized}`;
  }
  if (!normalized.endsWith("/api/v1")) {
    normalized = `${normalized}/api/v1`;
  }
  return normalized;
}

export function getApiBase(): string {
  if (typeof window !== "undefined") {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored?.trim()) return normalizeServerUrl(stored);
  }
  const fromEnv = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";
  if (fromEnv.trim()) return normalizeServerUrl(fromEnv);
  if (isNativeApp()) return DEFAULT_NATIVE;
  return "/api/v1";
}

export function setApiBase(value: string): void {
  const normalized = normalizeServerUrl(value);
  if (normalized) window.localStorage.setItem(STORAGE_KEY, normalized);
  else window.localStorage.removeItem(STORAGE_KEY);
}
