import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ArrowLeft, ArrowUpRight, Bell, Briefcase, Building2, Check, CheckCircle2, ChevronRight, Clock, FileUp,
  Globe, MapPin, Plus, Search, ShieldCheck, Sparkles, X,
} from "lucide-react";

// ================================================================ Company intelligence
// Companies -> a company's openings -> one opening's match breakdown -> apply.
// Data: /api/directory (companies + every open opening with its rule-based match), /api/candidate (your profile),
// /api/notifications. Match scores come from hunter/matching.py; every number has its parts shown.

const BAND = {
  Excellent: "bg-emerald-600 text-white", Strong: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20",
  Potential: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20", Low: "bg-slate-100 text-slate-500",
};
const PART = { skills: "Skills", role: "Role", experience: "Experience", location: "Location", education: "Education" };
const SIZE = ["1-10", "11-50", "51-200", "201-1000", "1000+"];
const REGION = { south: "South India", india: "Rest of India", other: "Outside India / unknown" };
const BOARD = { page: "Careers page", keka: "Keka", zoho: "Zoho Recruit", zohocom: "Zoho Recruit", freshteam: "Freshteam",
  greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", workable: "Workable", recruitee: "Recruitee", breezy: "Breezy",
  teamtailor: "Teamtailor", personio: "Personio", bamboohr: "BambooHR", rippling: "Rippling" };

const ago = (iso) => {
  if (!iso) return "never";
  const m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 43200 ? `${Math.round(m / 1440)} d ago` : new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });
};
const isRemote = (o) => o.work_mode === "remote" || /remote|work from home|anywhere/i.test(o.location || "");
const place = (o) => (isRemote(o) ? "Remote" : (o.location || "Location not given").split(/;|\|/)[0].split(",").slice(0, 2).join(","));
const initials = (n) => (n || "?").replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const TONES = ["bg-[#e8eefc] text-[#2f4a8a]", "bg-[#e6f4ee] text-[#21614a]", "bg-[#fbeee4] text-[#8a4b21]", "bg-[#f1ecfb] text-[#55388f]", "bg-[#eef1f4] text-[#3c4a5c]"];
const tone = (n) => TONES[[...(n || "?")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length];
// a verified-live opening was seen on the company's page in the last 3 days
const live = (o) => o.last_seen && Date.now() - new Date(o.last_seen) < 3 * 864e5;

export function CoMark({ name, size = "h-10 w-10 text-[13px]" }) {
  return <div className={`grid shrink-0 place-items-center rounded-xl font-semibold ${tone(name)} ${size}`}>{initials(name)}</div>;
}

export function Score({ s, band, big }) {
  return <span className={`inline-flex items-center justify-center rounded-lg font-semibold tabular-nums ${BAND[band] || BAND.Low} ${big ? "px-2.5 py-1 text-[15px]" : "px-1.5 py-0.5 text-[12px]"}`}>{s}%</span>;
}

// ---------------------------------------------------------------- the match breakdown (used everywhere)
export function MatchPanel({ m }) {
  if (!m) return null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Score s={m.score} band={m.band} big />
        <div>
          <div className="text-[15px] font-semibold text-slate-900">{m.band} match · {m.verdict}</div>
          <div className="text-[12.5px] text-slate-500">Rule-based: skills, role, experience, location and education, each with its share.</div>
        </div>
      </div>
      <div className="space-y-2">
        {Object.entries(m.parts).map(([k, [got, max, note]]) => (
          <div key={k} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-[13px]">
            <span className="font-medium text-slate-700">{PART[k]}</span>
            <div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-slate-800" style={{ width: `${(got / max) * 100}%` }} /></div>
              <div className="mt-0.5 truncate text-[12px] text-slate-500">{note}</div>
            </div>
            <span className="text-right tabular-nums text-slate-600">{got}/{max}</span>
          </div>
        ))}
      </div>
      {(m.matched?.length > 0 || m.missing?.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-slate-500">You have</div>
            <div className="flex flex-wrap gap-1.5">{(m.matched || []).concat(m.preferred_matched || []).map((s) => <span key={s} className="rounded-md bg-emerald-50 px-2 py-0.5 text-[12.5px] text-emerald-800">{s}</span>)}
              {!m.matched?.length && !m.preferred_matched?.length && <span className="text-[13px] text-slate-400">none of the listed skills</span>}</div>
          </div>
          <div>
            <div className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-slate-500">Missing</div>
            <div className="flex flex-wrap gap-1.5">{(m.missing || []).map((s) => <span key={s} className="rounded-md bg-amber-50 px-2 py-0.5 text-[12.5px] text-amber-800">{s}</span>)}
              {!m.missing?.length && <span className="text-[13px] text-slate-400">nothing required</span>}</div>
          </div>
        </div>
      )}
      {m.advice?.length > 0 && <ul className="space-y-1 text-[13px] text-slate-600">{m.advice.map((a) => <li key={a} className="flex gap-2"><Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />{a}</li>)}</ul>}
    </div>
  );
}

// ---------------------------------------------------------------- one opening row (expands to its match)
function OpeningRow({ o, open, onToggle, act, opened, showCompany, onCompany }) {
  return (
    <div className={`border-b border-slate-100 last:border-0 ${open ? "bg-slate-50/60" : ""}`}>
      <button onClick={onToggle} className="flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50">
        {showCompany && <CoMark name={o.company} size="h-9 w-9 text-[12px]" />}
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold text-slate-900">{o.title}</span>
            <Score s={o.score} band={o.band} />
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] text-slate-500">
            {showCompany && <span className="font-medium text-slate-700">{o.company}</span>}
            {o.department && <span>{o.department}</span>}
            <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{place(o)}</span>
            <span className={o.exp_ok ? "" : "text-rose-600"}>{o.parts.experience[2]}</span>
            <span>found {ago(o.first_seen)}</span>
            {!live(o) && o.last_seen && <span className="text-amber-700">not re-verified since {ago(o.last_seen)}</span>}
            {opened && <span className="text-amber-700">opened, not applied yet</span>}
          </div>
          {(o.matched.length > 0 || o.missing.length > 0) && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {o.matched.slice(0, 5).map((s) => <span key={s} className="rounded bg-emerald-50 px-1.5 text-[11.5px] text-emerald-800">{s}</span>)}
              {o.missing.slice(0, 4).map((s) => <span key={s} className="rounded bg-amber-50 px-1.5 text-[11.5px] text-amber-800">{s}</span>)}
            </div>
          )}
        </div>
        <ChevronRight className={`mt-1 h-4 w-4 shrink-0 text-slate-400 transition ${open ? "rotate-90" : ""}`} />
      </button>
      {open && (
        <div className="fade border-t border-slate-100 px-4 py-4">
          <MatchPanel m={o} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button onClick={() => act.apply({ id: o.id, url: o.url, title: o.title, company: o.company })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-black">
              Apply on their site <ArrowUpRight className="h-4 w-4" /></button>
            {opened && act.applied && <button onClick={() => act.applied(o)} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-[13.5px] font-medium text-white hover:bg-emerald-700"><Check className="h-4 w-4" /> I applied</button>}
            {showCompany && onCompany && <button onClick={() => onCompany(o.company_key)} className="rounded-xl border border-slate-200 px-3.5 py-2 text-[13.5px] font-medium text-slate-700 hover:bg-white">All openings at {o.company}</button>}
            <span className="text-[12px] text-slate-400">{o.posted_at ? `Posted ${new Date(o.posted_at).toLocaleDateString([], { day: "numeric", month: "short" })} · ` : ""}last seen live {ago(o.last_seen)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function OpeningList({ list, act, opened, showCompany, onCompany, empty, limit = 30 }) {
  const [open, setOpen] = useState(null);
  const [show, setShow] = useState(limit);
  if (!list.length) return <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-[14px] text-slate-500">{empty || "Nothing here yet."}</div>;
  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {list.slice(0, show).map((o) => <OpeningRow key={o.id} o={o} open={open === o.id} onToggle={() => setOpen(open === o.id ? null : o.id)}
          act={act} opened={!!opened[o.id]} showCompany={showCompany} onCompany={onCompany} />)}
      </div>
      {list.length > show && <button onClick={() => setShow(show + 30)} className="mt-3 w-full rounded-xl border border-slate-200 bg-white py-2 text-[13.5px] font-medium text-slate-700 hover:bg-slate-50">Show {Math.min(30, list.length - show)} more</button>}
    </>
  );
}

// ---------------------------------------------------------------- one company
function CompanyView({ c, ops, closed, act, opened, onBack }) {
  const [q, setQ] = useState("");
  const [min, setMin] = useState(0);
  const [dept, setDept] = useState("");
  const depts = [...new Set(ops.map((o) => o.department).filter(Boolean))].sort();
  const list = ops.filter((o) => (!q || `${o.title} ${o.location} ${o.department}`.toLowerCase().includes(q.toLowerCase()))
    && o.score >= min && (!dept || o.department === dept)).sort((a, b) => b.score - a.score);
  const facts = [
    [MapPin, c.city ? `${c.city}${REGION[c.region] && c.region !== "other" ? ` · ${REGION[c.region]}` : ""}` : "Location not known"],
    [Building2, [c.industry, c.size && `${c.size} people (estimate)`].filter(Boolean).join(" · ") || "Industry and size not known"],
    [Briefcase, `Hiring on ${BOARD[c.board] || "their careers page"}`],
    [Clock, `Checked ${ago(c.last_checked)}${c.next_check ? ` · next ${new Date(c.next_check) > Date.now() ? "in " + ago(new Date(Date.now() * 2 - new Date(c.next_check)).toISOString()).replace(" ago", "") : "soon"}` : ""}`],
  ];
  return (
    <div className="fade">
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" /> All companies</button>
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start gap-4">
          <CoMark name={c.name} size="h-14 w-14 text-lg" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[24px] font-semibold tracking-tight text-slate-900">{c.name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px]">
              {c.website && <a href={c.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"><Globe className="h-3.5 w-3.5" />{c.domain || c.website}</a>}
              {c.careers_url && <a href={c.careers_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-slate-900 underline decoration-slate-300 underline-offset-4">Official careers page <ArrowUpRight className="h-3.5 w-3.5" /></a>}
              {c.verified === "employer"
                ? <span className="inline-flex items-center gap-1 text-emerald-700"><ShieldCheck className="h-3.5 w-3.5" /> Checked: real employer</span>
                : <span className="inline-flex items-center gap-1 text-slate-500"><AlertTriangle className="h-3.5 w-3.5" /> Not checked yet</span>}
            </div>
          </div>
          <div className="flex gap-6 text-right">
            <div><div className="text-[22px] font-semibold tabular-nums">{c.openings}</div><div className="text-[12px] text-slate-500">open roles</div></div>
            <div><div className="text-[22px] font-semibold tabular-nums text-emerald-700">{c.matches}</div><div className="text-[12px] text-slate-500">match you</div></div>
          </div>
        </div>
        <div className="mt-5 grid gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-2">
          {facts.map(([I, t], i) => <div key={i} className="flex items-center gap-2 text-[13.5px] text-slate-600"><I className="h-4 w-4 shrink-0 text-slate-400" />{t}</div>)}
        </div>
        {c.stored < c.openings && <p className="mt-3 text-[12.5px] text-slate-500">{c.openings - c.stored} more roles are listed on their page; they appear here after the next check reads them in full.</p>}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search roles at this company" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-[14px] outline-none focus:border-slate-400" />
        </div>
        {depts.length > 1 && <select value={dept} onChange={(e) => setDept(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13.5px]"><option value="">All departments</option>{depts.map((d) => <option key={d}>{d}</option>)}</select>}
        <select value={min} onChange={(e) => setMin(+e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13.5px]">
          <option value={0}>Any match</option><option value={60}>Potential and above</option><option value={75}>Strong and above</option>
        </select>
      </div>
      <div className="mt-3"><OpeningList list={list} act={act} opened={opened} empty="No openings stored for this company yet. Open their careers page, or check back after the next hourly check." /></div>
      {closed.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 text-[14px] font-semibold text-slate-900">Closed in the last two weeks</h3>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2">{closed.map((x) => <div key={x.id} className="flex justify-between border-b border-slate-100 py-1.5 text-[13px] text-slate-500 last:border-0"><span className="truncate line-through">{x.title}</span><span>{ago(x.closed_at)}</span></div>)}</div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the page
const CO_EMPTY = { q: "", region: "", size: "", industry: "", matchOnly: true, sort: "matches" };

export default function Companies({ api, act, opened = {}, go }) {
  const [d, setD] = useState(null);
  const [prof, setProf] = useState(null);
  const [tab, setTab] = useState(() => sessionStorage.getItem("is_co_tab") || "foryou");
  const [sel, setSel] = useState(null);
  const [f, setF] = useState(CO_EMPTY);
  const [of, setOf] = useState({ q: "", min: 60, region: "", kind: "", fresh: false });
  useEffect(() => { api.get("/api/directory").then(setD).catch(() => setD({ companies: [], openings: [], closed: [] })); api.get("/api/candidate").then(setProf).catch(() => {}); }, [api]);
  useEffect(() => sessionStorage.setItem("is_co_tab", tab), [tab]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [sel]);

  const byCo = useMemo(() => {
    const m = {};
    (d?.openings || []).forEach((o) => { (m[o.company_key] = m[o.company_key] || []).push(o); });
    return m;
  }, [d]);
  const coOf = useMemo(() => Object.fromEntries((d?.companies || []).map((c) => [c.key, c])), [d]);
  const industries = useMemo(() => [...new Set((d?.companies || []).map((c) => c.industry).filter(Boolean))].sort(), [d]);

  if (!d) return <div className="py-20 text-center text-sm text-slate-400">Loading companies…</div>;
  if (sel && coOf[sel]) {
    return <div className="mx-auto max-w-[1100px]"><CompanyView c={coOf[sel]} ops={byCo[sel] || []} closed={(d.closed || []).filter((x) => x.company_key === sel)} act={act} opened={opened} onBack={() => setSel(null)} /></div>;
  }

  const ops = d.openings;
  const week = Date.now() - 7 * 864e5;
  const regionOf = (o) => (isRemote(o) ? "remote" : coOf[o.company_key]?.region || "other");
  const ok = (o) => coOf[o.company_key]?.verified === "employer";  // "For you" shows checked employers only
  const apply = ops.filter((o) => ok(o) && o.score >= 75 && o.exp_ok && !opened[o.id]).sort((a, b) => b.score - a.score);
  const fresh = ops.filter((o) => ok(o) && o.exp_ok && new Date(o.first_seen) > week && o.score >= 60).sort((a, b) => new Date(b.first_seen) - new Date(a.first_seen));
  const hiring = [...d.companies].filter((c) => c.matches > 0 && c.verified === "employer").sort((a, b) => b.strong - a.strong || b.matches - a.matches).slice(0, 8);

  const companies = d.companies.filter((c) => (!f.q || `${c.name} ${c.domain} ${c.city} ${c.industry}`.toLowerCase().includes(f.q.toLowerCase()))
    && (!f.region || c.region === f.region) && (!f.size || c.size === f.size) && (!f.industry || c.industry === f.industry)
    && (!f.matchOnly || c.matches > 0))
    .sort({ matches: (a, b) => b.strong - a.strong || b.matches - a.matches || b.best - a.best,
      openings: (a, b) => b.openings - a.openings, checked: (a, b) => (b.last_checked || "").localeCompare(a.last_checked || ""),
      name: (a, b) => a.name.localeCompare(b.name), fresh: (a, b) => b.new_week - a.new_week }[f.sort]);
  const allOps = ops.filter((o) => o.score >= of.min && (!of.q || `${o.title} ${o.company} ${o.location} ${o.department}`.toLowerCase().includes(of.q.toLowerCase()))
    && (!of.region || regionOf(o) === of.region) && (!of.kind || o.kind === of.kind) && (!of.fresh || new Date(o.first_seen) > week))
    .sort((a, b) => b.score - a.score);

  const TABS = [["foryou", "For you", apply.length], ["companies", "Companies", d.companies.filter((c) => c.matches > 0).length], ["openings", "All openings", ops.filter((o) => o.score >= 60).length]];
  const Sel = ({ v, set, opts }) => <select value={v} onChange={(e) => set(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-700 outline-none">{opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;

  return (
    <div className="mx-auto max-w-[1100px]">
      {/* heading + whose profile is matched */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="max-w-2xl">
          <h1 className="text-[28px] font-semibold tracking-tight text-slate-900">Companies</h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">
            {d.companies.length.toLocaleString("en-IN")} companies with open roles on their own careers pages, checked every few hours.
            Each role is matched against your resume profile; course sellers, certificate internships and staffing agencies are removed.
          </p>
        </div>
        {prof && (
          <button onClick={() => go && go("profile")} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-left transition hover:border-slate-400">
            <div className="text-[12px] font-medium uppercase tracking-wide text-slate-500">Matching against</div>
            <div className="text-[13.5px] text-slate-800">{(prof.skills_canonical || []).length} skills · {(prof.roles || []).slice(0, 2).join(", ")}{prof.roles?.length > 2 ? "…" : ""}</div>
            <div className="text-[12px] text-slate-500">{prof.level} · edit profile →</div>
          </button>
        )}
      </div>

      <div className="mt-5 flex gap-6 text-[14px]">
        {TABS.map(([k, l, n]) => (
          <button key={k} onClick={() => setTab(k)} className={`border-b-2 pb-1.5 font-medium transition ${tab === k ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {l} <span className="ml-0.5 tabular-nums text-slate-400">{n}</span>
          </button>
        ))}
      </div>

      {tab === "foryou" && (
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-8">
            <section>
              <div className="mb-3 flex items-baseline justify-between"><h2 className="text-[17px] font-semibold text-slate-900">Apply now</h2><span className="text-[13px] text-slate-500">Strong or excellent match, open to freshers, checked employers</span></div>
              <OpeningList list={apply} act={act} opened={opened} showCompany onCompany={setSel} limit={8} empty="No strong matches right now. New openings are checked every hour." />
            </section>
            <section>
              <div className="mb-3 flex items-baseline justify-between"><h2 className="text-[17px] font-semibold text-slate-900">New this week</h2><span className="text-[13px] text-slate-500">First seen in the last 7 days, 60%+ match</span></div>
              <OpeningList list={fresh} act={act} opened={opened} showCompany onCompany={setSel} limit={6} empty="Nothing new this week yet." />
            </section>
          </div>
          <aside className="space-y-6">
            <section>
              <h2 className="mb-3 text-[15px] font-semibold text-slate-900">Companies hiring for you</h2>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {hiring.map((c) => (
                  <button key={c.key} onClick={() => setSel(c.key)} className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-left last:border-0 hover:bg-slate-50">
                    <CoMark name={c.name} size="h-8 w-8 text-[11px]" />
                    <div className="min-w-0 flex-1"><div className="truncate text-[13.5px] font-medium text-slate-900">{c.name}</div><div className="truncate text-[12px] text-slate-500">{c.city || REGION[c.region]}</div></div>
                    <span className="text-[12.5px] tabular-nums text-emerald-700">{c.matches} for you</span>
                  </button>
                ))}
                {!hiring.length && <div className="px-4 py-6 text-center text-[13px] text-slate-500">None yet.</div>}
              </div>
            </section>
            {d.closed?.length > 0 && (
              <section>
                <h2 className="mb-3 text-[15px] font-semibold text-slate-900">Recently closed</h2>
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2">
                  {d.closed.slice(0, 8).map((x) => <div key={x.id} className="border-b border-slate-100 py-1.5 text-[12.5px] last:border-0"><div className="truncate text-slate-600 line-through">{x.title}</div><div className="text-slate-400">{x.company} · {ago(x.closed_at)}</div></div>)}
                </div>
              </section>
            )}
            <p className="text-[12px] leading-relaxed text-slate-500">Scores are rules, not guesses: skills 50, role 25, experience 15, location 5, education 5. Open any role to see its parts.</p>
          </aside>
        </div>
      )}

      {tab === "companies" && (
        <div className="mt-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Search company, city or industry" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-[14px] outline-none focus:border-slate-400" />
            </div>
            <Sel v={f.region} set={(v) => setF({ ...f, region: v })} opts={[["", "Any location"], ...Object.entries(REGION)]} />
            <Sel v={f.size} set={(v) => setF({ ...f, size: v })} opts={[["", "Any size"], ...SIZE.map((s) => [s, `${s} people`])]} />
            {industries.length > 0 && <Sel v={f.industry} set={(v) => setF({ ...f, industry: v })} opts={[["", "Any industry"], ...industries.map((i) => [i, i])]} />}
            <Sel v={f.sort} set={(v) => setF({ ...f, sort: v })} opts={[["matches", "Most matches for you"], ["openings", "Most open roles"], ["fresh", "Most new this week"], ["checked", "Recently checked"], ["name", "Name"]]} />
            <label className="flex cursor-pointer items-center gap-2 px-1 text-[13.5px] text-slate-700"><input type="checkbox" className="check" checked={f.matchOnly} onChange={(e) => setF({ ...f, matchOnly: e.target.checked })} /> Only with roles for me</label>
          </div>
          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="hidden grid-cols-[minmax(0,2.4fr)_minmax(0,1.3fr)_minmax(0,1.2fr)_5.5rem_6rem_6.5rem] gap-4 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[11.5px] font-medium uppercase tracking-wide text-slate-500 md:grid">
              <span>Company</span><span>Industry · size</span><span>Location</span><span className="text-right">Open roles</span><span className="text-right">For you</span><span className="text-right">Checked</span>
            </div>
            {companies.slice(0, 300).map((c) => (
              <button key={c.key} onClick={() => setSel(c.key)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50 md:grid-cols-[minmax(0,2.4fr)_minmax(0,1.3fr)_minmax(0,1.2fr)_5.5rem_6rem_6.5rem]">
                <div className="flex min-w-0 items-center gap-3"><CoMark name={c.name} /><div className="min-w-0"><div className="flex items-center gap-1.5 truncate text-[14.5px] font-semibold text-slate-900">{c.name}{c.verified === "employer" && <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" title="Checked: real employer" />}</div><div className="truncate text-[12.5px] text-slate-500">{c.domain || BOARD[c.board]}</div></div></div>
                <div className="hidden truncate text-[13px] text-slate-600 md:block">{[c.industry, c.size && `${c.size}`].filter(Boolean).join(" · ") || <span className="text-slate-300">not known</span>}</div>
                <div className="hidden truncate text-[13px] text-slate-600 md:block">{c.city || REGION[c.region]}</div>
                <div className="hidden text-right text-[13.5px] tabular-nums text-slate-700 md:block">{c.openings}</div>
                <div className="text-right text-[13.5px] tabular-nums">{c.matches ? <span className="font-semibold text-emerald-700">{c.matches}{c.strong ? <span className="font-normal text-slate-400"> · {c.strong} strong</span> : ""}</span> : <span className="text-slate-300">0</span>}</div>
                <div className="hidden text-right text-[12.5px] text-slate-500 md:block">{ago(c.last_checked)}</div>
              </button>
            ))}
            {!companies.length && <div className="px-6 py-12 text-center text-[14px] text-slate-500">No companies match these filters.</div>}
          </div>
          {companies.length > 300 && <p className="mt-2 text-center text-[12.5px] text-slate-500">Showing 300 of {companies.length}. Search or filter to narrow down.</p>}
        </div>
      )}

      {tab === "openings" && (
        <div className="mt-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={of.q} onChange={(e) => setOf({ ...of, q: e.target.value })} placeholder="Search role, company, skill or city" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-[14px] outline-none focus:border-slate-400" />
            </div>
            <Sel v={of.min} set={(v) => setOf({ ...of, min: +v })} opts={[[0, "Any match"], [60, "Potential and above"], [75, "Strong and above"], [90, "Excellent only"]]} />
            <Sel v={of.region} set={(v) => setOf({ ...of, region: v })} opts={[["", "Anywhere"], ["remote", "Remote"], ["south", "South India"], ["india", "Rest of India"]]} />
            <Sel v={of.kind} set={(v) => setOf({ ...of, kind: v })} opts={[["", "Any type"], ["internship", "Internship"], ["fresher", "Fresher role"], ["job", "Full-time job"]]} />
            <label className="flex cursor-pointer items-center gap-2 px-1 text-[13.5px] text-slate-700"><input type="checkbox" className="check" checked={of.fresh} onChange={(e) => setOf({ ...of, fresh: e.target.checked })} /> New this week</label>
          </div>
          <div className="mt-3"><OpeningList list={allOps} act={act} opened={opened} showCompany onCompany={setSel} empty="No openings match these filters." /></div>
        </div>
      )}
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
      <button onClick={() => setOpen(!open)} title="Notifications" className="btn-icon relative !border-slate-300/80 !bg-transparent">
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-600 px-1 text-[10.5px] font-semibold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="fade absolute right-0 z-50 mt-2 w-[380px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="text-[14.5px] font-semibold text-slate-900">New matches for you</div>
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
