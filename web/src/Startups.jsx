import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Bookmark, Check, Copy, ExternalLink, Link2, Mail, MapPin, MessageCircle, Search, X } from "lucide-react";

// ================================================================ Startups
// Every Indian startup whose own website was read (hunter/startups.py): what it does, where it is, the public emails
// on its pages, its careers page and open roles. Sorted for you: AI / LLM first, then software and data work.

const STATES = ["Tamil Nadu", "Kerala", "Karnataka", "Telangana", "Andhra Pradesh", "Puducherry"];
const FOCUS = {
  best: { label: "Best for me", test: () => true, score: (s) => s.fit },
  ai: { label: "AI / LLM", test: (s) => s.llm >= 0.2 || s.ai >= 0.35, score: (s) => Math.round(100 * Math.max(s.llm, s.ai * 0.85)) },
  software: { label: "Software", test: (s) => s.software >= 0.35, score: (s) => Math.round(100 * s.software) },
  data: { label: "Data", test: (s) => s.data >= 0.3, score: (s) => Math.round(100 * s.data) },
};
const KIND = { careers: "Careers / HR", general: "General", person: "Named contact" };
const STATE_LABEL = { "": "Not started", saved: "Saved", emailed: "Emailed", applied: "Applied", replied: "Replied", skip: "Not interested" };

const hue = (n) => [...(n || "?")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;
function Mark({ name, size = "h-10 w-10 text-[13px]" }) {
  const h = hue(name);
  return <div className={`grid shrink-0 place-items-center rounded-lg font-semibold ${size}`} style={{ background: `hsl(${h} 45% 95%)`, color: `hsl(${h} 35% 32%)` }}>
    {(name || "?").replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?"}</div>;
}
const host = (u) => (u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");
const tags = (s) => [s.llm >= 0.2 && "LLM / GenAI", s.llm < 0.2 && s.ai >= 0.35 && "AI / ML", s.software >= 0.35 && "Software", s.data >= 0.3 && "Data"].filter(Boolean);
const bet = (s, f) => Math.round(0.45 * FOCUS[f].score(s) + 0.4 * s.reach + 0.15 * s.best_role + (s.state === "Tamil Nadu" ? 12 : STATES.includes(s.state) ? 4 : 0));

// ---------------------------------------------------------------- the email (only facts from your profile)
function draft(s, focus, prof, P) {
  const name = prof?.name || P?.profile?.full_name || "";
  const first = name.split(" ")[0];
  const edu = (prof?.education || [])[0] || {};
  const proj = (prof?.projects || [])[0] || {};
  const exp = (prof?.experience || [])[0];
  const area = { ai: "AI / LLM engineering", software: "software engineering", data: "data analysis", best: s.llm >= 0.2 || s.ai >= 0.35 ? "AI / LLM engineering" : s.data > s.software ? "data analysis" : "software engineering" }[focus];
  const role = (s.roles || []).find((r) => r.score >= 60);
  const subject = role ? `Application for ${role.title} - ${name}` : `Internship / fresher role in ${area} - ${name}`;
  const lines = [
    `Hi ${s.name} team,`,
    "",
    `I'm ${first}, a ${edu.degree || "student"}${edu.school ? ` student at ${edu.school}` : ""}${edu.years ? ` (${edu.years})` : ""}. ` +
      (role ? `I saw the ${role.title} opening on your careers page and would like to apply.` : `I'd like to ask whether ${s.name} has room for an intern or fresher in ${area}.`),
    "",
    proj.title ? `I built ${proj.title}${proj.stack ? ` using ${proj.stack}` : ""}${proj.note ? ` (${proj.note})` : ""}.` + (exp ? ` I also worked as a ${exp.role} at ${exp.company}${exp.dates ? ` (${exp.dates})` : ""}.` : "") : "",
    "",
    "My resume is attached. Could we have a short call? If this isn't the right inbox, I'd be grateful to know whom to write to.",
    "",
    "Thanks,",
    name,
    [P?.profile?.phone, P?.profile?.linkedin].filter(Boolean).join(" | "),
  ];
  return { subject, body: lines.filter((l, i) => !(l === "" && lines[i - 1] === "")).join("\n").trim() };
}
const gmail = (to, d) => `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;

// ---------------------------------------------------------------- one startup (right pane)
function Detail({ s, focus, prof, P, onState, onClose, toast }) {
  const best = s.emails[0];
  const [to, setTo] = useState(best?.email || "");
  useEffect(() => setTo(s.emails[0]?.email || ""), [s.key]);  // eslint-disable-line react-hooks/exhaustive-deps
  const d = draft(s, focus, prof, P);
  const bars = [["LLM / GenAI", s.llm], ["AI / ML", s.ai], ["Software", s.software], ["Data", s.data]];
  const copy = (t) => navigator.clipboard?.writeText(t).then(() => toast && toast("Copied."));
  return (
    <div className="fade">
      <div className="flex items-start gap-3">
        <Mark name={s.name} size="h-12 w-12 text-[15px]" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] font-semibold leading-tight text-slate-900">{s.name}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-500">
            <a href={s.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-slate-900">{host(s.website)} <ExternalLink className="h-3 w-3" /></a>
            {s.linkedin && <a href={s.linkedin} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-slate-900"><Link2 className="h-3.5 w-3.5" /> LinkedIn</a>}
          </div>
        </div>
        {onClose && <button onClick={onClose} className="hdr-icon lg:hidden"><X className="h-4 w-4" /></button>}
      </div>

      <div className="mt-4 flex items-start gap-2 text-[13.5px] text-slate-600">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <span>{[s.city, s.district && s.district !== s.city ? `${s.district} district` : "", s.state].filter(Boolean).join(", ") || "Location not on their site"}{s.pincode ? ` · PIN ${s.pincode}` : ""}</span>
      </div>
      {s.about && <p className="mt-3 text-[14px] leading-relaxed text-slate-700">{s.about}</p>}
      {s.tags && <div className="mt-3 flex flex-wrap gap-1.5">{[...new Set(s.tags.split(/\s*,\s*/).filter(Boolean))].slice(0, 8).map((t) => <span key={t} className="rounded-md bg-slate-100 px-2 py-0.5 text-[12px] text-slate-600">{t}</span>)}</div>}

      {/* contact */}
      <section className="mt-6">
        <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">Contact</h3>
        {s.emails.length ? (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            {s.emails.map((e) => (
              <label key={e.email} className={`flex cursor-pointer items-center gap-3 border-b border-slate-100 px-3 py-2.5 last:border-0 ${to === e.email ? "bg-slate-50" : ""}`}>
                <input type="radio" name="to" className="accent-slate-900" checked={to === e.email} onChange={() => setTo(e.email)} />
                <span className="min-w-0 flex-1 truncate text-[14px] text-slate-800">{e.email}</span>
                <span className={`rounded px-1.5 py-px text-[11.5px] ${e.kind === "careers" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{KIND[e.kind]}</span>
                <button onClick={(ev) => { ev.preventDefault(); copy(e.email); }} title="Copy" className="text-slate-400 hover:text-slate-700"><Copy className="h-3.5 w-3.5" /></button>
              </label>
            ))}
          </div>
        ) : <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-[13.5px] text-slate-500">No email is written on their site. Use their careers page{ s.linkedin ? " or LinkedIn" : ""}.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {to && <a href={gmail(to, d)} target="_blank" rel="noreferrer" onClick={() => toast && toast("Gmail opened with the email written. Attach your resume, read it, press Send, then mark it Emailed here.")}
            className="btn-dark"><Mail className="h-4 w-4" /> Write email</a>}
          {s.careers_url && <a href={s.careers_url} target="_blank" rel="noreferrer" className="btn-ghost">Careers page <ArrowUpRight className="h-4 w-4" /></a>}
        </div>
        {to && (
          <details className="group mt-3">
            <summary className="btn-link cursor-pointer list-none text-[13px]">Preview the email</summary>
            <div className="mt-2 rounded-xl border border-slate-200 bg-white p-3 text-[13px]">
              <div className="mb-2 flex items-center justify-between gap-2"><b className="font-medium text-slate-800">{d.subject}</b><button onClick={() => copy(`${d.subject}\n\n${d.body}`)} className="text-slate-400 hover:text-slate-700"><Copy className="h-3.5 w-3.5" /></button></div>
              <pre className="whitespace-pre-wrap font-sans leading-relaxed text-slate-600">{d.body}</pre>
            </div>
          </details>
        )}
      </section>

      {/* tracking */}
      <section className="mt-6">
        <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">Your progress</h3>
        <div className="flex flex-wrap gap-1.5">
          {[["saved", Bookmark, "Save"], ["emailed", Mail, "Emailed"], ["applied", Check, "Applied"], ["replied", MessageCircle, "Got a reply"], ["skip", X, "Not interested"]].map(([k, I, l]) => (
            <button key={k} onClick={() => onState(s, s.user_state === k ? "" : k)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] transition ${s.user_state === k ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"}`}>
              <I className="h-3.5 w-3.5" />{l}</button>
          ))}
        </div>
        {s.user_at && <p className="mt-1.5 text-[12px] text-slate-400">{STATE_LABEL[s.user_state]} on {new Date(s.user_at).toLocaleDateString([], { day: "numeric", month: "short" })}</p>}
      </section>

      {/* roles */}
      <section className="mt-6">
        <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">Open roles {s.roles_count ? `(${s.roles_count})` : ""}</h3>
        {s.roles.length ? (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            {s.roles.map((r) => (
              <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 border-b border-slate-100 px-3 py-2.5 last:border-0 hover:bg-slate-50">
                <div className="min-w-0 flex-1"><div className="truncate text-[14px] font-medium text-slate-800">{r.title}</div><div className="truncate text-[12px] text-slate-500">{r.location || "Location not given"}</div></div>
                <span className={`rounded-md px-1.5 py-0.5 text-[12px] font-semibold tabular-nums ${r.score >= 75 ? "bg-emerald-50 text-emerald-700" : r.score >= 60 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>{r.score}%</span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" />
              </a>
            ))}
          </div>
        ) : <p className="text-[13.5px] text-slate-500">{s.careers_url ? "No roles read from their careers page yet. It is checked again within a day." : "No careers page found. Email them directly."}{s.fresher_signal ? " Their careers page mentions interns or freshers." : ""}</p>}
      </section>

      {/* why */}
      <section className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">What they work on</h3>
          {bars.map(([l, v]) => (
            <div key={l} className="mb-1.5 grid grid-cols-[5.5rem_1fr] items-center gap-2 text-[12.5px] text-slate-600">
              <span>{l}</span><div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-slate-700" style={{ width: `${Math.max(2, v * 100)}%` }} /></div>
            </div>
          ))}
          <p className="mt-1 text-[11.5px] text-slate-400">From the words on their own site.</p>
        </div>
        <div>
          <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">Chance to hear back</h3>
          <div className="text-[22px] font-semibold tabular-nums text-slate-900">{s.reach}<span className="text-[13px] font-normal text-slate-400">/100</span></div>
          <ul className="mt-1 space-y-0.5 text-[12.5px] text-slate-600">{s.reach_why.map((w) => <li key={w}>· {w}</li>)}</ul>
          <p className="mt-1 text-[11.5px] text-slate-400">An estimate from what their site shows, not a promise.</p>
        </div>
      </section>
      <p className="mt-6 text-[11.5px] text-slate-400">Read from their website {s.read_at ? new Date(s.read_at).toLocaleDateString([], { day: "numeric", month: "short" }) : ""}. Found via {s.sources.split(",").map((x) => x.replace("startup:", "").replace("commoncrawl:", "").replace("_", " ")).join(", ")}.</p>
    </div>
  );
}

// ---------------------------------------------------------------- the page
const EMPTY = { q: "", state: "south", district: "", email: false, hiring: false, fresher: false, open: false, sort: "best" };

export default function Startups({ api, isStatic, toast, P }) {
  const [d, setD] = useState(null);
  const [prof, setProf] = useState(null);
  const [focus, setFocus] = useState(() => sessionStorage.getItem("is_st_focus") || "ai");
  const [f, setF] = useState(() => { try { return { ...EMPTY, ...JSON.parse(sessionStorage.getItem("is_st_f") || "{}") }; } catch { return EMPTY; } });
  const [sel, setSel] = useState(null);
  const [show, setShow] = useState(40);
  useEffect(() => { api.get("/api/startups").then(setD).catch(() => setD({ startups: [], counts: {} })); api.get("/api/candidate").then(setProf).catch(() => {}); }, [api]);
  useEffect(() => { sessionStorage.setItem("is_st_focus", focus); sessionStorage.setItem("is_st_f", JSON.stringify(f)); setShow(40); }, [focus, f]);

  const all = d?.startups || [];
  const inState = (s) => f.state === "all" || (f.state === "south" ? STATES.includes(s.state) : s.state === f.state);
  const base = all.filter((s) => FOCUS[focus].test(s));
  const stateCounts = useMemo(() => { const c = {}; base.forEach((s) => { c[s.state || ""] = (c[s.state || ""] || 0) + 1; }); return c; }, [d, focus]);  // eslint-disable-line react-hooks/exhaustive-deps
  const districts = useMemo(() => {
    const c = {};
    base.filter(inState).forEach((s) => { if (s.district) c[s.district] = (c[s.district] || 0) + 1; });
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [d, focus, f.state]);  // eslint-disable-line react-hooks/exhaustive-deps
  const list = base.filter((s) => inState(s) && (!f.district || s.district === f.district)
    && (!f.q || `${s.name} ${s.about} ${s.city} ${s.district} ${s.roles.map((r) => r.title).join(" ")}`.toLowerCase().includes(f.q.toLowerCase()))
    && (!f.email || s.emails.length) && (!f.hiring || s.roles_count || s.hiring_signal) && (!f.fresher || s.fresher_signal)
    && (!f.open || !["emailed", "applied", "replied", "skip"].includes(s.user_state)) && s.user_state !== (f.open ? "skip" : "__"))
    .sort({ best: (a, b) => bet(b, focus) - bet(a, focus), reach: (a, b) => b.reach - a.reach, fit: (a, b) => FOCUS[focus].score(b) - FOCUS[focus].score(a),
      roles: (a, b) => b.roles_count - a.roles_count, name: (a, b) => a.name.localeCompare(b.name) }[f.sort]);
  const cur = list.find((s) => s.key === sel) || (sel ? all.find((s) => s.key === sel) : null) || list[0];
  const setState = (s, st) => {
    setD({ ...d, startups: d.startups.map((x) => (x.key === s.key ? { ...x, user_state: st, user_at: st ? new Date().toISOString() : "" } : x)) });
    if (!isStatic) api.post(`/api/startups/${encodeURIComponent(s.key)}/state`, { state: st }).catch(() => toast && toast("Couldn't save. Is the app running?"));
  };
  const reading = d?.counts?.new || 0;
  const contacted = all.filter((s) => ["emailed", "applied", "replied"].includes(s.user_state)).length;
  const chip = (k, l) => <button onClick={() => setF({ ...f, [k]: !f[k] })} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition ${f[k] ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"}`}>{f[k] && <Check className="h-3.5 w-3.5" />}{l}</button>;

  return (
    <div className="mx-auto max-w-[1240px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">Startups</h1>
          <p className="mt-1 text-[14px] text-slate-500">Indian startups whose own websites were read: what they do, where, who to email, and what's open.</p>
        </div>
        {d && (
          <div className="flex gap-6 text-right">
            {[[all.length, "startups"], [all.filter((s) => s.emails.length).length, "with an email"], [all.filter((s) => s.roles_count).length, "hiring now"], [contacted, "contacted"]].map(([n, l]) => (
              <div key={l}><div className="text-[20px] font-semibold tabular-nums text-slate-900">{n.toLocaleString("en-IN")}</div><div className="text-[12px] text-slate-500">{l}</div></div>
            ))}
          </div>
        )}
      </div>
      {reading > 0 && <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-[13px] text-sky-800">Still reading {reading.toLocaleString("en-IN")} more startup websites. Reload this page later for more.</p>}

      {/* focus */}
      <div className="no-bar mt-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {Object.entries(FOCUS).map(([k, v]) => (
          <button key={k} onClick={() => { setFocus(k); setSel(null); }} className={`-mb-px whitespace-nowrap border-b-2 px-3 pb-2.5 text-[14px] font-medium transition ${focus === k ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {v.label}<span className="ml-1.5 tabular-nums text-slate-400">{all.filter(v.test).length}</span>
          </button>
        ))}
      </div>

      {/* filters */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Search startups, cities, roles" className="input !pl-9" />
        </div>
        <select value={f.state} onChange={(e) => setF({ ...f, state: e.target.value, district: "" })} className="input !w-auto cursor-pointer max-sm:!w-full">
          <option value="south">South India ({STATES.reduce((n, s) => n + (stateCounts[s] || 0), 0)})</option>
          {STATES.map((s) => <option key={s} value={s}>{s} ({stateCounts[s] || 0})</option>)}
          <option value="all">All India ({base.length})</option>
          {Object.entries(stateCounts).filter(([s]) => s && !STATES.includes(s)).sort((a, b) => b[1] - a[1]).map(([s, n]) => <option key={s} value={s}>{s} ({n})</option>)}
        </select>
        <select value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })} className="input !w-auto cursor-pointer max-sm:!w-full" disabled={!districts.length}>
          <option value="">All districts</option>
          {districts.map(([k, n]) => <option key={k} value={k}>{k} ({n})</option>)}
        </select>
        <select value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} className="input !w-auto cursor-pointer max-sm:!w-full">
          <option value="best">Best bets</option><option value="reach">Chance to hear back</option><option value="fit">Closest to {FOCUS[focus].label}</option>
          <option value="roles">Most open roles</option><option value="name">A–Z</option>
        </select>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {chip("email", "Has an email")}{chip("hiring", "Hiring now")}{chip("fresher", "Takes interns / freshers")}{chip("open", "Not contacted yet")}
        {JSON.stringify(f) !== JSON.stringify(EMPTY) && <button onClick={() => setF(EMPTY)} className="btn-link ml-1 text-[13px]">Clear</button>}
        <span className="ml-auto text-[13px] text-slate-500">{list.length.toLocaleString("en-IN")} startups</span>
      </div>

      {!d && <div className="mt-6 space-y-2">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-white" />)}</div>}
      {d && (
        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_440px]">
          <div className="min-w-0">
            {list.length ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                {list.slice(0, show).map((s) => (
                  <button key={s.key} onClick={() => setSel(s.key)}
                    className={`flex w-full items-center gap-3.5 border-b border-slate-100 px-4 py-3 text-left transition last:border-0 ${cur?.key === s.key ? "bg-slate-50 shadow-[inset_3px_0_0_#0f172a]" : "hover:bg-slate-50/70"}`}>
                    <Mark name={s.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-semibold text-slate-900">{s.name}</span>
                        {s.user_state && <span className="shrink-0 rounded bg-slate-100 px-1.5 py-px text-[11px] text-slate-600">{STATE_LABEL[s.user_state]}</span>}
                      </div>
                      <div className="truncate text-[13px] text-slate-500">{s.about || host(s.website)}</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500">
                        <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{s.city || s.district || s.state || "—"}</span>
                        {tags(s).map((t) => <span key={t} className="rounded bg-slate-100 px-1.5 py-px text-slate-600">{t}</span>)}
                      </div>
                    </div>
                    <div className="hidden w-[92px] shrink-0 space-y-1 text-right text-[12px] sm:block">
                      <div className={s.emails.length ? "text-emerald-700" : "text-slate-300"}><Mail className="mr-1 inline h-3.5 w-3.5" />{s.emails.length ? (s.emails[0].kind === "careers" ? "HR email" : "email") : "no email"}</div>
                      <div className={s.roles_count ? "font-medium text-slate-800" : "text-slate-300"}>{s.roles_count ? `${s.roles_count} role${s.roles_count > 1 ? "s" : ""}` : "no roles read"}</div>
                    </div>
                  </button>
                ))}
                {list.length > show && <button onClick={() => setShow(show + 40)} className="w-full border-t border-slate-100 py-3 text-[13.5px] font-medium text-slate-600 hover:bg-slate-50">Show more ({(list.length - show).toLocaleString("en-IN")} left)</button>}
              </div>
            ) : <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center text-[14px] text-slate-500">No startups match these filters{reading ? " yet. More are being read now." : "."}</div>}
          </div>
          {cur && (
            <>
              <aside className="hidden lg:block">
                <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 scroll-thin">
                  <Detail s={cur} focus={focus} prof={prof} P={P} onState={setState} toast={toast} />
                </div>
              </aside>
              {sel && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-white p-5 lg:hidden">
                  <Detail s={cur} focus={focus} prof={prof} P={P} onState={setState} toast={toast} onClose={() => setSel(null)} />
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
