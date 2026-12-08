import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search, Sparkles, ShieldCheck, ShieldAlert, Bookmark, BookmarkCheck, EyeOff, ExternalLink, Mail, X,
  MapPin, Clock, Users, Briefcase, GraduationCap, Building2, Loader2, RefreshCw, Download, CheckCircle2,
  KanbanSquare, LayoutList, Ban, Wallet, Zap, Filter, ChevronDown, Info, KeyRound,
} from "lucide-react";

// ------------------------------------------------------------------ api
const api = {
  get: (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.statusText); return r.json(); }),
  post: (u, b) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) })
    .then((r) => r.json()),
};

const COMP = {
  low: { label: "Low competition", cls: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/30", dot: "bg-emerald-400" },
  medium: { label: "Medium competition", cls: "bg-amber-500/10 text-amber-300 ring-amber-500/30", dot: "bg-amber-400" },
  high: { label: "High competition", cls: "bg-rose-500/10 text-rose-300 ring-rose-500/30", dot: "bg-rose-400" },
};
const KIND = { internship: "Internship", fresher: "Fresher role", job: "Job" };
const TRACK = [
  { key: "saved", label: "Saved", tone: "text-sky-300" },
  { key: "applied", label: "Applied", tone: "text-emerald-300" },
  { key: "interview", label: "Interview", tone: "text-violet-300" },
  { key: "offer", label: "Offer", tone: "text-amber-300" },
  { key: "rejected", label: "Closed", tone: "text-zinc-400" },
];
const SORTS = { match: "Best match", low: "Lowest competition", new: "Newest" };
const COMP_RANK = { low: 0, medium: 1, high: 2 };

const ago = (iso) => {
  if (!iso) return "";
  const m = (Date.now() - new Date(iso).getTime()) / 60000;
  if (m < 1) return "just now";
  if (m < 60) return `${Math.round(m)} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
};
const hue = (s) => [...(s || "?")].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

// ------------------------------------------------------------------ small pieces
function Logo({ name }) {
  const h = hue(name);
  return (
    <div className="grid size-11 shrink-0 place-items-center rounded-xl text-base font-bold text-white shadow-inner"
      style={{ background: `linear-gradient(135deg, hsl(${h} 60% 45%), hsl(${(h + 40) % 360} 60% 32%))` }}>
      {(name || "?").trim()[0]?.toUpperCase()}
    </div>
  );
}

function Ring({ value, size = 48 }) {
  const v = Math.max(0, Math.min(100, value || 0));
  const r = size / 2 - 4, c = 2 * Math.PI * r;
  const col = v >= 80 ? "#34d399" : v >= 65 ? "#a3e635" : v >= 50 ? "#fbbf24" : "#a1a1aa";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={`${v}% match with your profile`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#27272a" strokeWidth="4" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={col} strokeWidth="4" fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (v / 100) * c} style={{ transition: "stroke-dashoffset .6s" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-[13px] font-bold" style={{ color: col }}>{v}</div>
    </div>
  );
}

function CompBadge({ level, why }) {
  const c = COMP[level] || COMP.medium;
  return (
    <span className={`chip ${c.cls}`} title={why || ""}>
      <span className={`size-1.5 rounded-full ${c.dot}`} />{c.label}
    </span>
  );
}

function Seg({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(([k, label]) => {
        const on = value.includes(k);
        return (
          <button key={k} onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition
              ${on ? "bg-emerald-500/15 text-emerald-200 ring-emerald-500/40" : "text-zinc-400 ring-zinc-800 hover:bg-zinc-900 hover:text-zinc-200"}`}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="space-y-2">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{title}</div>
      {children}
    </div>
  );
}

// ------------------------------------------------------------------ job card
function JobCard({ j, active, onOpen, onStatus, onApply, i }) {
  const saved = j.user_status === "saved";
  return (
    <div onClick={() => onOpen(j.id)} style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}
      className={`card-enter group cursor-pointer rounded-2xl border p-4 transition
        ${active ? "border-emerald-500/50 bg-zinc-900" : "border-zinc-800/80 bg-zinc-900/40 hover:border-zinc-700 hover:bg-zinc-900/80"}`}>
      <div className="flex gap-3.5">
        <Logo name={j.company} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[15px] font-semibold text-zinc-50">{j.title}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-zinc-400">
                <span className="font-medium text-zinc-300">{j.company}</span>
                {j.location && <span className="flex items-center gap-1"><MapPin className="size-3.5" />{j.location.slice(0, 40)}</span>}
                <span className="flex items-center gap-1"><Clock className="size-3.5" />{j.posted === "unknown" ? `found ${ago(j.found_at)}` : j.posted}</span>
              </div>
            </div>
            <Ring value={j.score} />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <CompBadge level={j.competition} why={j.comp_why} />
            <span className="chip bg-zinc-800/60 text-zinc-300 ring-zinc-700/60">
              {j.kind === "internship" ? <GraduationCap className="size-3" /> : <Briefcase className="size-3" />}{KIND[j.kind] || "Job"}
            </span>
            {j.work_mode && <span className="chip bg-zinc-800/60 text-zinc-300 ring-zinc-700/60 capitalize">{j.work_mode}</span>}
            {j.pay && j.pay !== "not listed" && <span className="chip bg-sky-500/10 text-sky-300 ring-sky-500/30"><Wallet className="size-3" />{j.pay.slice(0, 32)}</span>}
            <span className="chip bg-zinc-800/60 text-zinc-400 ring-zinc-700/60"><Building2 className="size-3" />{j.origin}</span>
            {j.user_status && j.user_status !== "saved" && <span className="chip bg-emerald-500/15 text-emerald-200 ring-emerald-500/40 capitalize"><CheckCircle2 className="size-3" />{j.user_status}</span>}
          </div>
          {(j.summary || j.reason) && <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-zinc-400">{j.summary || j.reason}</p>}
          <div className="mt-3 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => onApply(j)}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400">
              Apply <ExternalLink className="size-3.5" />
            </button>
            <button onClick={() => onStatus(j.id, saved ? "" : "saved")} title={saved ? "Unsave" : "Save"}
              className={`rounded-lg p-1.5 ring-1 ring-inset transition ${saved ? "text-sky-300 ring-sky-500/40 bg-sky-500/10" : "text-zinc-400 ring-zinc-800 hover:text-zinc-100 hover:bg-zinc-800"}`}>
              {saved ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
            </button>
            <button onClick={() => onStatus(j.id, j.user_status === "hidden" ? "" : "hidden")} title="Not interested"
              className="rounded-lg p-1.5 text-zinc-500 ring-1 ring-inset ring-zinc-800 transition hover:bg-zinc-800 hover:text-zinc-200">
              <EyeOff className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ detail drawer
function Drawer({ id, profile, onClose, onStatus, onApply }) {
  const [j, setJ] = useState(null);
  useEffect(() => { setJ(null); if (id) api.get(`/api/jobs/${id}`).then(setJ).catch(() => setJ(false)); }, [id]);
  if (!id) return null;
  const mail = j && j.contact_email
    ? `mailto:${j.contact_email}?subject=${encodeURIComponent(`Application: ${j.title} - ${profile?.name || ""}`)}&body=${encodeURIComponent(
      `Hi ${j.company} team,\n\nI'd like to apply for the ${j.title} role. ${profile?.headline || ""}\n\nMy resume is attached. Happy to share more or do a short call.\n\nThanks,\n${profile?.name || ""}`)}`
    : null;
  return (
    <aside className="drawer-enter fixed inset-y-0 right-0 z-30 flex w-full max-w-[560px] flex-col border-l border-zinc-800 bg-zinc-950/95 backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3">
        <div className="text-sm font-medium text-zinc-400">Job details</div>
        <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"><X className="size-5" /></button>
      </div>
      {!j ? (
        <div className="grid flex-1 place-items-center text-zinc-500">{j === false ? "Couldn't load this job." : <Loader2 className="size-6 animate-spin" />}</div>
      ) : (
        <div className="scroll-thin flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div className="flex gap-4">
            <Logo name={j.company} />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold leading-snug text-zinc-50">{j.title}</h2>
              <div className="mt-1 text-sm text-zinc-400"><span className="font-medium text-zinc-200">{j.company}</span> · {j.location || "Location not listed"}</div>
            </div>
            <Ring value={j.score} size={56} />
          </div>

          <div className="flex flex-wrap gap-2">
            <button onClick={() => onApply(j)} className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400">
              Apply on original posting <ExternalLink className="size-4" />
            </button>
            {mail && <a href={mail} className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-zinc-200 ring-1 ring-zinc-700 hover:bg-zinc-800"><Mail className="size-4" />Email draft</a>}
            {profile?.resume && <a href="/api/resume" className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-zinc-200 ring-1 ring-zinc-700 hover:bg-zinc-800"><Download className="size-4" />Resume</a>}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {[
              ["Competition", <CompBadge level={j.competition} />, j.comp_why],
              ["Type", KIND[j.kind] || "Job", j.work_mode],
              ["Pay", j.pay || "not listed", "only shown if the posting states it"],
              ["Rounds", j.rounds || "not listed", ""],
            ].map(([k, v, sub]) => (
              <div key={k} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{k}</div>
                <div className="mt-1 text-sm font-medium capitalize text-zinc-100">{v}</div>
                {sub && <div className="mt-1 text-xs leading-snug text-zinc-500">{sub}</div>}
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300"><Sparkles className="size-3.5" />Why it fits you</div>
            {j.summary && <p className="mt-1.5 text-sm leading-relaxed text-zinc-200">{j.summary}</p>}
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{j.reason}</p>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-300/80"><ShieldCheck className="size-3.5" />Passed fee / scam / course / unpaid / CGPA checks</div>
          </div>

          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Track</div>
            <div className="flex flex-wrap gap-1.5">
              {TRACK.map((t) => (
                <button key={t.key} onClick={() => { onStatus(j.id, j.user_status === t.key ? "" : t.key); setJ({ ...j, user_status: j.user_status === t.key ? "" : t.key }); }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition
                    ${j.user_status === t.key ? "bg-emerald-500/15 text-emerald-200 ring-emerald-500/40" : "text-zinc-400 ring-zinc-800 hover:bg-zinc-900"}`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <span>Full description</span><span className="normal-case tracking-normal text-zinc-600">via {j.source}</span>
            </div>
            <div className="whitespace-pre-wrap rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-[13px] leading-relaxed text-zinc-300">
              {(j.description || "No description provided.").trim()}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

// ------------------------------------------------------------------ tracker
function Tracker({ jobs, onOpen }) {
  return (
    <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
      {TRACK.map((t) => {
        const list = jobs.filter((j) => j.user_status === t.key);
        return (
          <div key={t.key} className="rounded-2xl border border-zinc-800 bg-zinc-900/30 p-3">
            <div className={`mb-3 flex items-center justify-between text-sm font-semibold ${t.tone}`}>{t.label}<span className="text-xs text-zinc-500">{list.length}</span></div>
            <div className="space-y-2">
              {list.map((j) => (
                <button key={j.id} onClick={() => onOpen(j.id)} className="w-full rounded-xl border border-zinc-800 bg-zinc-900 p-3 text-left hover:border-zinc-700">
                  <div className="truncate text-sm font-medium text-zinc-100">{j.title}</div>
                  <div className="mt-0.5 truncate text-xs text-zinc-400">{j.company}</div>
                </button>
              ))}
              {!list.length && <div className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-600">Nothing here yet</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ blocked
function Blocked() {
  const [rows, setRows] = useState(null);
  useEffect(() => { api.get("/api/blocked").then(setRows).catch(() => setRows([])); }, []);
  if (!rows) return <div className="grid h-40 place-items-center text-zinc-500"><Loader2 className="size-6 animate-spin" /></div>;
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 text-sm text-zinc-300">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-rose-300" />
        <div>These postings were removed automatically: they ask you to pay (registration / training / kit fees), are courses dressed up as internships, show scam signs, are unpaid, or set a CGPA / % cutoff above yours. Listed here so you can see the filter is working.</div>
      </div>
      {rows.map((r) => (
        <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-zinc-200">{r.title}</div>
            <div className="truncate text-xs text-zinc-500">{r.company} · {r.source}</div>
          </div>
          <span className="chip shrink-0 bg-rose-500/10 text-rose-300 ring-rose-500/30"><Ban className="size-3" />{r.note}</span>
        </div>
      ))}
      {!rows.length && <div className="rounded-2xl border border-dashed border-zinc-800 p-10 text-center text-sm text-zinc-500">Nothing blocked yet. Run a search.</div>}
    </div>
  );
}

// ------------------------------------------------------------------ app
export default function App() {
  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState(null);
  const [profile, setProfile] = useState(null);
  const [run, setRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("feed");
  const [open, setOpen] = useState(null);
  const [pending, setPending] = useState(null); // job awaiting "did you apply?"
  const [showFilters, setShowFilters] = useState(true);
  const [f, setF] = useState({ q: "", kind: [], comp: [], mode: [], region: [], min: 50, sort: "match", status: "all" });
  const poll = useRef(null);

  const load = useCallback(() => Promise.all([
    api.get("/api/jobs?include_hidden=true").then(setJobs),
    api.get("/api/stats").then(setStats),
  ]).catch(() => {}).finally(() => setLoading(false)), []);

  const checkRun = useCallback(() => api.get("/api/search/status").then((s) => {
    setRun(s);
    if (!s.running && poll.current) { clearInterval(poll.current); poll.current = null; load(); }
    return s;
  }), [load]);

  useEffect(() => {
    load();
    api.get("/api/profile").then(setProfile).catch(() => {});
    checkRun().then((s) => { if (s.running && !poll.current) poll.current = setInterval(checkRun, 2000); });
    return () => poll.current && clearInterval(poll.current);
  }, [load, checkRun]);

  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") { setOpen(null); setPending(null); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const startSearch = async () => {
    const r = await api.post("/api/search", { max_score: 80 });
    if (r.ok || r.message) { checkRun(); if (!poll.current) poll.current = setInterval(checkRun, 2000); }
  };

  const setStatus = async (id, st) => {
    setJobs((js) => js.map((j) => (j.id === id ? { ...j, user_status: st } : j)));
    await api.post(`/api/jobs/${id}/status`, { user_status: st });
    api.get("/api/stats").then(setStats);
  };

  const apply = (j) => { window.open(j.url, "_blank", "noopener"); setPending(j); };

  const shown = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    let list = jobs.filter((j) => {
      if (f.status === "all" && j.user_status === "hidden") return false;
      if (f.status === "hidden" && j.user_status !== "hidden") return false;
      if (f.status === "new" && j.user_status) return false;
      if ((j.score || 0) < f.min) return false;
      if (f.kind.length && !f.kind.includes(j.kind)) return false;
      if (f.comp.length && !f.comp.includes(j.competition)) return false;
      if (f.mode.length && !f.mode.includes(j.work_mode)) return false;
      if (f.region.length && !f.region.includes(j.region)) return false;
      if (q && !`${j.title} ${j.company} ${j.location} ${j.summary} ${j.reason}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const by = {
      match: (a, b) => (b.score || 0) - (a.score || 0),
      low: (a, b) => COMP_RANK[a.competition] - COMP_RANK[b.competition] || (b.score || 0) - (a.score || 0),
      new: (a, b) => (b.posted_at || b.found_at || "").localeCompare(a.posted_at || a.found_at || ""),
    }[f.sort];
    return list.sort(by);
  }, [jobs, f]);

  const counts = useMemo(() => ({
    low: jobs.filter((j) => j.competition === "low" && j.user_status !== "hidden").length,
    intern: jobs.filter((j) => j.kind === "internship" && j.user_status !== "hidden").length,
  }), [jobs]);

  const missingKey = profile && !profile.keys.AI;
  const blockedCount = stats ? Object.entries(stats.reject_reasons || {}).filter(([k]) => !["needs 3+ yrs", "not your role", "other"].includes(k)).reduce((a, [, v]) => a + v, 0) : 0;
  const reset = () => setF({ q: "", kind: [], comp: [], mode: [], region: [], min: 50, sort: "match", status: "all" });

  return (
    <div className="flex h-full flex-col">
      {/* top bar */}
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-lg shadow-emerald-500/20">
              <Zap className="size-5 text-zinc-950" strokeWidth={2.5} />
            </div>
            <div>
              <div className="text-[15px] font-bold leading-none tracking-tight">InternSearch</div>
              <div className="mt-1 text-[11px] leading-none text-zinc-500">{profile ? `for ${profile.name}` : "personal job radar"}</div>
            </div>
          </div>

          <nav className="ml-4 hidden items-center gap-1 rounded-xl bg-zinc-900 p-1 ring-1 ring-zinc-800 md:flex">
            {[["feed", "Jobs", LayoutList], ["tracker", "Tracker", KanbanSquare], ["blocked", "Blocked", ShieldAlert]].map(([k, label, Icon]) => (
              <button key={k} onClick={() => setView(k)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${view === k ? "bg-zinc-800 text-zinc-50 shadow" : "text-zinc-400 hover:text-zinc-200"}`}>
                <Icon className="size-4" />{label}
                {k === "blocked" && blockedCount > 0 && <span className="rounded-md bg-rose-500/15 px-1.5 text-[10px] text-rose-300">{blockedCount}</span>}
                {k === "tracker" && stats?.applied > 0 && <span className="rounded-md bg-emerald-500/15 px-1.5 text-[10px] text-emerald-300">{stats.applied}</span>}
              </button>
            ))}
          </nav>

          <div className="relative ml-auto hidden max-w-sm flex-1 lg:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
            <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Search title, company, skill…"
              className="w-full rounded-xl bg-zinc-900 py-2 pl-9 pr-3 text-sm text-zinc-100 ring-1 ring-zinc-800 placeholder:text-zinc-500 focus:outline-none focus:ring-emerald-500/50" />
          </div>

          <button onClick={startSearch} disabled={run?.running || missingKey}
            className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60">
            {run?.running ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            {run?.running ? "Searching…" : "Find new jobs"}
          </button>
        </div>
        {run?.running && (
          <div className="border-t border-zinc-800/80 bg-emerald-500/5">
            <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-5 py-2 text-xs">
              <span className="font-semibold capitalize text-emerald-300">{run.stage}</span>
              <span className="truncate font-mono text-zinc-400">{run.log?.[run.log.length - 1] || "starting…"}</span>
            </div>
            <div className="h-0.5 overflow-hidden bg-zinc-900"><div className="h-full w-1/3 indeterminate bg-emerald-400" /></div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1400px] flex-1 px-5 py-6">
        {missingKey && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-100">
            <KeyRound className="mt-0.5 size-5 shrink-0 text-amber-300" />
            <div>Add an AI key to <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-amber-200">E:\internsearch\.env</code> (<code className="rounded bg-zinc-900 px-1.5 py-0.5 text-amber-200">GROK_API_KEY=…</code> or <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-amber-200">GEMINI_API_KEY=…</code>) and restart. The AI filter and match scores need it.</div>
          </div>
        )}
        {run?.error && !run.running && (
          <div className="mb-5 rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-200">Last search failed: {run.error}</div>
        )}

        {/* stat strip */}
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            ["Open matches", stats?.open ?? "–", "text-zinc-50"],
            ["Low competition", counts.low, "text-emerald-300"],
            ["Internships", counts.intern, "text-sky-300"],
            ["Fakes / paid blocked", blockedCount, "text-rose-300"],
            ["Companies tracked", stats?.companies_tracked ?? "–", "text-violet-300"],
          ].map(([k, v, c]) => (
            <div key={k} className="rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900/80 to-zinc-900/30 p-4">
              <div className={`text-2xl font-bold tracking-tight ${c}`}>{v}</div>
              <div className="mt-0.5 text-xs text-zinc-500">{k}</div>
            </div>
          ))}
        </div>

        {view === "tracker" && <Tracker jobs={jobs} onOpen={setOpen} />}
        {view === "blocked" && <Blocked />}
        {view === "feed" && (
          <div className="flex gap-6">
            {/* filters */}
            <aside className={`${showFilters ? "block" : "hidden"} w-64 shrink-0 space-y-6 lg:block`}>
              <div className="sticky top-24 space-y-6">
                <Section title="Show">
                  <div className="grid grid-cols-3 gap-1.5">
                    {[["all", "All"], ["new", "New"], ["hidden", "Hidden"]].map(([k, l]) => (
                      <button key={k} onClick={() => setF({ ...f, status: k })}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ring-1 ring-inset ${f.status === k ? "bg-zinc-800 text-zinc-50 ring-zinc-700" : "text-zinc-400 ring-zinc-800 hover:bg-zinc-900"}`}>{l}</button>
                    ))}
                  </div>
                </Section>
                <Section title="Role type"><Seg value={f.kind} onChange={(v) => setF({ ...f, kind: v })} options={[["internship", "Internship"], ["fresher", "Fresher"], ["job", "Job"]]} /></Section>
                <Section title="Competition"><Seg value={f.comp} onChange={(v) => setF({ ...f, comp: v })} options={[["low", "Low"], ["medium", "Medium"], ["high", "High"]]} /></Section>
                <Section title="Work mode"><Seg value={f.mode} onChange={(v) => setF({ ...f, mode: v })} options={[["remote", "Remote"], ["hybrid", "Hybrid"], ["onsite", "On-site"]]} /></Section>
                <Section title="Where"><Seg value={f.region} onChange={(v) => setF({ ...f, region: v })} options={[["tamil_nadu", "Tamil Nadu"], ["india", "India"], ["remote", "Remote"], ["unknown", "Not stated"]]} /></Section>
                <Section title={`Minimum match · ${f.min}%`}>
                  <input type="range" min="0" max="95" step="5" value={f.min} onChange={(e) => setF({ ...f, min: +e.target.value })} className="w-full accent-emerald-500" />
                </Section>
                <Section title="Sort by">
                  <div className="relative">
                    <select value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })}
                      className="w-full appearance-none rounded-lg bg-zinc-900 px-3 py-2 text-sm text-zinc-200 ring-1 ring-zinc-800 focus:outline-none">
                      {Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
                  </div>
                </Section>
                <button onClick={reset} className="text-xs text-zinc-500 hover:text-zinc-300">Reset filters</button>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3 text-xs leading-relaxed text-zinc-500">
                  <div className="mb-1 flex items-center gap-1.5 font-semibold text-zinc-400"><Info className="size-3.5" />How competition is judged</div>
                  Lower when the job is only on the company's own careers page, at a small startup, or posted in the last 3 days. Higher on mass portals, big brands and worldwide-remote roles.
                </div>
              </div>
            </aside>

            {/* list */}
            <section className="min-w-0 flex-1">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm text-zinc-400"><span className="font-semibold text-zinc-100">{shown.length}</span> jobs{stats?.last_search && <> · last search {ago(stats.last_search)}</>}</div>
                <button onClick={() => setShowFilters(!showFilters)} className="flex items-center gap-1.5 text-xs text-zinc-400 lg:hidden"><Filter className="size-3.5" />Filters</button>
              </div>
              {loading ? (
                <div className="space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-zinc-900/60" />)}</div>
              ) : shown.length ? (
                <div className="space-y-3">
                  {shown.map((j, i) => <JobCard key={j.id} j={j} i={i} active={open === j.id} onOpen={setOpen} onStatus={setStatus} onApply={apply} />)}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center">
                  <Sparkles className="mx-auto size-8 text-zinc-600" />
                  <div className="mt-3 font-medium text-zinc-300">{jobs.length ? "No jobs match these filters" : "No jobs yet"}</div>
                  <div className="mt-1 text-sm text-zinc-500">{jobs.length ? "Loosen a filter or lower the minimum match." : "Click “Find new jobs” to scan startups, career pages and job feeds."}</div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {open && <div className="fixed inset-0 z-20 bg-black/40" onClick={() => setOpen(null)} />}
      <Drawer id={open} profile={profile} onClose={() => setOpen(null)} onStatus={setStatus} onApply={apply} />

      {pending && (
        <div className="card-enter fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-3 shadow-2xl">
          <div className="text-sm text-zinc-200">Did you apply to <span className="font-semibold">{pending.company}</span>?</div>
          <button onClick={() => { setStatus(pending.id, "applied"); setPending(null); }} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400">Yes, mark applied</button>
          <button onClick={() => setPending(null)} className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:bg-zinc-800">Not yet</button>
        </div>
      )}
    </div>
  );
}
