import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown, Building2, Clock, ExternalLink, Globe2, MapPin, Search, SlidersHorizontal, Sparkles, Sunrise, X,
} from "lucide-react";
import { Check, Group, JobCard, KIND, Logo, MODE, PERIODS, Range, SAVED_KEY, cityOf, daysOld, loadSaved, when } from "./JobBoard.jsx";

// ================================================================ Careers pages: openings read straight from companies' own
// careers pages and job boards (not job sites). Same look as "Browse all", with filters for where the company is.

export const fromCareers = (r) => (r.source || "").startsWith("careers:");

const FOUND_ON = { page: "Company website", keka: "Keka", zoho: "Zoho Recruit", zohocom: "Zoho Recruit", freshteam: "Freshteam",
  greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", workable: "Workable", recruitee: "Recruitee", breezy: "Breezy",
  teamtailor: "Teamtailor", personio: "Personio", bamboohr: "BambooHR", rippling: "Rippling" };
const foundOn = (r) => FOUND_ON[(r.source || "").split(":")[1]] || "Company website";

// South Indian states, recognised from the location text (and the company's city for remote jobs)
const STATES = [
  ["Tamil Nadu", /tamil nadu|\btn\b|chennai|coimbatore|madurai|trichy|tiruchirappalli|salem|tirunelveli|hosur|vellore|erode|tiruppur|thanjavur|kanchipuram|chengalpattu|sriperumbudur/i],
  ["Karnataka", /karnataka|\bka\b|bengaluru|bangalore|mysore|mysuru|mangalore|mangaluru|manipal|hubli|hubballi|belgaum|belagavi|davangere/i],
  ["Kerala", /kerala|\bkl\b|kochi|cochin|ernakulam|trivandrum|thiruvananthapuram|kozhikode|calicut|thrissur|kollam|technopark|infopark|kakkanad/i],
  ["Telangana", /telangana|\btg\b|\bts\b|hyderabad|secunderabad|warangal/i],
  ["Andhra Pradesh", /andhra|\bap\b|visakhapatnam|vizag|vijayawada|guntur|tirupati|amaravati/i],
  ["Puducherry", /puducherry|pondicherry/i],
];
const stateOf = (text) => (STATES.find(([, rx]) => rx.test(text || "")) || [""])[0];
const isRemote = (r) => r.work_mode === "remote" || /remote|work from home|anywhere/i.test(r.location || "");

// where: "south" (job or company in South India), "india" (elsewhere in India), "remote" (remote, company not in the south)
function whereOf(r, co) {
  const s = stateOf(r.location) || (isRemote(r) || !r.location ? stateOf(co?.city) : "");
  if (s) return "south";
  if (isRemote(r)) return "remote";
  return "india";
}
const WHERE = { south: "South India", india: "Rest of India", remote: "Remote (company elsewhere)" };

const COTYPE = { startup: "Startup", ai_company: "AI company", product_midsize: "Mid-size product", big_tech: "Big tech",
  big_it_services: "IT services", conglomerate: "Large group", other: "Other" };

const EMPTY = { text: "", period: "all", where: [], states: [], cities: [], kinds: [], modes: [], found: [], types: [], min: 0, max: 100, southCo: false };

const ago = (iso) => {
  if (!iso) return "";
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};

function Stat({ icon: Icon, value, label, sub }) {
  return (
    <div className="rounded-[22px] bg-white/10 px-5 py-4 ring-1 ring-white/15 backdrop-blur">
      <div className="flex items-center gap-2 text-white/70"><Icon className="h-4 w-4" /><span className="text-[13px] font-medium">{label}</span></div>
      <div className="mt-1.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums">{value}</div>
      {sub && <div className="mt-1.5 text-[12px] leading-snug text-white/60">{sub}</div>}
    </div>
  );
}

function Hero({ co, mine, south }) {
  const n = (v) => (v == null ? "…" : Number(v).toLocaleString("en-IN"));
  return (
    <div className="pop relative overflow-hidden rounded-[28px] p-6 text-white md:p-8"
      style={{ background: "radial-gradient(120% 120% at 0% 0%, #0f766e 0%, #134e4a 45%, #0b2e2b 100%)" }}>
      <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-96 rotate-12 rounded-full opacity-70 blur-3xl"
        style={{ background: "linear-gradient(90deg,#22d3ee,#a3e635)" }} />
      <div className="relative max-w-2xl">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-medium"><Sunrise className="h-3.5 w-3.5" /> South India first</div>
        <h1 className="mt-3 text-[30px] font-semibold leading-[1.15] tracking-tight md:text-[36px]">Openings straight from <span className="text-lime-300">company careers pages</span></h1>
        <p className="mt-3 text-[15px] leading-relaxed text-white/80">
          Not from job sites: InternSearch visits each company's own careers page or job board (Keka, Zoho Recruit, Greenhouse…),
          picks out internships and fresher roles in your field, and removes paid courses, fake internships and roles needing experience.
        </p>
      </div>
      <div className="relative mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Building2} value={n(co?.tracked)} label="Companies watched" sub="careers page or job board found" />
        <Stat icon={MapPin} value={n(co?.south_companies)} label="In South India" sub="checked first, every few hours" />
        <Stat icon={Sparkles} value={n(mine)} label="Openings for you" sub={`${south} in South India`} />
        <Stat icon={Clock} value={co?.last_run_at ? ago(co.last_run_at) : "–"} label="Last check"
          sub={co?.last_run ? co.last_run.replace(/^Checked the careers pages of /, "").replace(/ \(.*?\)/, "") + " checked" : "runs every hour"} />
      </div>
    </div>
  );
}

function CompanyCard({ c, n, i }) {
  const st = stateOf(c.city);
  return (
    <div className="pop flex flex-col rounded-[26px] border border-slate-200/80 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(30,30,60,.25)]"
      style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
      <div className="flex items-start gap-3">
        <Logo name={c.name} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] font-semibold text-slate-900">{c.name}</div>
          <div className="mt-0.5 truncate text-sm text-slate-500">{c.domain || ""}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {c.city && <span className={`pill ${st ? "!border-teal-600/30 !text-teal-800" : ""}`}><MapPin className="h-3 w-3" /> {c.city}{st ? ` · ${st}` : ""}</span>}
            <span className="pill">{FOUND_ON[c.ats] || "Company website"}</span>
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-end justify-between">
        <div>
          <div className="text-[26px] font-semibold leading-none tabular-nums">{n || c.relevant || 0}</div>
          <div className="mt-1 text-[13px] text-slate-500">{n ? "openings for you here" : "openings in your roles"}</div>
        </div>
        <div className="text-right text-[12px] text-slate-400">checked<br />{ago(c.last_checked)}</div>
      </div>
      {c.careers_url && (
        <a href={c.careers_url} target="_blank" rel="noreferrer"
          className="mt-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-ink py-2.5 text-[14px] font-medium text-white transition hover:bg-black">
          Open careers page <ExternalLink className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}

export default function CareersBoard({ jobs, openJob, api }) {
  const [co, setCo] = useState(null);
  const [view, setView] = useState(() => sessionStorage.getItem("is_careers_view") || "openings");
  const [f, setF] = useState(() => ({ ...EMPTY, ...JSON.parse(sessionStorage.getItem("is_careers_filters") || "{}") }));
  const [sort, setSort] = useState("match");
  const [saved, setSaved] = useState(loadSaved);
  const [open, setOpen] = useState(false);
  const [moreCities, setMoreCities] = useState(false);
  useEffect(() => { api.get("/api/companies").then(setCo).catch(() => setCo({})); }, [api]);
  useEffect(() => sessionStorage.setItem("is_careers_filters", JSON.stringify(f)), [f]);
  useEffect(() => sessionStorage.setItem("is_careers_view", view), [view]);

  const byName = useMemo(() => Object.fromEntries((co?.companies_list || []).map((c) => [(c.name || "").toLowerCase(), c])), [co]);
  const all = useMemo(() => (jobs || []).filter(fromCareers).map((r) => {
    const c = byName[(r.company || "").toLowerCase()];
    return { ...r, _co: c, _where: whereOf(r, c), _state: stateOf(r.location) || (isRemote(r) ? stateOf(c?.city) : ""), _found: foundOn(r) };
  }), [jobs, byName]);

  const toggle = (key, v) => setF((p) => ({ ...p, [key]: p[key].includes(v) ? p[key].filter((x) => x !== v) : [...p[key], v] }));
  const save = (id) => setSaved((s) => {
    const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id);
    localStorage.setItem(SAVED_KEY, JSON.stringify([...n])); return n;
  });
  const pass = (r, skip) => {
    const t = f.text.trim().toLowerCase();
    const lim = PERIODS.find((p) => p[0] === f.period)[2];
    return (!t || `${r.title} ${r.company} ${r.location} ${r.summary || ""}`.toLowerCase().includes(t))
      && (skip === "period" || daysOld(r) <= lim)
      && (skip === "where" || !f.where.length || f.where.includes(r._where))
      && (skip === "states" || !f.states.length || f.states.includes(r._state))
      && (skip === "cities" || !f.cities.length || f.cities.includes(cityOf(r)))
      && (skip === "kinds" || !f.kinds.length || f.kinds.includes(r.kind))
      && (skip === "modes" || !f.modes.length || f.modes.includes(r.work_mode || (isRemote(r) ? "remote" : "onsite")))
      && (skip === "found" || !f.found.length || f.found.includes(r._found))
      && (skip === "types" || !f.types.length || f.types.includes(r.company_type || "other"))
      && (skip === "range" || ((r.score ?? 0) >= f.min && (r.score ?? 0) <= f.max))
      && (skip === "southCo" || !f.southCo || !!stateOf(r._co?.city));
  };
  const count = (skip, fn) => all.filter((r) => pass(r, skip) && fn(r)).length;
  const list = useMemo(() => {
    const l = all.filter((r) => pass(r));
    if (sort === "new") return l.sort((a, b) => when(b) - when(a));
    if (sort === "south") return l.sort((a, b) => (a._where !== "south") - (b._where !== "south") || (b.score ?? 0) - (a.score ?? 0));
    return l.sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || when(b) - when(a));
  }, [all, f, sort]);  // eslint-disable-line react-hooks/exhaustive-deps

  const cities = useMemo(() => {
    const m = {};
    all.forEach((r) => { const c = cityOf(r); m[c] = (m[c] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [all]);
  const founds = useMemo(() => [...new Set(all.map((r) => r._found))].sort(), [all]);
  const southN = all.filter((r) => r._where === "south").length;

  // companies view: companies with openings for you first (South India first), then others with openings in your roles
  const openByCo = useMemo(() => {
    const m = {};
    list.forEach((r) => { const k = (r.company || "").toLowerCase(); m[k] = (m[k] || 0) + 1; });
    return m;
  }, [list]);
  const companies = useMemo(() => {
    const t = f.text.trim().toLowerCase();
    return (co?.companies_list || [])
      .filter((c) => (!t || `${c.name} ${c.domain} ${c.city}`.toLowerCase().includes(t))
        && (!f.states.length || f.states.includes(stateOf(c.city)))
        && (!f.where.length || f.where.includes(stateOf(c.city) ? "south" : c.region === "india" ? "india" : "remote"))
        && (!f.southCo || !!stateOf(c.city)))
      .sort((a, b) => (openByCo[(b.name || "").toLowerCase()] || 0) - (openByCo[(a.name || "").toLowerCase()] || 0)
        || (!!stateOf(b.city)) - (!!stateOf(a.city)) || (b.relevant || 0) - (a.relevant || 0));
  }, [co, f, openByCo]);

  const chips = [
    f.text && ["text", `“${f.text}”`, () => setF({ ...f, text: "" })],
    f.period !== "all" && ["period", PERIODS.find((p) => p[0] === f.period)[1], () => setF({ ...f, period: "all" })],
    ...f.where.map((k) => [k, WHERE[k], () => toggle("where", k)]),
    ...f.states.map((k) => [k, k, () => toggle("states", k)]),
    ...f.cities.map((k) => [k, k, () => toggle("cities", k)]),
    ...f.kinds.map((k) => [k, KIND[k], () => toggle("kinds", k)]),
    ...f.modes.map((k) => [k, MODE[k], () => toggle("modes", k)]),
    ...f.found.map((k) => [`f-${k}`, `On ${k}`, () => toggle("found", k)]),
    ...f.types.map((k) => [`t-${k}`, COTYPE[k] || k, () => toggle("types", k)]),
    (f.min > 0 || f.max < 100) && ["range", `${f.min}–${f.max}% match`, () => setF({ ...f, min: 0, max: 100 })],
    f.southCo && ["southCo", "Company based in South India", () => setF({ ...f, southCo: false })],
  ].filter(Boolean);

  if (!jobs) return <div className="py-20 text-center text-sm text-slate-400">Loading…</div>;

  const sidebar = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold tracking-tight">Filters</h2>
        <button className="text-[15px] font-medium text-brand-500 hover:text-brand-600 disabled:text-slate-300" disabled={!chips.length}
          onClick={() => setF(EMPTY)}>Reset all</button>
      </div>
      <Group title="Where">
        {Object.entries(WHERE).map(([k, l]) => <Check key={k} label={l} on={f.where.includes(k)} n={count("where", (r) => r._where === k)} onClick={() => toggle("where", k)} />)}
        <Check label="Company based in South India" on={f.southCo} n={count("southCo", (r) => !!stateOf(r._co?.city))} onClick={() => setF({ ...f, southCo: !f.southCo })} />
      </Group>
      <Group title="State">
        {STATES.map(([s]) => <Check key={s} label={s} on={f.states.includes(s)} n={count("states", (r) => r._state === s)} onClick={() => toggle("states", s)} />)}
      </Group>
      <Group title="Job type">
        {Object.entries(KIND).map(([k, l]) => <Check key={k} label={l} on={f.kinds.includes(k)} n={count("kinds", (r) => r.kind === k)} onClick={() => toggle("kinds", k)} />)}
      </Group>
      <Group title="Work style">
        {Object.entries(MODE).map(([k, l]) => <Check key={k} label={l} on={f.modes.includes(k)} n={count("modes", (r) => (r.work_mode || (isRemote(r) ? "remote" : "onsite")) === k)} onClick={() => toggle("modes", k)} />)}
      </Group>
      <Group title="Match score"><Range jobs={all} min={f.min} max={f.max} set={(min, max) => setF({ ...f, min, max })} /></Group>
      <Group title="City">
        {(moreCities ? cities : cities.slice(0, 7)).map((c) => (
          <Check key={c} label={c} on={f.cities.includes(c)} n={count("cities", (r) => cityOf(r) === c)} onClick={() => toggle("cities", c)} />
        ))}
        {cities.length > 7 && <button className="mt-1 text-sm font-medium text-brand-500" onClick={() => setMoreCities(!moreCities)}>{moreCities ? "Show fewer" : `Show all ${cities.length} cities`}</button>}
      </Group>
      <Group title="Found on">
        {founds.map((k) => <Check key={k} label={k} on={f.found.includes(k)} n={count("found", (r) => r._found === k)} onClick={() => toggle("found", k)} />)}
      </Group>
      <Group title="Company type">
        {Object.entries(COTYPE).map(([k, l]) => {
          const n = count("types", (r) => (r.company_type || "other") === k);
          return n || f.types.includes(k) ? <Check key={k} label={l} on={f.types.includes(k)} n={n} onClick={() => toggle("types", k)} /> : null;
        })}
      </Group>
      <Group title="Date posted">
        {PERIODS.map(([k, label]) => (
          <label key={k} className="flex cursor-pointer items-center gap-3 py-1.5 text-[15px] text-slate-700 hover:text-slate-950">
            <input type="radio" name="c-period" className="check !rounded-full" checked={f.period === k} onChange={() => setF({ ...f, period: k })} />
            <span className="flex-1">{label}</span>
            <span className="text-xs tabular-nums text-slate-400">{count("period", (r) => daysOld(r) <= PERIODS.find((p) => p[0] === k)[2])}</span>
          </label>
        ))}
      </Group>
    </div>
  );

  return (
    <div className="space-y-6">
      <Hero co={co} mine={all.length} south={southN} />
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
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-slate-200"><Search className="h-5 w-5 text-slate-700" /></div>
              <input value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder={view === "openings" ? "Search role, company or skill" : "Search company or city"}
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

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="flex gap-1 rounded-full bg-slate-100 p-1">
              {[["openings", "Openings", list.length], ["companies", "Companies hiring", companies.length]].map(([k, l, n]) => (
                <button key={k} onClick={() => setView(k)}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-sm transition ${view === k ? "bg-white font-semibold text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                  {l} <span className={`ml-1 tabular-nums ${view === k ? "text-brand-500" : "text-slate-400"}`}>{n}</span>
                </button>
              ))}
            </div>
            {view === "openings" && (
              <div className="scroll-thin flex max-w-full gap-1 overflow-x-auto rounded-full bg-slate-100 p-1">
                {[["", "All"], ["south", "South India"], ["india", "Rest of India"], ["remote", "Remote"]].map(([k, l]) => {
                  const on = k ? f.where.length === 1 && f.where[0] === k : !f.where.length;
                  return (
                    <button key={l} onClick={() => setF({ ...f, where: k ? [k] : [] })}
                      className={`whitespace-nowrap rounded-full px-4 py-2 text-sm transition ${on ? "bg-white font-semibold text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                      {l} <span className={`ml-1 tabular-nums ${on ? "text-brand-500" : "text-slate-400"}`}>{k ? count("where", (r) => r._where === k) : count("where", () => true)}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {view === "openings" && (
              <div className="ml-auto">
                <button className="btn-ghost !py-1.5" onClick={() => setSort(sort === "match" ? "south" : sort === "south" ? "new" : "match")}>
                  <ArrowUpDown className="h-4 w-4" /> {sort === "match" ? "Best match" : sort === "south" ? "South India first" : "Newest first"}
                </button>
              </div>
            )}
          </div>

          {view === "openings" ? (list.length ? (
            <div key={JSON.stringify([f, sort])} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((r, i) => (
                <JobCard key={r.id} r={r} i={i} saved={saved.has(r.id)} onSave={save} onOpen={openJob} tags={<>
                  {r._where === "south" && <span className="pill !border-teal-700/40 !text-teal-800"><MapPin className="h-3 w-3" /> {r._state || "South India"}</span>}
                  <span className="pill">via {r._found}</span>
                </>} />
              ))}
            </div>
          ) : (
            <div className="pop mt-5 rounded-[26px] border border-dashed border-slate-300 px-6 py-16 text-center">
              <Globe2 className="mx-auto h-8 w-8 text-slate-300" />
              <div className="mt-3 font-medium text-slate-800">No careers-page openings match these filters</div>
              <p className="mt-1 text-sm text-slate-500">New openings appear here as companies post them; South Indian companies are checked every few hours.</p>
              <button className="btn-primary mt-4" onClick={() => setF(EMPTY)}><Sparkles className="h-4 w-4" /> Show all openings</button>
            </div>
          )) : (
            <>
              <p className="mt-4 text-sm text-slate-500">Companies whose careers pages have openings in your roles. Open their careers page to see everything they're hiring for.</p>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {companies.slice(0, 150).map((c, i) => <CompanyCard key={c.name + c.careers_url} c={c} n={openByCo[(c.name || "").toLowerCase()]} i={i} />)}
              </div>
              {!companies.length && <div className="mt-5 rounded-[26px] border border-dashed border-slate-300 px-6 py-16 text-center text-slate-500">No companies match these filters.</div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
