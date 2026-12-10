import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowUpRight, Bell, Check, CheckCircle2, ChevronDown, FileUp, Globe, MapPin, Plus, Search, ShieldCheck, X,
} from "lucide-react";

// ================================================================ Companies
// Data: /api/directory (companies + every open role, compact, with its rule-based match score),
// /api/openings/{id} (one role's full breakdown and description, loaded when opened), /api/candidate, /api/notifications.

const BAND = {
  Excellent: "bg-emerald-600 text-white",
  Strong: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15",
  Potential: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/15",
  Low: "bg-slate-100 text-slate-500",
};
const PART = { skills: "Skills", role: "Role", experience: "Experience", location: "Location", education: "Education" };
const SIZE = ["1-10", "11-50", "51-200", "201-1000", "1000+"];
const REGION = { south: "South India", india: "Rest of India", other: "Outside India / unknown" };
const BOARD = { page: "their careers page", keka: "Keka", zoho: "Zoho Recruit", zohocom: "Zoho Recruit", freshteam: "Freshteam",
  greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", workable: "Workable", recruitee: "Recruitee", breezy: "Breezy",
  teamtailor: "Teamtailor", personio: "Personio", bamboohr: "BambooHR", rippling: "Rippling" };

const ago = (iso) => {
  if (!iso) return "never";
  const m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 43200 ? `${Math.round(m / 1440)} d ago`
    : new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });
};
const isRemote = (o) => o.work_mode === "remote" || /remote|work from home|anywhere/i.test(o.location || "");
const place = (o) => (isRemote(o) ? "Remote" : (o.location || "Location not given").split(/;|\|/)[0].split(",").slice(0, 2).join(","));
const live = (o) => o.last_seen && Date.now() - new Date(o.last_seen) < 3 * 864e5;
const hue = (n) => [...(n || "?")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;

export function CoMark({ name, size = "h-10 w-10 text-[13px]" }) {
  const h = hue(name);
  return (
    <div className={`grid shrink-0 place-items-center rounded-lg font-semibold ${size}`} style={{ background: `hsl(${h} 45% 95%)`, color: `hsl(${h} 35% 32%)` }}>
      {(name || "?").replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?"}
    </div>
  );
}

export function Score({ s, band, big }) {
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-md font-semibold tabular-nums ${BAND[band] || BAND.Low} ${big ? "h-10 min-w-[3.5rem] px-2 text-[17px]" : "h-6 min-w-[2.75rem] px-1.5 text-[12.5px]"}`}>{s}%</span>;
}

// ---------------------------------------------------------------- one role's breakdown (loaded on open)
const detailCache = new Map();
function useDetail(api, id, on) {
  const [d, setD] = useState(() => detailCache.get(id) || null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    if (!on || d) return;
    api.get(`/api/openings/${encodeURIComponent(id)}`).then((x) => { detailCache.set(id, x); setD(x); }).catch(() => setErr(true));
  }, [on, id]);  // eslint-disable-line react-hooks/exhaustive-deps
  return [d, err];
}

export function MatchPanel({ m }) {
  if (!m) return null;
  return (
    <div>
      <div className="flex items-center gap-3">
        <Score s={m.score} band={m.band} big />
        <div>
          <div className="text-[15px] font-semibold text-slate-900">{m.band} match</div>
          <div className="text-[13px] text-slate-500">{m.verdict}</div>
        </div>
      </div>
      <div className="mt-4 space-y-2.5">
        {Object.entries(m.parts).map(([k, [got, max, note]]) => (
          <div key={k} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2.75rem] items-center gap-3">
            <span className="text-[13px] text-slate-600">{PART[k]}</span>
            <div className="min-w-0">
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${got / max >= 0.75 ? "bg-emerald-500" : got / max >= 0.4 ? "bg-amber-400" : "bg-rose-400"}`} style={{ width: `${Math.max(3, (got / max) * 100)}%` }} /></div>
              <div className="mt-1 text-[12px] leading-snug text-slate-500">{note}</div>
            </div>
            <span className="text-right text-[12.5px] tabular-nums text-slate-500">{got}/{max}</span>
          </div>
        ))}
      </div>
      {m.advice?.length > 0 && <div className="mt-4 rounded-lg bg-slate-50 px-3 py-2.5 text-[13px] text-slate-600">{m.advice.join(". ")}.</div>}
    </div>
  );
}

const Tag = ({ s, miss }) => <span className={`rounded px-1.5 py-px text-[12px] ${miss ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{miss ? `needs ${s}` : s}</span>;

// ---------------------------------------------------------------- one role row; opens in place
function RoleRow({ o, co, api, open, onToggle, act, opened, showCompany, onCompany }) {
  const [d, err] = useDetail(api, o.id, open);
  const fresher = /fresher/i.test(o.exp);
  return (
    <div className={`border-b border-slate-100 last:border-0 ${open ? "bg-slate-50/50" : ""}`}>
      <button onClick={onToggle} className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-slate-50 md:px-5">
        {showCompany && <CoMark name={co?.name || ""} />}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-slate-900">{o.title}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-slate-500">
            {showCompany && <span className="font-medium text-slate-700">{co?.name}</span>}
            {showCompany && <span className="text-slate-300">·</span>}
            <span>{place(o)}</span>
            <span className="text-slate-300">·</span>
            <span>{ago(o.first_seen)}</span>
            {!o.exp_ok && <><span className="text-slate-300">·</span><span className="text-rose-600">{o.exp}</span></>}
            {o.exp_ok && fresher && <><span className="text-slate-300">·</span><span className="text-emerald-700">freshers welcome</span></>}
            {opened && <><span className="text-slate-300">·</span><span className="text-amber-700">opened, not applied</span></>}
          </div>
          {(o.matched.length > 0 || o.missing.length > 0) && (
            <div className="mt-2 hidden flex-wrap gap-1 sm:flex">
              {o.matched.slice(0, 4).map((s) => <Tag key={s} s={s} />)}
              {o.missing.slice(0, 2).map((s) => <Tag key={s} s={s} miss />)}
            </div>
          )}
        </div>
        <Score s={o.score} band={o.band} />
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="fade grid gap-6 px-4 pb-5 pt-1 md:grid-cols-[minmax(0,1fr)_300px] md:px-5">
          <div className="min-w-0">
            {!d && !err && <div className="h-24 animate-pulse rounded-lg bg-slate-100" />}
            {err && <p className="text-[13px] text-slate-500">The full description opens on their site.</p>}
            {d && <p className="line-clamp-[9] whitespace-pre-line text-[13.5px] leading-relaxed text-slate-600">{d.description || "No description given on their page."}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button onClick={() => act.apply({ id: o.id, url: o.url, title: o.title, company: co?.name })} className="btn-dark">Apply on their site <ArrowUpRight className="h-4 w-4" /></button>
              {opened && act.applied && <button onClick={() => act.applied(o)} className="btn-ghost"><Check className="h-4 w-4" /> I applied</button>}
              {showCompany && onCompany && <button onClick={() => onCompany(o.company_key)} className="btn-link">All roles at {co?.name}</button>}
            </div>
            <p className="mt-3 text-[12px] text-slate-400">
              {o.department ? `${o.department} · ` : ""}{o.posted_at ? `posted ${new Date(o.posted_at).toLocaleDateString([], { day: "numeric", month: "short" })} · ` : ""}
              {live(o) ? `still listed ${ago(o.last_seen)}` : `not re-verified since ${ago(o.last_seen)}`}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            {d ? <MatchPanel m={d.match} /> : <div className="h-40 animate-pulse rounded-lg bg-slate-100" />}
          </div>
        </div>
      )}
    </div>
  );
}

function RoleList({ list, coOf, api, act, opened, showCompany = true, onCompany, empty, step = 25 }) {
  const [open, setOpen] = useState(null);
  const [show, setShow] = useState(step);
  useEffect(() => setShow(step), [list.length, step]);
  if (!list.length) return <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-[14px] text-slate-500">{empty || "Nothing here yet."}</div>;
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {list.slice(0, show).map((o) => <RoleRow key={o.id} o={o} co={coOf[o.company_key]} api={api} open={open === o.id} onToggle={() => setOpen(open === o.id ? null : o.id)}
        act={act} opened={!!opened[o.id]} showCompany={showCompany} onCompany={onCompany} />)}
      {list.length > show && <button onClick={() => setShow(show + step)} className="w-full border-t border-slate-100 py-3 text-[13.5px] font-medium text-slate-600 hover:bg-slate-50">Show more ({list.length - show} left)</button>}
    </div>
  );
}

// ---------------------------------------------------------------- one company
function CompanyView({ c, ops, closed, coOf, api, act, opened, onBack }) {
  const [q, setQ] = useState("");
  const [min, setMin] = useState(0);
  const list = ops.filter((o) => (!q || `${o.title} ${o.location} ${o.department}`.toLowerCase().includes(q.toLowerCase())) && o.score >= min)
    .sort((a, b) => b.score - a.score);
  const facts = [
    c.city && [MapPin, c.city],
    c.industry && [Globe, c.industry + (c.size ? ` · ${c.size} people (estimate)` : "")],
  ].filter(Boolean);
  return (
    <div className="fade">
      <button onClick={onBack} className="btn-link mb-5"><ArrowLeft className="h-4 w-4" /> Companies</button>
      <div className="flex flex-wrap items-start gap-4">
        <CoMark name={c.name} size="h-14 w-14 text-lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">{c.name}</h1>
            {c.verified === "employer" && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-medium text-emerald-700"><ShieldCheck className="h-3.5 w-3.5" /> Real employer</span>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-slate-500">
            {facts.map(([I, t], i) => <span key={i} className="inline-flex items-center gap-1"><I className="h-3.5 w-3.5" />{t}</span>)}
            <span>Hiring on {BOARD[c.board] || "their careers page"} · checked {ago(c.last_checked)}</span>
          </div>
        </div>
        <div className="flex gap-2">
          {c.website && <a href={c.website} target="_blank" rel="noreferrer" className="btn-ghost">Website</a>}
          {c.careers_url && <a href={c.careers_url} target="_blank" rel="noreferrer" className="btn-dark">Careers page <ArrowUpRight className="h-4 w-4" /></a>}
        </div>
      </div>
      <div className="mt-6 grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {[[c.openings, "open roles"], [c.matches, "match you (60%+)"], [c.new_week, "new this week"]].map(([n, l]) => (
          <div key={l} className="px-5 py-4"><div className="text-[22px] font-semibold tabular-nums text-slate-900">{n}</div><div className="text-[12.5px] text-slate-500">{l}</div></div>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <SearchBox v={q} set={setQ} ph="Search roles" />
        <Select v={min} set={(v) => setMin(+v)} opts={[[0, "Any match"], [60, "60%+"], [75, "75%+"]]} />
      </div>
      <div className="mt-3"><RoleList list={list} coOf={coOf} api={api} act={act} opened={opened} showCompany={false} empty="No roles stored for this company yet. Check their careers page." /></div>
      {c.stored < c.openings && <p className="mt-3 text-[12.5px] text-slate-500">{c.openings - c.stored} more roles on their page appear here after the next check.</p>}
      {closed.length > 0 && (
        <div className="mt-8">
          <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-slate-500">Closed recently</h3>
          {closed.map((x) => <div key={x.id} className="flex justify-between py-1 text-[13.5px] text-slate-400"><span className="truncate line-through">{x.title}</span><span>{ago(x.closed_at)}</span></div>)}
        </div>
      )}
    </div>
  );
}

const SearchBox = ({ v, set, ph }) => (
  <div className="relative min-w-[220px] flex-1">
    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    <input value={v} onChange={(e) => set(e.target.value)} placeholder={ph} className="input !pl-9" />
  </div>
);
const Select = ({ v, set, opts }) => (
  <select value={v} onChange={(e) => set(e.target.value)} className="input !w-auto cursor-pointer pr-8">{opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
);

// ---------------------------------------------------------------- the page
export default function Companies({ api, act, opened = {}, go, initialTab, careers }) {
  const [d, setD] = useState(null);
  const [prof, setProf] = useState(null);
  const [tab, setTab] = useState(() => initialTab || sessionStorage.getItem("is_co_tab") || "foryou");
  const [sel, setSel] = useState(null);
  const [f, setF] = useState({ q: "", region: "", size: "", industry: "", all: false, sort: "matches" });
  const [of, setOf] = useState({ q: "", min: 60, region: "", kind: "", fresh: false });
  useEffect(() => {
    api.get("/api/directory").then(setD).catch(() => setD({ companies: [], openings: [], closed: [] }));
    api.get("/api/candidate").then(setProf).catch(() => {});
  }, [api]);
  useEffect(() => sessionStorage.setItem("is_co_tab", tab), [tab]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [sel, tab]);

  const coOf = useMemo(() => Object.fromEntries((d?.companies || []).map((c) => [c.key, c])), [d]);
  const byCo = useMemo(() => {
    const m = {};
    (d?.openings || []).forEach((o) => { (m[o.company_key] = m[o.company_key] || []).push(o); });
    return m;
  }, [d]);
  const industries = useMemo(() => [...new Set((d?.companies || []).map((c) => c.industry).filter(Boolean))].sort(), [d]);

  if (sel && coOf[sel]) {
    return <div className="mx-auto max-w-[1080px]"><CompanyView c={coOf[sel]} ops={byCo[sel] || []} closed={(d.closed || []).filter((x) => x.company_key === sel)} coOf={coOf} api={api} act={act} opened={opened} onBack={() => setSel(null)} /></div>;
  }

  const ops = d?.openings || [];
  const week = Date.now() - 7 * 864e5;
  const ok = (o) => coOf[o.company_key]?.verified === "employer";
  const regionOf = (o) => (isRemote(o) ? "remote" : coOf[o.company_key]?.region || "other");
  const best = ops.filter((o) => ok(o) && o.score >= 75 && o.exp_ok && !opened[o.id]).sort((a, b) => b.score - a.score);
  const fresh = ops.filter((o) => ok(o) && o.exp_ok && o.score >= 60 && new Date(o.first_seen) > week && !best.includes(o))
    .sort((a, b) => new Date(b.first_seen) - new Date(a.first_seen));
  const hiring = (d?.companies || []).filter((c) => c.matches > 0 && c.verified === "employer").sort((a, b) => b.strong - a.strong || b.matches - a.matches).slice(0, 8);
  const companies = (d?.companies || []).filter((c) => (!f.q || `${c.name} ${c.domain} ${c.city} ${c.industry}`.toLowerCase().includes(f.q.toLowerCase()))
    && (!f.region || c.region === f.region) && (!f.size || c.size === f.size) && (!f.industry || c.industry === f.industry) && (f.all || c.matches > 0))
    .sort({ matches: (a, b) => b.strong - a.strong || b.matches - a.matches || b.best - a.best, openings: (a, b) => b.openings - a.openings,
      fresh: (a, b) => b.new_week - a.new_week, checked: (a, b) => (b.last_checked || "").localeCompare(a.last_checked || ""),
      name: (a, b) => a.name.localeCompare(b.name) }[f.sort]);
  const roles = ops.filter((o) => o.score >= of.min && (!of.q || `${o.title} ${coOf[o.company_key]?.name} ${o.location} ${o.department} ${o.matched.join(" ")}`.toLowerCase().includes(of.q.toLowerCase()))
    && (!of.region || regionOf(o) === of.region) && (!of.kind || o.kind === of.kind) && (!of.fresh || new Date(o.first_seen) > week))
    .sort((a, b) => b.score - a.score);
  const matching = ops.filter((o) => o.score >= 60).length;

  const TABS = [["foryou", "For you", best.length], ["companies", "Companies", (d?.companies || []).filter((c) => c.matches > 0).length],
    ["roles", "All roles", matching], ["careers", "Careers-page jobs", null]];

  return (
    <div className="mx-auto max-w-[1080px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">Companies</h1>
          <p className="mt-1 text-[14px] text-slate-500">
            {d ? <>{d.companies.length.toLocaleString("en-IN")} companies hiring on their own sites · {matching} roles match your resume</> : "Loading…"}
          </p>
        </div>
        {prof && (
          <button onClick={() => go && go("profile")} className="text-left text-[13px] text-slate-500 hover:text-slate-900 sm:text-right">
            Matching against <b className="font-medium text-slate-700">{(prof.skills_canonical || []).length} skills</b> · {prof.level}<br />
            <span className="underline decoration-slate-300 underline-offset-2">Edit resume profile</span>
          </button>
        )}
      </div>

      <div className="no-bar mt-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map(([k, l, n]) => (
          <button key={k} onClick={() => { setTab(k); setSel(null); }} className={`relative -mb-px whitespace-nowrap border-b-2 px-3 pb-2.5 text-[14px] font-medium transition ${tab === k ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {l}{n != null && <span className="ml-1.5 tabular-nums text-slate-400">{n}</span>}
          </button>
        ))}
      </div>

      {!d && tab !== "careers" && <div className="mt-6 space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-white" />)}</div>}

      {d && tab === "foryou" && (
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0 space-y-8">
            <section>
              <h2 className="mb-1 text-[16px] font-semibold text-slate-900">Best matches</h2>
              <p className="mb-3 text-[13px] text-slate-500">75%+ match, fresher-friendly, at companies checked to be real employers.</p>
              <RoleList list={best} coOf={coOf} api={api} act={act} opened={opened} onCompany={setSel} step={10} empty="No strong matches right now. Roles are checked every hour." />
            </section>
            {fresh.length > 0 && (
              <section>
                <h2 className="mb-1 text-[16px] font-semibold text-slate-900">Also new this week</h2>
                <p className="mb-3 text-[13px] text-slate-500">60%+ match, first seen in the last 7 days.</p>
                <RoleList list={fresh} coOf={coOf} api={api} act={act} opened={opened} onCompany={setSel} step={6} />
              </section>
            )}
          </div>
          <aside className="min-w-0 space-y-8">
            <section>
              <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-slate-500">Hiring for you</h2>
              <div className="space-y-1">
                {hiring.map((c) => (
                  <button key={c.key} onClick={() => setSel(c.key)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-white">
                    <CoMark name={c.name} size="h-8 w-8 text-[11px]" />
                    <div className="min-w-0 flex-1"><div className="truncate text-[14px] font-medium text-slate-900">{c.name}</div><div className="truncate text-[12px] text-slate-500">{c.city || REGION[c.region]}</div></div>
                    <span className="text-[13px] font-semibold tabular-nums text-emerald-700">{c.matches}</span>
                  </button>
                ))}
                {!hiring.length && <p className="px-2 text-[13px] text-slate-500">None yet.</p>}
              </div>
            </section>
            {d.closed?.length > 0 && (
              <section>
                <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-slate-500">Closed recently</h2>
                {d.closed.slice(0, 6).map((x) => <div key={x.id} className="px-2 py-1.5 text-[13px]"><div className="truncate text-slate-500 line-through">{x.title}</div><div className="text-[12px] text-slate-400">{x.company} · {ago(x.closed_at)}</div></div>)}
              </section>
            )}
            <p className="px-2 text-[12px] leading-relaxed text-slate-400">The match is rules, not a guess: skills 50, role 25, experience 15, location 5, education 5. Open a role to see its parts.</p>
          </aside>
        </div>
      )}

      {d && tab === "companies" && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox v={f.q} set={(v) => setF({ ...f, q: v })} ph="Search companies, cities, industries" />
            <Select v={f.region} set={(v) => setF({ ...f, region: v })} opts={[["", "Any location"], ...Object.entries(REGION)]} />
            <Select v={f.size} set={(v) => setF({ ...f, size: v })} opts={[["", "Any size"], ...SIZE.map((s) => [s, `${s} people`])]} />
            {industries.length > 0 && <Select v={f.industry} set={(v) => setF({ ...f, industry: v })} opts={[["", "Any industry"], ...industries.map((i) => [i, i])]} />}
            <Select v={f.sort} set={(v) => setF({ ...f, sort: v })} opts={[["matches", "Best for you"], ["openings", "Most roles"], ["fresh", "Newest roles"], ["checked", "Recently checked"], ["name", "A–Z"]]} />
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-[13px] text-slate-600"><input type="checkbox" className="check" checked={f.all} onChange={(e) => setF({ ...f, all: e.target.checked })} /> Also show companies with no role for me ({d.companies.length.toLocaleString("en-IN")} in all)</label>
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {companies.slice(0, 200).map((c) => (
              <button key={c.key} onClick={() => setSel(c.key)} className="flex w-full items-center gap-4 border-b border-slate-100 px-4 py-3 text-left transition last:border-0 hover:bg-slate-50 md:px-5">
                <CoMark name={c.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5"><span className="truncate text-[15px] font-semibold text-slate-900">{c.name}</span>{c.verified === "employer" && <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />}</div>
                  <div className="truncate text-[13px] text-slate-500">{[c.city || REGION[c.region], c.industry, c.size && `${c.size} people`].filter(Boolean).join(" · ")}</div>
                </div>
                <div className="hidden w-24 text-right sm:block"><div className="text-[14px] font-semibold tabular-nums text-slate-800">{c.openings}</div><div className="text-[11.5px] text-slate-400">roles</div></div>
                <div className="w-24 text-right"><div className={`text-[14px] font-semibold tabular-nums ${c.matches ? "text-emerald-700" : "text-slate-300"}`}>{c.matches}</div><div className="text-[11.5px] text-slate-400">for you</div></div>
                <div className="hidden w-24 text-right text-[12px] text-slate-400 md:block">{ago(c.last_checked)}</div>
              </button>
            ))}
            {!companies.length && <div className="px-6 py-12 text-center text-[14px] text-slate-500">No companies match these filters.</div>}
          </div>
          {companies.length > 200 && <p className="mt-2 text-center text-[12.5px] text-slate-500">Showing 200 of {companies.length.toLocaleString("en-IN")}. Search to narrow down.</p>}
        </div>
      )}

      {d && tab === "roles" && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox v={of.q} set={(v) => setOf({ ...of, q: v })} ph="Search role, company, skill or city" />
            <Select v={of.min} set={(v) => setOf({ ...of, min: +v })} opts={[[0, "Any match"], [60, "60%+ match"], [75, "75%+ match"], [90, "90%+ match"]]} />
            <Select v={of.region} set={(v) => setOf({ ...of, region: v })} opts={[["", "Anywhere"], ["remote", "Remote"], ["south", "South India"], ["india", "Rest of India"]]} />
            <Select v={of.kind} set={(v) => setOf({ ...of, kind: v })} opts={[["", "Any type"], ["internship", "Internship"], ["fresher", "Fresher job"], ["job", "Full-time"]]} />
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-[13px] text-slate-600"><input type="checkbox" className="check" checked={of.fresh} onChange={(e) => setOf({ ...of, fresh: e.target.checked })} /> Only new this week</label>
          <div className="mt-3"><RoleList list={roles} coOf={coOf} api={api} act={act} opened={opened} onCompany={setSel} empty="No roles match these filters." /></div>
        </div>
      )}

      {tab === "careers" && <div className="mt-6">{careers}</div>}
    </div>
  );
}


// ---------------------------------------------------------------- notifications (bell in the header)
export function NotificationBell({ api, isStatic }) {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const load = () => api.get("/api/notifications").then(setList).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 120000); return () => clearInterval(t); }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const unread = list.filter((n) => n.state === "new").length;
  const set = (id, state) => {
    setList((l) => l.map((n) => (id === "all" ? (n.state === "new" ? { ...n, state: "read" } : n) : n.id === id ? { ...n, state } : n)));
    if (!isStatic) api.post(`/api/notifications/${id}`, { state }).catch(() => {});
  };
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} title="Notifications" className="hdr-icon">
        <Bell className="h-[17px] w-[17px]" />
        {unread > 0 && <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold leading-none text-white">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="fade absolute right-0 z-50 mt-2 w-[380px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="text-[14.5px] font-semibold text-slate-900">New matches for you{unread > 0 && <span className="ml-1.5 font-normal text-slate-400">{unread} unread</span>}</div>
            {unread > 0 && <button onClick={() => set("all", "read")} className="text-[12.5px] font-medium text-slate-500 hover:text-slate-900">Mark all read</button>}
          </div>
          <div className="scroll-thin max-h-[70vh] overflow-y-auto">
            {list.filter((n) => n.state !== "dismissed").map((n) => (
              <div key={n.id} className={`border-b border-slate-100 px-4 py-3 last:border-0 ${n.state === "new" ? "bg-sky-50/40" : ""}`}>
                <div className="flex items-start gap-3">
                  <CoMark name={n.company} size="h-8 w-8 text-[11px]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2"><span className="min-w-0 flex-1 text-[13.5px] font-semibold leading-snug text-slate-900">{n.title}</span><Score s={n.score} band={n.band} /></div>
                    <div className="text-[12.5px] text-slate-500">{n.company} · {n.location || "India"} · found {ago(n.discovered_at)}</div>
                    <div className="mt-1 text-[12.5px] text-slate-600">{n.why}. {n.experience}.</div>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[12.5px]">
                      <a href={n.url} target="_blank" rel="noreferrer" onClick={() => set(n.id, n.state === "new" ? "read" : n.state)} className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline">Apply <ArrowUpRight className="h-3.5 w-3.5" /></a>
                      <button onClick={() => set(n.id, n.state === "saved" ? "read" : "saved")} className={n.state === "saved" ? "font-medium text-sky-700" : "text-slate-500 hover:text-slate-900"}>{n.state === "saved" ? "Saved" : "Save"}</button>
                      <button onClick={() => set(n.id, "applied")} className={n.state === "applied" ? "inline-flex items-center gap-1 font-medium text-emerald-700" : "text-slate-500 hover:text-slate-900"}>{n.state === "applied" ? <><CheckCircle2 className="h-3.5 w-3.5" /> Applied</> : "Mark applied"}</button>
                      <button onClick={() => set(n.id, "dismissed")} className="ml-auto text-slate-400 hover:text-slate-700" title="Remove"><X className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {!list.length && <div className="px-6 py-10 text-center text-[13.5px] text-slate-500">No notifications yet. When a new opening matches your resume strongly, it appears here.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- your resume profile (Profile page)
function Chips({ items, onChange, placeholder, disabled }) {
  const [v, setV] = useState("");
  const add = () => { const t = v.trim(); if (t && !items.includes(t)) onChange([...items, t]); setV(""); };
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2">
      {items.map((s) => (
        <span key={s} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[13px] text-slate-700">{s}
          {!disabled && <button onClick={() => onChange(items.filter((x) => x !== s))} className="text-slate-400 hover:text-slate-900"><X className="h-3 w-3" /></button>}</span>
      ))}
      {!disabled && <span className="inline-flex items-center gap-1"><input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
        placeholder={placeholder} className="w-36 bg-transparent px-1 py-0.5 text-[13px] outline-none placeholder:text-slate-400" />
        {v && <button onClick={add} className="text-slate-500 hover:text-slate-900"><Plus className="h-3.5 w-3.5" /></button>}</span>}
    </div>
  );
}

export function ResumeProfile({ api, isStatic, toast }) {
  const [p, setP] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const file = useRef(null);
  useEffect(() => { api.get("/api/candidate").then(setP).catch(() => {}); }, [api]);
  if (!p) return null;
  const set = (k, v) => { setP({ ...p, [k]: v }); setDirty(true); };
  const upload = async (f) => {
    if (!f) return;
    setBusy(true);
    const fd = new FormData(); fd.append("file", f);
    try {
      const r = await fetch("/api/candidate/resume", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || "upload failed");
      setP(j); setDirty(false); toast && toast("Resume read. Check the profile below; every match score now uses it.");
    } catch (e) { toast && toast(e.message); } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/candidate", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
      setP(await r.json()); setDirty(false); toast && toast("Profile saved. Match scores are recalculated.");
    } finally { setBusy(false); }
  };
  const MODES = [["remote", "Remote"], ["hybrid", "Hybrid"], ["onsite", "In office"]];
  const TYPES = [["internship", "Internships"], ["fresher", "Fresher roles"], ["job", "Full-time jobs"]];
  const flip = (k, v) => set(k, (p[k] || []).includes(v) ? p[k].filter((x) => x !== v) : [...(p[k] || []), v]);
  return (
    <div className="card mb-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold text-slate-900">Resume profile for matching</h2>
          <p className="mt-1 max-w-xl text-[13.5px] text-slate-500">Every opening is scored against this. Upload a resume (PDF or DOCX) to rebuild it, then fix anything below. From: {p.source}{p.updated_at ? `, ${ago(p.updated_at)}` : ""}.</p>
        </div>
        {!isStatic && (
          <div className="flex gap-2">
            <input ref={file} type="file" accept=".pdf,.docx" className="hidden" onChange={(e) => upload(e.target.files[0])} />
            <button disabled={busy} onClick={() => file.current.click()} className="btn-ghost"><FileUp className="h-4 w-4" /> {busy ? "Reading…" : "Upload resume"}</button>
            <button disabled={!dirty || busy} onClick={save} className="btn-dark">Save changes</button>
          </div>
        )}
      </div>
      {isStatic && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[13px] text-amber-800">Uploading and editing work on the PC app (start.bat). Here you can see what is used.</p>}
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="md:col-span-2"><div className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-slate-500">Skills <span className="normal-case tracking-normal text-slate-400">({(p.skills_canonical || []).length} recognised for matching: {(p.skills_canonical || []).join(", ")})</span></div>
          <Chips items={p.skills || []} onChange={(v) => set("skills", v)} placeholder="Add a skill" disabled={isStatic} /></div>
        <div><div className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-slate-500">Roles you want</div><Chips items={p.roles || []} onChange={(v) => set("roles", v)} placeholder="Add a role" disabled={isStatic} /></div>
        <div><div className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-slate-500">Cities you'd work in</div><Chips items={p.locations || []} onChange={(v) => set("locations", v)} placeholder="Add a city" disabled={isStatic} /></div>
        <div><div className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-slate-500">Work style</div>
          <div className="flex gap-1.5">{MODES.map(([k, l]) => <button key={k} disabled={isStatic} onClick={() => flip("work_modes", k)} className={`rounded-lg border px-3 py-1.5 text-[13px] ${(p.work_modes || []).includes(k) ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 text-slate-700"}`}>{l}</button>)}</div></div>
        <div><div className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-slate-500">Looking for</div>
          <div className="flex gap-1.5">{TYPES.map(([k, l]) => <button key={k} disabled={isStatic} onClick={() => flip("job_types", k)} className={`rounded-lg border px-3 py-1.5 text-[13px] ${(p.job_types || []).includes(k) ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 text-slate-700"}`}>{l}</button>)}</div></div>
        <div><div className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-slate-500">Years of full-time work</div>
          <input type="number" min="0" step="0.5" disabled={isStatic} value={p.experience_years ?? 0} onChange={(e) => set("experience_years", +e.target.value)} className="input !w-28" />
          <span className="ml-2 text-[13px] text-slate-500">internships don't count</span></div>
        <div><div className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-slate-500">Education</div>
          <div className="space-y-1 text-[13.5px] text-slate-700">{(p.education || []).map((e, i) => <div key={i}>{e.degree}{e.school ? `, ${e.school}` : ""}{e.years ? ` (${e.years})` : ""}</div>)}</div></div>
        <div className="md:col-span-2"><div className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-slate-500">Projects and experience read from the resume</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {(p.projects || []).map((x, i) => <div key={"p" + i} className="rounded-xl bg-slate-50 px-3 py-2 text-[13px]"><div className="font-medium text-slate-800">{x.title}</div><div className="text-slate-500">{x.stack}{x.note ? ` · ${x.note}` : ""}</div></div>)}
            {(p.experience || []).map((x, i) => <div key={"e" + i} className="rounded-xl bg-slate-50 px-3 py-2 text-[13px]"><div className="font-medium text-slate-800">{x.role}</div><div className="text-slate-500">{x.company}{x.dates ? ` · ${x.dates}` : ""}</div></div>)}
          </div></div>
      </div>
    </div>
  );
}
