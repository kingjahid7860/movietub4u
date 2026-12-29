export interface HistoryItem {
  slug: string;
  title: string;
  poster?: string;
  type: string; // "Movie" | "Series" | "Anime"
  quality?: string;
  audio?: string;
  genre?: string;
  progress?: number; // 0..100 for Continue Watching
  durationLeft?: string;
  timestamp: number;
  kind: "watch" | "saved";
}

export interface LocalUserProfile {
  name: string;
  audioPref: string;
  qualityPref: string;
  notifications: boolean;
  avatarColor: string;
}

const HISTORY_KEY = "m4u_activity_history_v1";
const PROFILE_KEY = "m4u_local_profile_v1";
const STREAK_KEY = "m4u_streak_v1";

export const DEFAULT_PROFILE: LocalUserProfile = {
  name: "Guest User",
  audioPref: "Hindi Dubbed • Dual Audio",
  qualityPref: "1080p HD",
  notifications: true,
  avatarColor: "#E5A00D",
};

export function loadLocalProfile(): LocalUserProfile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveLocalProfile(p: LocalUserProfile): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
}

export function loadHistory(): HistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addHistoryItem(item: Omit<HistoryItem, "timestamp">): void {
  if (typeof window === "undefined") return;
  const list = loadHistory().filter((x) => !(x.slug === item.slug && x.kind === item.kind));
  const next: HistoryItem[] = [{ ...item, timestamp: Date.now() }, ...list].slice(0, 100);
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  bumpStreak();
}

export function removeHistoryItem(slug: string, kind: "watch" | "saved"): void {
  if (typeof window === "undefined") return;
  const next = loadHistory().filter((x) => !(x.slug === slug && x.kind === kind));
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

export function clearAllHistory(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(HISTORY_KEY);
}

export function getStreakDays(): number {
  if (typeof window === "undefined") return 1;
  try {
    const raw = window.localStorage.getItem(STREAK_KEY);
    if (!raw) return 1;
    const data = JSON.parse(raw) as { count: number; lastDate: string };
    return Math.max(1, data.count || 1);
  } catch {
    return 1;
  }
}

function bumpStreak(): void {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const raw = window.localStorage.getItem(STREAK_KEY);
    if (!raw) {
      window.localStorage.setItem(STREAK_KEY, JSON.stringify({ count: 1, lastDate: today }));
      return;
    }
    const prev = JSON.parse(raw) as { count: number; lastDate: string };
    if (prev.lastDate === today) return;
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const count = prev.lastDate === yesterday ? (prev.count || 1) + 1 : 1;
    window.localStorage.setItem(STREAK_KEY, JSON.stringify({ count, lastDate: today }));
  } catch {
    // ignore storage errors
  }
}

export function getWeeklyActivity(history: HistoryItem[]): number[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  const now = Date.now();
  for (const item of history) {
    if (now - item.timestamp <= 7 * 86400000) {
      const jsDay = new Date(item.timestamp).getDay();
      const idx = jsDay === 0 ? 6 : jsDay - 1;
      counts[idx] = (counts[idx] || 0) + 1;
    }
  }
  return counts;
}

export function formatRelativeDate(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  return `${diffDay}d ago`;
}
