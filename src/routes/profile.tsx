import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Bookmark,
  ChevronRight,
  Clock,
  Download,
  Eye,
  Flame,
  HelpCircle,
  LogIn,
  LogOut,
  Pencil,
  Play,
  Settings,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useCatalog } from "@/lib/catalog";
import { useWatchlist } from "@/lib/watchlist";
import {
  clearAllHistory,
  formatRelativeDate,
  getStreakDays,
  getWeeklyActivity,
  loadHistory,
  loadLocalProfile,
  removeHistoryItem,
  saveLocalProfile,
  type HistoryItem,
  type LocalUserProfile,
} from "@/lib/profile-history";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [{ title: "My Profile — movietub4u" }],
  }),
  component: ProfilePage,
});

type TabKey = "history" | "saved" | "mylist" | "genres";
const WEEK_DAYS = ["M", "T", "W", "T", "F", "S", "S"];

function ProfilePage() {
  const { user, isAdmin } = useAuth();
  const { titles } = useCatalog();
  const { list: watchlistSlugs } = useWatchlist();
  const [profile, setProfile] = useState<LocalUserProfile>(loadLocalProfile);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [streak, setStreak] = useState(1);
  const [tab, setTab] = useState<TabKey>("history");
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftAudio, setDraftAudio] = useState(profile.audioPref);
  const [draftQuality, setDraftQuality] = useState(profile.qualityPref);

  useEffect(() => {
    const p = loadLocalProfile();
    setProfile(p);
    setDraftName(p.name);
    setDraftAudio(p.audioPref);
    setDraftQuality(p.qualityPref);
    setHistory(loadHistory());
    setStreak(getStreakDays());
  }, []);

  const watchHistory = useMemo(() => history.filter((h) => h.kind === "watch"), [history]);
  const savedHistory = useMemo(() => history.filter((h) => h.kind === "saved"), [history]);
  const continueItems = useMemo(
    () => watchHistory.filter((h) => typeof h.progress === "number" && h.progress > 0 && h.progress < 98).slice(0, 6),
    [watchHistory],
  );
  const watchlistMovies = useMemo(
    () => titles.filter((m) => watchlistSlugs.includes(m.slug)),
    [titles, watchlistSlugs],
  );
  const weekly = useMemo(() => getWeeklyActivity(history), [history]);
  const maxWeek = Math.max(1, ...weekly);
  const totalHours = Math.max(0, Math.round(watchHistory.length * 1.5));

  const topGenres = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of watchlistMovies) {
      for (const g of m.genres ?? []) map[g] = (map[g] || 0) + 1;
    }
    for (const h of history) {
      if (h.genre) map[h.genre] = (map[h.genre] || 0) + 1;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [watchlistMovies, history]);

  const displayName = user?.email
    ? profile.name !== "Guest User"
      ? profile.name
      : user.email.split("@")[0]
    : profile.name;
  const initials = displayName.slice(0, 1).toUpperCase() || "U";

  function handleSaveProfile() {
    const next: LocalUserProfile = {
      ...profile,
      name: draftName.trim() || "Guest User",
      audioPref: draftAudio,
      qualityPref: draftQuality,
    };
    setProfile(next);
    saveLocalProfile(next);
    setEditing(false);
  }

  function handleClearHistory() {
    clearAllHistory();
    setHistory([]);
  }

  return (
    <Shell>
      <div className="min-h-screen bg-[#F8F8FA] pb-28 text-[#141218]">
        {/* Soft Warm-Ivory Top Header */}
        <div className="mx-auto max-w-md bg-gradient-to-b from-[#FFF6E0] via-[#FBF9F4] to-[#F8F8FA] px-4 pt-5 pb-4">
          <div className="flex items-center justify-between">
            <div className="font-display text-2xl font-black tracking-tight text-[#141218]">
              movietub<span className="text-[#E5A00D]">4u</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = { ...profile, notifications: !profile.notifications };
                  setProfile(next);
                  saveLocalProfile(next);
                }}
                aria-label="Toggle Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E8EE] bg-white shadow-sm transition active:scale-95"
              >
                <Bell className="h-5 w-5 text-[#141218]" />
                {profile.notifications && (
                  <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#E5A00D]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setEditing(true)}
                aria-label="Settings"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E8EE] bg-white shadow-sm transition active:scale-95"
              >
                <Settings className="h-5 w-5 text-[#141218]" />
              </button>
            </div>
          </div>

          {/* Profile Identity Row */}
          <div className="mt-5 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-[#E5A00D] bg-white p-0.5 shadow-md">
                <div className="flex h-full w-full items-center justify-center rounded-full bg-[#FFF3D1] text-xl font-black text-[#B87D00]">
                  {initials}
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-bold tracking-tight text-[#141218]">{displayName}</h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1CC] px-2.5 py-0.5 text-[11px] font-semibold text-[#9C6B00]">
                    <Flame className="h-3 w-3 text-[#E5A00D]" />
                    {isAdmin ? "Admin" : user ? "Member" : "Guest"} • {streak}d Streak
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-[#65636E]">{profile.audioPref}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E2D6B8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141218] shadow-sm transition active:scale-95"
            >
              <Pencil className="h-3 w-3 text-[#E5A00D]" />
              Edit
            </button>
          </div>
        </div>

        <div className="mx-auto max-w-md space-y-5 px-4">
          {/* 2x2 Bento Stats Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#E8E8EE] bg-white p-4 shadow-[0_6px_18px_rgba(20,18,24,0.04)]">
              <Bookmark className="h-4 w-4 text-[#E5A00D]" />
              <div className="mt-2 text-2xl font-extrabold text-[#C98A00]">{watchlistMovies.length}</div>
              <div className="text-xs font-medium text-[#65636E]">Watchlist</div>
            </div>

            <div className="rounded-2xl border border-[#E8E8EE] bg-white p-4 shadow-[0_6px_18px_rgba(20,18,24,0.04)]">
              <Eye className="h-4 w-4 text-[#E5A00D]" />
              <div className="mt-2 text-2xl font-extrabold text-[#C98A00]">{watchHistory.length}</div>
              <div className="text-xs font-medium text-[#65636E]">Watched</div>
            </div>

            <div className="rounded-2xl border border-[#E8E8EE] bg-white p-4 shadow-[0_6px_18px_rgba(20,18,24,0.04)]">
              <Download className="h-4 w-4 text-[#E5A00D]" />
              <div className="mt-2 text-2xl font-extrabold text-[#C98A00]">{savedHistory.length}</div>
              <div className="text-xs font-medium text-[#65636E]">Saved Links</div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[#E8E8EE] bg-white p-4 shadow-[0_6px_18px_rgba(20,18,24,0.04)]">
              <div className="flex items-center justify-between">
                <div>
                  <Clock className="h-4 w-4 text-[#E5A00D]" />
                  <div className="mt-2 text-2xl font-extrabold text-[#C98A00]">{totalHours}h</div>
                  <div className="text-xs font-medium text-[#65636E]">Time</div>
                </div>
                <div className="flex h-12 items-end gap-1 pt-2">
                  {weekly.map((val, idx) => {
                    const pct = Math.max(20, Math.round((val / maxWeek) * 100));
                    return (
                      <div key={idx} className="flex flex-col items-center gap-0.5">
                        <span
                          className="w-1.5 rounded-full bg-gradient-to-t from-[#E5A00D] to-[#FFD264]"
                          style={{ height: `${Math.round((pct / 100) * 32)}px` }}
                        />
                        <span className="text-[8px] font-semibold text-[#8E8C99]">{WEEK_DAYS[idx]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Continue Watching */}
          {continueItems.length > 0 && (
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-base font-bold text-[#141218]">Continue Watching</h2>
                <button
                  type="button"
                  onClick={() => setTab("history")}
                  className="text-xs font-semibold text-[#C98A00]"
                >
                  See All
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-1">
                {continueItems.map((item) => (
                  <Link
                    key={item.slug}
                    to="/movie/$slug"
                    params={{ slug: item.slug }}
                    className="relative h-28 w-48 shrink-0 overflow-hidden rounded-2xl border border-[#E8E8EE] bg-[#1D1B22] shadow-sm"
                  >
                    {item.poster && (
                      <img src={item.poster} alt={item.title} className="h-full w-full object-cover opacity-80" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                        <Play className="ml-0.5 h-4 w-4 fill-white" />
                      </span>
                    </div>
                    <div className="absolute right-2.5 bottom-2 left-2.5">
                      <div className="truncate text-xs font-bold text-white">{item.title}</div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/30">
                        <div className="h-full rounded-full bg-[#F5B82E]" style={{ width: `${item.progress ?? 35}%` }} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Smart Filter Pills */}
          <section>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {(
                [
                  ["history", "History"],
                  ["saved", "Saved Links"],
                  ["mylist", "My List"],
                  ["genres", "Genres"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition active:scale-95 ${
                    tab === key
                      ? "bg-[#E5A00D] text-white shadow-sm"
                      : "border border-[#E8E8EE] bg-white text-[#4A4854]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-3 space-y-2.5">
              {tab === "history" &&
                (watchHistory.length === 0 ? (
                  <EmptyCard text="Abhi koi watch history nahi hai. Koi movie ya series dekho to yahan dikhega!" />
                ) : (
                  watchHistory.slice(0, 12).map((item) => (
                    <ActivityRow
                      key={`${item.slug}-w`}
                      item={item}
                      onRemove={() => {
                        removeHistoryItem(item.slug, "watch");
                        setHistory(loadHistory());
                      }}
                    />
                  ))
                ))}

              {tab === "saved" &&
                (savedHistory.length === 0 ? (
                  <EmptyCard text="Abhi koi saved link history nahi hai." />
                ) : (
                  savedHistory.slice(0, 12).map((item) => (
                    <ActivityRow
                      key={`${item.slug}-s`}
                      item={item}
                      onRemove={() => {
                        removeHistoryItem(item.slug, "saved");
                        setHistory(loadHistory());
                      }}
                    />
                  ))
                ))}

              {tab === "mylist" &&
                (watchlistMovies.length === 0 ? (
                  <EmptyCard text="Aapki My List khali hai. Home ya Browse se pasand ki movies add karo!" />
                ) : (
                  watchlistMovies.slice(0, 15).map((m) => (
                    <Link
                      key={m.slug}
                      to="/movie/$slug"
                      params={{ slug: m.slug }}
                      className="flex items-center gap-3 rounded-2xl border border-[#E8E8EE] bg-white p-2.5 shadow-sm transition active:scale-[0.99]"
                    >
                      <div className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-[#EFEFF4]">
                        {m.poster && <img src={m.poster} alt={m.t} className="h-full w-full object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-[#141218]">{m.t}</div>
                        <div className="mt-0.5 text-xs text-[#65636E]">
                          {m.y} • {m.quality || "HD"}
                        </div>
                      </div>
                      <span className="rounded-md bg-[#FFF3D1] px-2 py-0.5 text-[10px] font-bold text-[#9C6B00]">
                        {m.type || "Movie"}
                      </span>
                    </Link>
                  ))
                ))}

              {tab === "genres" &&
                (topGenres.length === 0 ? (
                  <EmptyCard text="Watchlist ya history ke basis par aapke favorite genres yahan dikhenge." />
                ) : (
                  <div className="flex flex-wrap gap-2 rounded-2xl border border-[#E8E8EE] bg-white p-4 shadow-sm">
                    {topGenres.map(([genre, count]) => (
                      <Link
                        key={genre}
                        to="/browse"
                        search={{ genre }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E8DFC5] bg-[#FFF8E6] px-3 py-1.5 text-xs font-semibold text-[#8A6100]"
                      >
                        {genre}
                        <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] text-[#141218]">{count}</span>
                      </Link>
                    ))}
                  </div>
                ))}
            </div>
          </section>

          {/* Settings & Quick Actions */}
          <section className="overflow-hidden rounded-2xl border border-[#E8E8EE] bg-white shadow-[0_6px_18px_rgba(20,18,24,0.04)]">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="flex w-full items-center justify-between border-b border-[#F1F1F5] px-4 py-3.5 text-left text-sm font-medium text-[#141218] active:bg-[#F8F8FA]"
            >
              <span className="flex items-center gap-3">
                <Settings className="h-4 w-4 text-[#E5A00D]" />
                Video Quality & Audio ({profile.qualityPref})
              </span>
              <ChevronRight className="h-4 w-4 text-[#9B99A6]" />
            </button>

            <button
              type="button"
              onClick={handleClearHistory}
              className="flex w-full items-center justify-between border-b border-[#F1F1F5] px-4 py-3.5 text-left text-sm font-medium text-[#141218] active:bg-[#F8F8FA]"
            >
              <span className="flex items-center gap-3">
                <Trash2 className="h-4 w-4 text-[#E5A00D]" />
                Clear History
              </span>
              <ChevronRight className="h-4 w-4 text-[#9B99A6]" />
            </button>

            <Link
              to="/request"
              className="flex w-full items-center justify-between border-b border-[#F1F1F5] px-4 py-3.5 text-sm font-medium text-[#141218] active:bg-[#F8F8FA]"
            >
              <span className="flex items-center gap-3">
                <HelpCircle className="h-4 w-4 text-[#E5A00D]" />
                Help & Request
              </span>
              <ChevronRight className="h-4 w-4 text-[#9B99A6]" />
            </Link>

            {isAdmin && (
              <Link
                to="/m4u-admin"
                className="flex w-full items-center justify-between border-b border-[#F1F1F5] px-4 py-3.5 text-sm font-semibold text-[#8A6100] active:bg-[#FFF8E6]"
              >
                <span className="flex items-center gap-3">
                  <Shield className="h-4 w-4 text-[#E5A00D]" />
                  Admin Panel (Watch ON/OFF)
                </span>
                <ChevronRight className="h-4 w-4 text-[#E5A00D]" />
              </Link>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => {
                  void supabase.auth.signOut();
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-semibold text-[#C62828] active:bg-[#FFF5F5]"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            ) : (
              <Link
                to="/auth"
                className="flex w-full items-center gap-3 px-4 py-3.5 text-sm font-semibold text-[#C98A00] active:bg-[#FFF8E6]"
              >
                <LogIn className="h-4 w-4" />
                Sign In / Create Account
              </Link>
            )}
          </section>
        </div>

        {/* Edit Profile Modal */}
        {editing && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center">
            <div className="w-full max-w-md rounded-3xl border border-[#E8E8EE] bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#141218]">Edit Profile & Preferences</h3>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-full p-1.5 text-[#65636E] hover:bg-[#F3F3F7]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="text-xs font-semibold text-[#65636E]">Display Name</label>
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Apna naam likho"
                    className="mt-1 w-full rounded-xl border border-[#E2E2EA] bg-[#F8F8FA] px-3.5 py-2.5 text-sm text-[#141218] outline-none focus:border-[#E5A00D]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#65636E]">Preferred Audio</label>
                  <select
                    value={draftAudio}
                    onChange={(e) => setDraftAudio(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E2EA] bg-[#F8F8FA] px-3.5 py-2.5 text-sm text-[#141218] outline-none focus:border-[#E5A00D]"
                  >
                    <option value="Hindi Dubbed • Dual Audio">Hindi Dubbed • Dual Audio</option>
                    <option value="Hindi Dubbed">Hindi Dubbed</option>
                    <option value="Dual Audio">Dual Audio</option>
                    <option value="English / Subbed">English / Subbed</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#65636E]">Default Quality</label>
                  <select
                    value={draftQuality}
                    onChange={(e) => setDraftQuality(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E2EA] bg-[#F8F8FA] px-3.5 py-2.5 text-sm text-[#141218] outline-none focus:border-[#E5A00D]"
                  >
                    <option value="4K UHD">4K UHD</option>
                    <option value="1080p HD">1080p HD</option>
                    <option value="720p HD">720p HD</option>
                    <option value="480p Data Saver">480p Data Saver</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="mt-2 w-full rounded-full bg-[#E5A00D] py-3 text-sm font-bold text-white shadow-sm transition active:scale-[0.98]"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}

function ActivityRow({ item, onRemove }: { item: HistoryItem; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[#E8E8EE] bg-white p-2.5 shadow-sm">
      <Link to="/movie/$slug" params={{ slug: item.slug }} className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-[#EFEFF4]">
        {item.poster && <img src={item.poster} alt={item.title} className="h-full w-full object-cover" />}
      </Link>
      <Link to="/movie/$slug" params={{ slug: item.slug }} className="min-w-0 flex-1">
        <div className="truncate text-sm font-bold text-[#141218]">{item.title}</div>
        <div className="mt-0.5 text-xs text-[#65636E]">
          {formatRelativeDate(item.timestamp)} • {item.quality || "HD"}
          {item.audio ? ` • ${item.audio}` : ""}
        </div>
      </Link>
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove from history"
        className="rounded-full p-1.5 text-[#9B99A6] hover:bg-[#F3F3F7] hover:text-[#C62828]"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#DFDFE8] bg-white px-4 py-8 text-center text-xs font-medium text-[#65636E]">
      {text}
    </div>
  );
}
