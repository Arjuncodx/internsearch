import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown, Briefcase, Clock, Flame, Heart, IndianRupee, MapPin, RefreshCw, Search, SlidersHorizontal, Sparkles, Users, X,
} from "lucide-react";

// ================================================================ job board: colourful cards + filter sidebar
// Everything here is worked out in the browser from /api/jobs, so it works the same on the PC app and the GitHub site.

const PASTEL = ["#e5e1fb", "#d7e9fb", "#d4f5da", "#f7dadd", "#e9eaef", "#fbe7cf", "#f2efc8", "#d9f2f1"];
const hash = (s) => [...(s || "?")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export const DAY = 86400e3;
export const when = (r) => new Date(r.posted_at || r.found_at || Date.now());
export const daysOld = (r) => {
  const d = when(r);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  return d >= start ? 0 : Math.ceil((start - d) / DAY);
};
const agoText = (n) => (n === 0 ? "Today" : n === 1 ? "Yesterday" : n < 7 ? `${n} days ago` : n < 14 ? "Last week" : n < 31 ? `${Math.floor(n / 7)} weeks ago` : "Over a month ago");
const dayMonth = (r) => when(r).toLocaleDateString([], { day: "numeric", month: "short" });

export const PERIODS = [
  ["all", "Any time", Infinity],
  ["today", "Today", 0],
  ["2d", "Last 2 days", 2],
  ["week", "This week", 7],
  ["month", "This month", 31],
];

const ALIAS = { bangalore: "Bengaluru", bengaluru: "Bengaluru", gurgaon: "Gurugram", bombay: "Mumbai", madras: "Chennai",
  trichy: "Tiruchirappalli", "new delhi": "Delhi", calcutta: "Kolkata" };
export const cityOf = (r) => {
  const loc = (r.location || "").replace(/\(\+\d+ others?\)/i, "").trim();
  if (r.work_mode === "remote" || !loc || /remote|anywhere|work from home/i.test(loc)) return "Remote";
  const first = loc.split(/[,/|;]/)[0].trim();
  if (!first || /^india$/i.test(first)) return "India (any city)";
  return ALIAS[first.toLowerCase()] || first.replace(/\b\w/g, (c) => c.toUpperCase());
};

export const KIND = { internship: "Internship", fresher: "Fresher role", job: "Full-time job" };
export const MODE = { onsite: "Office", hybrid: "Hybrid", remote: "Remote" };
const COMP = { low: "Low competition", medium: "Medium competition", high: "High competition" };
const STATE = { approval: "Ready to send", needs_info: "Needs your answer", manual: "Apply on their website", queued: "Being written", scored: "Lower match" };

const payText = (p) => (!p || /not (listed|mentioned)|unknown|none/i.test(p) ? "" : p.replace(/\s+/g, " ").replace(/^₹ /, "₹").trim());

export const SAVED_KEY = "is_saved";
export const loadSaved = () => new Set(JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"));

const EMPTY = { text: "", period: "all", kinds: [], modes: [], cities: [], comps: [], states: [], min: 0, max: 100, saved: false };

// ---------------------------------------------------------------- small pieces
export function Check({ on, label, n, onClick }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-1.5 text-[15px] text-slate-700 hover:text-slate-950">
      <input type="checkbox" className="check" checked={on} onChange={onClick} />
      <span className="flex-1">{label}</span>
      {n != null && <span className="text-xs tabular-nums text-slate-400">{n}</span>}
    </label>
  );
}

export function Group({ title, children, extra }) {
  return (
    <div className="border-t border-slate-100 pt-5 first:border-0 first:pt-0">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[17px] font-semibold text-slate-900">{title}</h3>{extra}
      </div>
      {children}
    </div>
  );
}

// match-score histogram with a two-handle slider, like a salary-range filter
export function Range({ jobs, min, max, set }) {
  const bins = useMemo(() => {
    const b = Array(20).fill(0);
    jobs.forEach((r) => { b[Math.min(19, Math.floor((r.score ?? 0) / 5))] += 1; });
    return b;
  }, [jobs]);
  const top = Math.max(1, ...bins);
  return (
    <div>
      <div className="flex h-16 items-end gap-[3px] px-2">
        {bins.map((n, i) => (
          <div key={i} className={`flex-1 rounded-t-sm transition-colors ${i * 5 >= min && i * 5 < max ? "bg-ink" : "bg-slate-200"}`}
            style={{ height: `${n ? 12 + (n / top) * 88 : 4}%` }} title={`${i * 5}–${i * 5 + 4}%: ${n} jobs`} />
        ))}
      </div>
      <div className="dual relative mx-2 h-5">
        <div className="absolute top-1/2 h-[3px] w-full -translate-y-1/2 rounded bg-slate-200" />
        <div className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded bg-ink" style={{ left: `${min}%`, right: `${100 - max}%` }} />
        <input type="range" min={0} max={100} step={5} value={min} onChange={(e) => set(Math.min(+e.target.value, max - 5), max)} aria-label="Lowest match" />
        <input type="range" min={0} max={100} step={5} value={max} onChange={(e) => set(min, Math.max(+e.target.value, min + 5))} aria-label="Highest match" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[["From", min], ["To", max]].map(([l, v]) => (
          <div key={l} className="flex items-center justify-between rounded-2xl border border-slate-200 px-3.5 py-2 text-sm">
            <span className="text-slate-400">{l}</span><span className="font-medium tabular-nums">{v}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Logo({ name, dark }) {
  const letters = (name || "?").replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
    || (name || "?").slice(0, 2).toUpperCase();
  const h = hash(name) % 360;
  return (
    <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-lg font-bold tracking-tight shadow-sm ${dark ? "bg-ink text-white" : "bg-white"}`}
      style={dark ? undefined : { color: `hsl(${h} 55% 40%)` }}>
      {letters}
    </div>
  );
}

export function JobCard({ r, i, saved, onSave, onOpen, tags, opened, act }) {
  const bg = PASTEL[hash(r.id) % PASTEL.length];
  const pay = payText(r.pay);
  const d = daysOld(r);
  const city = cityOf(r);
  return (
    <div className="pop group flex flex-col rounded-[26px] p-5 transition duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_-12px_rgba(30,30,60,.25)]"
      style={{ background: bg, animationDelay: `${Math.min(i, 12) * 35}ms` }}>
      <button onClick={() => onOpen(r.id)} className="flex flex-1 flex-col text-left">
        <div className="flex items-baseline gap-1">
          <span className="text-[28px] font-semibold leading-none tracking-tight text-slate-900 tabular-nums">{r.score ?? "–"}%</span>
          <span className="text-sm font-medium text-slate-700">/match</span>
          {d <= 1 && <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-semibold text-rose-600"><Flame className="h-3 w-3" />New</span>}
        </div>
        <div className="mt-5 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 text-[17px] font-semibold leading-snug text-slate-900">{r.title}</div>
            <div className="mt-1 truncate text-[15px] text-slate-600">{r.company}</div>
          </div>
          <Logo name={r.company} dark={hash(r.company) % 3 === 0} />
        </div>
        <div className="mt-5 space-y-2 text-[14px] text-slate-700">
          <div className="flex items-center gap-2.5"><MapPin className="h-[18px] w-[18px] shrink-0 text-slate-500" /><span className="truncate">{city === "Remote" ? "Remote · India" : r.location || city}</span></div>
          <div className="flex items-center gap-2.5"><Clock className="h-[18px] w-[18px] shrink-0 text-slate-500" />
            <span className="truncate">{dayMonth(r)} • {agoText(d)}{r.applicants ? ` • ${r.applicants} applicants` : ""}</span></div>
          {pay && <div className="flex items-center gap-2.5"><IndianRupee className="h-[18px] w-[18px] shrink-0 text-slate-500" /><span className="truncate">{pay}</span></div>}
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className="pill">{KIND[r.kind] || "Job"}</span>
          <span className="pill">{MODE[r.work_mode] || "Office"}</span>
          {tags || <span className={`pill ${r.competition === "low" ? "!border-emerald-600/30 !text-emerald-800" : ""}`}>{(COMP[r.competition] || "").replace(" competition", "")} competition</span>}
        </div>
      </button>
      <div className="mt-5 flex items-center gap-2">
        {opened && act ? (
          <>
            <button onClick={() => act.applied(r)} className="flex-1 rounded-2xl bg-ink py-3 text-[15px] font-medium text-white transition hover:bg-black active:scale-[.98]">Yes, I applied</button>
            <button onClick={() => act.notYet(r)} className="rounded-2xl border border-slate-900/70 px-3 py-3 text-[14px] font-medium text-ink transition hover:bg-white/60">Not yet</button>
          </>
        ) : (
          <button onClick={() => (act ? act.apply(r) : onOpen(r.id))} className="flex-1 rounded-2xl bg-ink py-3 text-[15px] font-medium text-white transition hover:bg-black active:scale-[.98]">
            {r.user_status === "applied" ? "View application" : "Apply now"}
          </button>
        )}
        <button onClick={() => onSave(r.id)} title={saved ? "Remove from saved" : "Save for later"}
          className="grid h-12 w-12 place-items-center rounded-2xl border border-slate-900/70 transition hover:bg-white/60 active:scale-90">
          <Heart className={`h-5 w-5 transition ${saved ? "fill-ink text-ink" : "text-ink"}`} />
        </button>
      </div>
    </div>
  );
}

function Promo({ fresh, today, onRun, running, onToday }) {
  return (
    <div className="pop relative flex min-h-[340px] flex-col overflow-hidden rounded-[26px] p-6 text-white"
      style={{ background: "radial-gradient(120% 90% at 20% 0%, #5b21b6 0%, #3b0764 40%, #1e0638 100%)" }}>
      <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-96 rotate-[-18deg] rounded-full opacity-90 blur-2xl"
        style={{ background: "linear-gradient(90deg,#f43f5e,#d946ef 55%,#7c3aed)" }} />
      <div className="relative">
        <div className="text-[34px] font-semibold leading-[1.1] tracking-tight">Find your<br /><span className="text-fuchsia-300">first role</span></div>
        <p className="mt-4 max-w-[16rem] text-[17px] font-medium leading-snug text-white/90">
          {fresh} genuine job{fresh === 1 ? "" : "s"} this week{today ? `, ${today} posted today` : ""}. No paid courses, no fees.
        </p>
      </div>
      <div className="relative mt-auto flex gap-2 pt-6">
        {onRun ? (
          <button disabled={running} onClick={onRun} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white py-3 text-[15px] font-medium text-slate-900 transition hover:bg-white/90 disabled:opacity-70">
            <RefreshCw className={`h-4 w-4 ${running ? "animate-spin" : ""}`} />{running ? "Searching…" : "Search for new jobs"}
          </button>
        ) : (
          <button onClick={onToday} className="flex-1 rounded-2xl bg-white py-3 text-[15px] font-medium text-slate-900 hover:bg-white/90">See today's jobs</button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the page
export default function JobBoard({ jobs, openJob, onRun, running, act, opened = {} }) {
  const [f, setF] = useState(() => ({ ...EMPTY, ...JSON.parse(sessionStorage.getItem("is_filters") || "{}") }));
  const [sort, setSort] = useState("match");
  const [saved, setSaved] = useState(loadSaved);
  const [open, setOpen] = useState(false);  // filters drawer on phones
  const [moreCities, setMoreCities] = useState(false);
  useEffect(() => sessionStorage.setItem("is_filters", JSON.stringify(f)), [f]);

  // applied jobs live on the Applied page; jobs you opened with Apply wait at the end ("did you apply?")
  const all = useMemo(() => (jobs || []).filter((r) => r.user_status !== "applied" && !["sent", "replied"].includes(r.status)), [jobs]);
  const toggle = (key, v) => setF((p) => ({ ...p, [key]: p[key].includes(v) ? p[key].filter((x) => x !== v) : [...p[key], v] }));
  const save = (id) => setSaved((s) => {
    const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id);
    localStorage.setItem(SAVED_KEY, JSON.stringify([...n])); return n;
  });

  // every filter except the one named, so counts show what you'd get by ticking that option
  const pass = (r, skip) => {
    const t = f.text.trim().toLowerCase();
    const lim = PERIODS.find((p) => p[0] === f.period)[2];
    return (!t || `${r.title} ${r.company} ${r.location} ${r.summary || ""}`.toLowerCase().includes(t))
      && (skip === "period" || daysOld(r) <= lim)
      && (skip === "kinds" || !f.kinds.length || f.kinds.includes(r.kind))
      && (skip === "modes" || !f.modes.length || f.modes.includes(r.work_mode || "onsite"))
      && (skip === "cities" || !f.cities.length || f.cities.includes(cityOf(r)))
      && (skip === "comps" || !f.comps.length || f.comps.includes(r.competition))
      && (skip === "states" || !f.states.length || f.states.includes(r.status))
      && (skip === "range" || ((r.score ?? 0) >= f.min && (r.score ?? 0) <= f.max))
      && (!f.saved || saved.has(r.id));
  };
  const count = (skip, fn) => all.filter((r) => pass(r, skip) && fn(r)).length;

  const list = useMemo(() => {
    const l = all.filter((r) => pass(r));
    const back = (a, b) => (!!opened[a.id]) - (!!opened[b.id]);
    return sort === "new" ? l.sort((a, b) => back(a, b) || when(b) - when(a)) : l.sort((a, b) => back(a, b) || (b.score ?? 0) - (a.score ?? 0) || when(b) - when(a));
  }, [all, f, sort, saved, opened]);  // eslint-disable-line react-hooks/exhaustive-deps

  const cities = useMemo(() => {
    const m = {};
    all.forEach((r) => { const c = cityOf(r); m[c] = (m[c] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [all]);

  const chips = [
    f.text && ["text", `“${f.text}”`, () => setF({ ...f, text: "" })],
    f.period !== "all" && ["period", PERIODS.find((p) => p[0] === f.period)[1], () => setF({ ...f, period: "all" })],
    ...f.kinds.map((k) => [k, KIND[k], () => toggle("kinds", k)]),
    ...f.modes.map((k) => [k, MODE[k], () => toggle("modes", k)]),
    ...f.cities.map((k) => [k, k, () => toggle("cities", k)]),
    ...f.comps.map((k) => [k, COMP[k], () => toggle("comps", k)]),
    ...f.states.map((k) => [k, STATE[k], () => toggle("states", k)]),
    (f.min > 0 || f.max < 100) && ["range", `${f.min}–${f.max}% match`, () => setF({ ...f, min: 0, max: 100 })],
    f.saved && ["saved", "Saved", () => setF({ ...f, saved: false })],
  ].filter(Boolean);

  const fresh = all.filter((r) => daysOld(r) <= 7).length;
  const today = all.filter((r) => daysOld(r) === 0).length;
  const showPromo = !chips.length && list.length >= 2;
  const sig = JSON.stringify([f, sort]);  // re-key the grid so the cards animate in after every filter change

  if (!jobs) return <div className="py-20 text-center text-sm text-slate-400">Loading…</div>;

  const sidebar = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold tracking-tight">Filters</h2>
        <button className="text-[15px] font-medium text-brand-500 hover:text-brand-600 disabled:text-slate-300" disabled={!chips.length}
          onClick={() => setF(EMPTY)}>Reset all</button>
      </div>
      <Group title="Date posted">
        {PERIODS.map(([k, label]) => (
          <label key={k} className="flex cursor-pointer items-center gap-3 py-1.5 text-[15px] text-slate-700 hover:text-slate-950">
            <input type="radio" name="period" className="check !rounded-full" checked={f.period === k} onChange={() => setF({ ...f, period: k })} />
            <span className="flex-1">{label}</span>
            <span className="text-xs tabular-nums text-slate-400">{count("period", (r) => daysOld(r) <= PERIODS.find((p) => p[0] === k)[2])}</span>
          </label>
        ))}
      </Group>
      <Group title="Job type">
        {Object.entries(KIND).map(([k, l]) => <Check key={k} label={l} on={f.kinds.includes(k)} n={count("kinds", (r) => r.kind === k)} onClick={() => toggle("kinds", k)} />)}
      </Group>
      <Group title="Match score"><Range jobs={all} min={f.min} max={f.max} set={(min, max) => setF({ ...f, min, max })} /></Group>
      <Group title="City">
        {(moreCities ? cities : cities.slice(0, 7)).map((c) => (
          <Check key={c} label={c} on={f.cities.includes(c)} n={count("cities", (r) => cityOf(r) === c)} onClick={() => toggle("cities", c)} />
        ))}
        {cities.length > 7 && <button className="mt-1 text-sm font-medium text-brand-500" onClick={() => setMoreCities(!moreCities)}>{moreCities ? "Show fewer" : `Show all ${cities.length} cities`}</button>}
      </Group>
      <Group title="Work style">
        {Object.entries(MODE).map(([k, l]) => <Check key={k} label={l} on={f.modes.includes(k)} n={count("modes", (r) => (r.work_mode || "onsite") === k)} onClick={() => toggle("modes", k)} />)}
      </Group>
      <Group title="Competition">
        {Object.entries(COMP).map(([k, l]) => <Check key={k} label={l} on={f.comps.includes(k)} n={count("comps", (r) => r.competition === k)} onClick={() => toggle("comps", k)} />)}
      </Group>
      <Group title="Application">
        {Object.entries(STATE).map(([k, l]) => <Check key={k} label={l} on={f.states.includes(k)} n={count("states", (r) => r.status === k)} onClick={() => toggle("states", k)} />)}
        <Check label="Saved only" on={f.saved} n={all.filter((r) => saved.has(r.id)).length} onClick={() => setF({ ...f, saved: !f.saved })} />
      </Group>
    </div>
  );

  return (
    <div className="flex gap-6">
      <aside className="scroll-thin sticky top-4 hidden max-h-[calc(100vh-2rem)] w-[270px] shrink-0 self-start overflow-y-auto rounded-[26px] border border-slate-200/80 bg-white p-6 lg:block">
        {sidebar}
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={() => setOpen(false)}>
          <div className="drawer scroll-thin h-full w-[300px] overflow-y-auto bg-white p-6" onClick={(e) => e.stopPropagation()}>{sidebar}</div>
        </div>
      )}

      <div className="min-w-0 flex-1">
        {/* search bar + active filter chips */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-slate-200"><Search className="h-5 w-5 text-slate-700" /></div>
            <input value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder="Search role, company or skill"
              className="w-full bg-transparent text-2xl font-medium tracking-tight text-slate-900 outline-none placeholder:text-slate-300" />
          </div>
          <div className="lg:hidden"><button className="btn-ghost" onClick={() => setOpen(true)}><SlidersHorizontal className="h-4 w-4" /> Filters{chips.length ? ` (${chips.length})` : ""}</button></div>
        </div>
        {!!chips.length && (
          <div className="mt-4 flex flex-wrap gap-2">
            {chips.map(([k, l, rm]) => (
              <button key={k} onClick={rm} className="pop inline-flex items-center gap-2.5 rounded-full border border-slate-800 py-2 pl-4 pr-2 text-[15px] text-slate-800 transition hover:bg-slate-50">
                {l}<span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-white"><X className="h-3 w-3" strokeWidth={3} /></span>
              </button>
            ))}
          </div>
        )}

        {/* timeline tabs */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="scroll-thin flex max-w-full gap-1 overflow-x-auto rounded-full bg-slate-100 p-1">
            {PERIODS.map(([k, label, lim]) => {
              const n = count("period", (r) => daysOld(r) <= lim);
              return (
                <button key={k} onClick={() => setF({ ...f, period: k })}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-sm transition ${f.period === k ? "bg-white font-semibold text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                  {label} <span className={`ml-1 tabular-nums ${f.period === k ? "text-brand-500" : "text-slate-400"}`}>{n}</span>
                </button>
              );
            })}
          </div>
          <div className="ml-auto flex items-center gap-2 text-sm text-slate-500">
            <span><b className="font-semibold text-slate-900">{list.length}</b> job{list.length === 1 ? "" : "s"}</span>
            <button className="btn-ghost !py-1.5" onClick={() => setSort(sort === "match" ? "new" : "match")}>
              <ArrowUpDown className="h-4 w-4" /> {sort === "match" ? "Best match" : "Newest first"}
            </button>
          </div>
        </div>

        {/* cards */}
        {list.length ? (
          <div key={sig} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((r, i) => (
              <FragmentWithPromo key={r.id} show={showPromo && i === 1}
                promo={<Promo fresh={fresh} today={today} onRun={onRun} running={running} onToday={() => setF({ ...f, period: "today" })} />}>
                <JobCard r={r} i={i} saved={saved.has(r.id)} onSave={save} onOpen={openJob} act={act} opened={!!opened[r.id]} />
              </FragmentWithPromo>
            ))}
          </div>
        ) : (
          <div className="pop mt-5 rounded-[26px] border border-dashed border-slate-300 px-6 py-16 text-center">
            <Briefcase className="mx-auto h-8 w-8 text-slate-300" />
            <div className="mt-3 font-medium text-slate-800">No jobs match these filters</div>
            <p className="mt-1 text-sm text-slate-500">
              {f.period !== "all" ? "Try a longer time range, or " : "Try "}removing a filter.
            </p>
            <button className="btn-primary mt-4" onClick={() => setF(EMPTY)}><Sparkles className="h-4 w-4" /> Show all jobs</button>
          </div>
        )}
        {!!list.length && (
          <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400"><Users className="h-3.5 w-3.5" /> Competition is estimated from where the job was posted and how many people applied.</p>
        )}
      </div>
    </div>
  );
}

function FragmentWithPromo({ show, promo, children }) {
  return show ? <>{promo}{children}</> : children;
}
