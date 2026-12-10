import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ArrowRight, ArrowUpRight, Briefcase, Check, CheckCircle2, ChevronDown, Clock, Copy, Download,
  ExternalLink, EyeOff, FileText, GraduationCap, Info, Lock, Mail, MapPin, MessageSquare, Plus, Puzzle,
  RefreshCw, Search, Send, Sparkles, Trash2, Upload, User, Wallet, X, Zap,
} from "lucide-react";
import { DOC_TAGS, IMPORTANT, LS, SECTIONS, askExt, b64Url, extVersion, files, marks, postExt, profileSync, shared, toB64 } from "./store.js";
import JobBoard from "./JobBoard.jsx";

// ================================================================ data
// STATIC = the website built by GitHub (and shown by start.bat on localhost). All data comes from data.enc, unlocked
// in the browser with your password. Sending happens in Gmail; "I applied" / "not interested" / answers are shared
// at once with everyone using the website (store.js `shared`) and the hourly search picks them up from there.
export const STATIC = import.meta.env.VITE_STATIC === "1";
export const DATA = { pages: null };
const meta = () => (DATA.pages || {})._meta || {};

const j = async (r) => {
  if (r.status === 401) { location.reload(); return new Promise(() => {}); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || data.message || `HTTP ${r.status}`);
  return data;
};
const api = STATIC ? {
  get: (u) => {
    const d = DATA.pages || {};
    if (u in d) return Promise.resolve(structuredClone(d[u]));
    return Promise.reject(new Error("not available"));
  },
  post: () => Promise.reject(new Error("read-only")),
} : {
  get: (u) => fetch(u).then(j),
  post: (u, body) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }).then(j),
};

// ================================================================ helpers
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" }) : "");
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "");
const ago = (iso) => {
  if (!iso) return "";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} days ago`;
};
const hue = (s) => [...(s || "?")].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
const payOk = (p) => p && !/not (listed|mentioned)|unknown|^-$/i.test(p);
const isRemote = (r) => r.work_mode === "remote" || /remote|work from home/i.test(r.location || "");
const KIND = { internship: ["Internship", "bg-brand-50 text-brand-700"], fresher: ["Fresher job", "bg-sky-50 text-sky-700"], job: ["Job", "bg-slate-100 text-slate-600"] };

function Logo({ name, size = "h-11 w-11" }) {
  const h = hue(name);
  return (
    <div className={`grid ${size} shrink-0 place-items-center rounded-xl text-sm font-bold`}
      style={{ background: `hsl(${h} 70% 94%)`, color: `hsl(${h} 45% 32%)` }}>
      {(name || "?").replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "?"}
    </div>
  );
}

function Match({ r }) {
  if (r.score == null) return null;
  const v = r.score;
  const c = v >= 80 ? "text-emerald-600" : v >= 65 ? "text-brand-600" : "text-slate-400";
  return (
    <div className="w-16 shrink-0 text-right" title={r.est ? "Estimated from keywords. The AI check refines it within a few hours." : "AI match with your resume"}>
      <div className={`text-xl font-bold leading-none tabular-nums ${c}`}>{r.est && "~"}{v}%</div>
      <div className="mt-1 text-[11px] text-slate-400">{r.est ? "estimate" : "match"}</div>
    </div>
  );
}

function CopyBtn({ text, label = "Copy", cls = "btn-ghost" }) {
  const [ok, setOk] = useState(false);
  return (
    <button className={cls} onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(text || ""); setOk(true); setTimeout(() => setOk(false), 1500); }}>
      {ok ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />} {ok ? "Copied" : label}
    </button>
  );
}

function Toast({ msg, onDone }) {
  useEffect(() => { if (msg) { const t = setTimeout(onDone, 6500); return () => clearTimeout(t); } }, [msg, onDone]);
  if (!msg) return null;
  return <div className="fade fixed bottom-6 left-1/2 z-50 w-[min(560px,92vw)] -translate-x-1/2 rounded-2xl bg-ink px-5 py-3.5 text-sm leading-relaxed text-white shadow-xl">{msg.text}</div>;
}

const Loading = () => <div className="py-20 text-center text-sm text-slate-400">Loading…</div>;

function PageHead({ title, sub, right }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-[26px] font-bold tracking-tight text-slate-900">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-slate-500">{sub}</p>}</div>
      {right}
    </div>
  );
}

// ================================================================ profile + documents + extension sync
function useProfile() {
  const [base, setBase] = useState(null);           // from your resume (master.yaml) + saved answers
  const [edits, setEdits] = useState(() => LS.get("is_profile", {}));
  const [custom, setCustom] = useState(() => LS.get("is_custom", null));
  const [docs, setDocs] = useState([]);
  const [ext, setExt] = useState(extVersion());
  const [learned, setLearned] = useState({});

  useEffect(() => {
    api.get("/api/autofill").then(setBase).catch(() => setBase({ profile: {}, from_resume: [], custom: [], jobs: [] }));
    files.all().then(setDocs).catch(() => {});
    const t = setInterval(() => setExt(extVersion()), 1500);
    return () => clearInterval(t);
  }, []);

  const profile = useMemo(() => ({ ...(base?.profile || {}), ...edits }), [base, edits]);
  const qa = custom ?? base?.custom ?? [];
  const resume = docs.find((d) => d.id === "resume") || (base?.resume ? { ...base.resume, cloud: true, type: "application/pdf" } : null);
  const others = docs.filter((d) => d.id !== "resume");
  const covers = useMemo(() => Object.fromEntries((base?.jobs || []).map((x) => [x.id, x.cover])), [base]);

  const sync = useCallback(() => {
    if (!base || !extVersion()) return;
    postExt({
      type: "sync", profile, custom: qa, jobs: base.jobs || [],
      resume: resume ? { name: resume.name, b64: resume.b64, type: resume.type || "application/pdf" } : null,
      docs: others.map((d) => ({ name: d.name, tag: d.tag, b64: d.b64, type: d.type })),
    });
  }, [base, profile, qa, resume, others]);
  useEffect(() => { sync(); }, [sync, ext]);
  useEffect(() => { if (ext) askExt({ type: "get" }, "state").then((s) => s && setLearned(s.learned || {})); }, [ext]);

  // shared with everyone using the website: every change goes online 2 seconds after you stop typing
  const timer = useRef(null);
  const changed = () => {
    profileSync.touch();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => profileSync.push().catch(() => {}), 2000);
  };

  return {
    ready: !!base, base, profile, qa, resume, others, covers, ext, learned,
    save: (e) => { const n = { ...edits, ...e }; setEdits(n); LS.set("is_profile", n); changed(); },
    reset: (k) => { const n = { ...edits }; delete n[k]; setEdits(n); LS.set("is_profile", n); changed(); },
    setQa: (list) => { setCustom(list); LS.set("is_custom", list); changed(); },
    // the newest shared profile (from the sync loop in App): take it if it is newer than this computer's
    fromShared: (r) => {
      const at = profileSync.at();
      if (!at) {  // first time on this computer: join what is shared, keep anything only this computer has
        const mine = LS.get("is_profile", {}), myQa = LS.get("is_custom", null);
        const p = { ...(r?.profile || {}) };
        let c = r ? (r.custom ?? null) : myQa, extra = false;
        for (const [k, v] of Object.entries(mine)) if (String(v ?? "").trim() && !String(p[k] ?? "").trim()) { p[k] = v; extra = true; }
        if (r && myQa?.length) {
          const have = new Set((c || []).map((x) => x.q.toLowerCase()));
          const add = myQa.filter((x) => !have.has(x.q.toLowerCase()));
          if (add.length) { c = [...(c || []), ...add]; extra = true; }
        }
        profileSync.take(p, c, r?.at || 1);
        setEdits(p); setCustom(c);
        if (extra || (!r && (Object.keys(mine).length || myQa?.length))) changed();
        return !!r;
      }
      if (!r || (r.at || 0) <= at) return false;
      profileSync.take(r.profile, r.custom, r.at);
      setEdits(r.profile || {}); setCustom(r.custom ?? null);
      return true;
    },
    addFile: async (f) => { await files.put(f); setDocs(await files.all()); },
    delFile: async (id) => { await files.del(id); setDocs(await files.all()); },
    forget: (key) => askExt({ type: "forget", key }, "state").then((s) => s && setLearned(s.learned || {})),
    // one file with everything on this page, to give to someone who applies with you (or to move to a new PC)
    exportAll: async () => {
      const have = new Set(qa.map((x) => x.q.toLowerCase()));
      const fromExt = Object.entries(learned).filter(([k]) => !have.has(k.toLowerCase())).map(([q, a]) => ({ q, a: String(a) }));
      const data = { app: "internsearch-profile", version: 1, at: new Date().toISOString(),
        profile: edits, custom: [...qa, ...fromExt], files: await files.all() };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `internsearch-profile-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    },
    importAll: async (file) => {
      const data = JSON.parse(await file.text());
      if (data.app !== "internsearch-profile") throw new Error("not an InternSearch profile file");
      setEdits(data.profile || {}); LS.set("is_profile", data.profile || {});
      setCustom(data.custom || []); LS.set("is_custom", data.custom || []);
      changed();
      for (const f of await files.all()) await files.del(f.id);
      for (const f of data.files || []) await files.put(f);
      setDocs(await files.all());
      return (data.files || []).length;
    },
  };
}

// ================================================================ actions (same buttons on the PC app and the GitHub site)
function useActions(toast, reload, P) {
  return {
    apply: async (r) => {  // open the job page; the extension fills the form there
      marks.opened(r.id);
      const job = { id: r.id, title: r.title, company: r.company, url: r.url, cover: P.covers[r.id] || P.profile.why_hire || "" };
      if (extVersion()) await askExt({ type: "open", job }, "expecting", 800);
      window.open(r.url, "_blank");
      toast(extVersion()
        ? "Opened. On their page press Apply if needed: the form fills itself (green). Fill the yellow fields, check, then submit. Come back and press \"I applied\"."
        : "Opened. Install the Autofill extension (Autofill page) so the form fills itself next time.");
      reload();
    },
    applied: (r) => {
      if (!STATIC) return api.post(`/api/jobs/${r.id}/status`, { user_status: "applied" }).then(() => { toast("Marked as applied."); reload(); });
      marks.set(r.id, "applied", r.code, {}, r); toast("Marked as applied."); reload();
    },
    skip: (r) => {
      if (!STATIC) return api.post(`/api/jobs/${r.id}/skip`).then(() => { toast("Hidden."); reload(); });
      marks.set(r.id, "skipped", r.code, {}, r); toast("Hidden. It won't show again."); reload();
    },
    send: (r) => {
      if (STATIC) {
        window.open(r.draft_url, "_blank");
        marks.opened(r.id);
        toast(`Gmail opened your drafts. Open the email to ${r.contact_email}, read it, press Send. InternSearch notices within the hour.`);
        return;
      }
      if (!confirm(`Send this application to ${r.contact_email} now?`)) return;
      api.post(`/api/jobs/${r.id}/approve`).then((x) => { toast(x.message || "Sending now."); reload(); }).catch((e) => toast(e.message));
    },
    answer: (r, answers) => {
      const filled = r.needs_info.map((q, i) => [q, i, (answers[i] || "").trim()]).filter(([, , v]) => v);
      if (!filled.length) return toast("Type an answer first.");
      if (STATIC) {
        marks.set(r.id, "answered", r.code, { answers: Object.fromEntries(filled.map(([, i, v]) => [i + 1, v])) }, r);
        toast("Saved for everyone. Within the hour the application is rewritten with your answer.");
        return reload();
      }
      return api.post(`/api/jobs/${r.id}/answer`, { answers: Object.fromEntries(filled.map(([q, , v]) => [q, v])) })
        .then(() => { toast("Saved. The application is being rewritten with your answer."); reload(); });
    },
  };
}

// what the main button on a job does, in plain words
function stage(r, opened) {
  if (r.user_status === "applied" || ["sent", "replied"].includes(r.status)) return "applied";
  if (r.status === "approval" && r.contact_email) return "email";
  if (r.status === "needs_info" && r.needs_info?.length) return "question";
  if (opened) return "opened";
  return "apply";
}

function MainButton({ r, st, act, small }) {
  const cls = small ? "!px-3 !py-1.5" : "";
  if (st === "applied") return <span className="chip bg-emerald-50 py-1 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Applied</span>;
  if (st === "email") return STATIC && !r.draft_url
    ? <span className="text-xs text-slate-500">Email being prepared…</span>
    : <button className={`btn-primary ${cls}`} onClick={(e) => { e.stopPropagation(); act.send(r); }}><Send className="h-4 w-4" /> {STATIC ? "Send email in Gmail" : "Send email"}</button>;
  if (st === "question") return <button className={`btn-primary ${cls}`} onClick={(e) => { e.stopPropagation(); act.open(r.id); }}><MessageSquare className="h-4 w-4" /> Answer {r.needs_info.length} question{r.needs_info.length > 1 ? "s" : ""}</button>;
  if (st === "opened") return (
    <span className="flex gap-2">
      <button className={`btn-dark ${cls}`} onClick={(e) => { e.stopPropagation(); act.applied(r); }}><Check className="h-4 w-4" /> I applied</button>
      <button className={`btn-ghost ${cls}`} title="Open the application page again" onClick={(e) => { e.stopPropagation(); act.apply(r); }}><Zap className="h-4 w-4" /></button>
    </span>
  );
  return <button className={`btn-primary ${cls}`} onClick={(e) => { e.stopPropagation(); act.apply(r); }}><Zap className="h-4 w-4" /> Apply{extVersion() ? " · autofill" : ""}</button>;
}

// ================================================================ job row (used everywhere)
function JobRow({ r, act, opened }) {
  const st = stage(r, opened);
  const [kl, kc] = KIND[r.kind] || KIND.job;
  return (
    <div onClick={() => act.open(r.id)} className="group flex cursor-pointer gap-4 px-5 py-4 transition hover:bg-slate-50/80">
      <Logo name={r.company} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-[15.5px] font-semibold text-slate-900 group-hover:text-brand-700">{r.title}</div>
            <div className="truncate text-sm text-slate-500">{r.company}</div>
          </div>
          <Match r={r} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className={`chip ${kc}`}>{kl}</span>
          <span className="chip bg-slate-100 text-slate-600"><MapPin className="h-3 w-3" />{isRemote(r) ? "Remote" : (r.location || "Location not given").split(",").slice(0, 2).join(",")}</span>
          {payOk(r.pay) && <span className="chip bg-emerald-50 text-emerald-700"><Wallet className="h-3 w-3" />{r.pay}</span>}
          {r.posted && <span className="chip text-slate-400"><Clock className="h-3 w-3" />{r.posted}</span>}
          <span className="chip text-slate-400">via {r.origin}</span>
        </div>
        {r.reason && !r.est && <p className="mt-2 line-clamp-1 text-sm text-slate-600">{r.reason.replace(/\s*\[[a-z_]+\]$/, "")}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <MainButton r={r} st={st} act={act} small />
          {st !== "applied" && st !== "opened" && <button className="btn-link" onClick={(e) => { e.stopPropagation(); act.applied(r); }}>I already applied</button>}
          {st !== "applied" && <button className="btn-link" onClick={(e) => { e.stopPropagation(); act.skip(r); }}><EyeOff className="h-3.5 w-3.5" /> Not interested</button>}
        </div>
      </div>
    </div>
  );
}

// ================================================================ Home
function Home({ jobs, ov, P, act, go, opened, pending }) {
  if (!jobs) return <Loading />;
  const open = jobs.filter((r) => stage(r, opened[r.id]) !== "applied");
  const interns = open.filter((r) => r.kind === "internship");
  const best = [...interns.filter((r) => !r.est), ...interns.filter((r) => r.est)].slice(0, 6);
  const emails = open.filter((r) => stage(r) === "email");
  const qs = open.filter((r) => stage(r) === "question");
  const waiting = open.filter((r) => opened[r.id] && stage(r, true) === "opened");
  const missing = IMPORTANT.filter((k) => !String(P.profile[k] || "").trim());
  const steps = [
    { done: !!P.ext, title: "Install the Autofill extension", text: "Application forms fill themselves from your profile and resume.", go: "autofill", cta: "Set up (2 min)" },
    { done: missing.length === 0, title: "Complete your profile", text: missing.length ? `Missing: ${missing.slice(0, 4).map((k) => SECTIONS.flatMap((s) => s[1]).find((f) => f[0] === k)?.[1].toLowerCase()).join(", ")}${missing.length > 4 ? "…" : ""}` : "Everything forms usually ask is filled in.", go: "profile", cta: "Fill in" },
    { done: !!P.resume, title: "Resume ready", text: P.resume ? `${P.resume.name} is attached to forms and emails.` : "Upload your resume PDF.", go: "profile", cta: "Upload" },
  ];
  const errs = (() => {
    const ev = ov?.events || [];
    const start = ev.findIndex((e) => e.text === "Hourly run started");
    return [...new Set(ev.slice(0, start === -1 ? ev.length : start + 1).filter((e) => e.kind === "error").map((e) => e.text))].slice(0, 2);
  })();
  return (
    <div className="fade space-y-6">
      <PageHead title={`Hi ${P.profile.first_name || ""} 👋`} sub="Every hour InternSearch finds new internships for your resume and removes fake, paid and old ones. You pick, it fills the forms, you submit." />
      {errs.length > 0 && (
        <div className="card border-rose-200 bg-rose-50 p-4">
          <div className="flex items-center gap-2 font-semibold text-rose-800"><AlertTriangle className="h-5 w-5" /> The last search had a problem</div>
          {errs.map((t) => <p key={t} className="mt-1 text-sm text-rose-900">{t}</p>)}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Internships for you", interns.length, "internships", GraduationCap, "text-brand-600 bg-brand-50"],
          ["Emails ready to send", emails.length, "internships", Mail, "text-emerald-600 bg-emerald-50"],
          ["Questions for you", qs.length, "internships", MessageSquare, "text-amber-600 bg-amber-50"],
          ["Applied", jobs.filter((r) => stage(r) === "applied").length, "applied", CheckCircle2, "text-violet-600 bg-violet-50"]].map(([l, n, p, Icon, c]) => (
          <button key={l} onClick={() => go(p)} className="card p-4 text-left transition hover:border-brand-200 hover:shadow-md">
            <div className={`mb-3 grid h-9 w-9 place-items-center rounded-xl ${c}`}><Icon className="h-5 w-5" /></div>
            <div className="text-2xl font-bold tabular-nums">{n}</div><div className="text-sm text-slate-500">{l}</div>
          </button>
        ))}
      </div>

      {steps.some((s) => !s.done) && (
        <div className="card p-5">
          <div className="mb-3 font-semibold">Set up once so applying takes seconds</div>
          <div className="space-y-2">
            {steps.map((s, i) => (
              <div key={s.title} className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
                <div className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${s.done ? "bg-emerald-500 text-white" : "bg-white text-slate-500 ring-1 ring-slate-200"}`}>{s.done ? <Check className="h-4 w-4" /> : i + 1}</div>
                <div className="min-w-0 flex-1"><div className={`font-medium ${s.done ? "text-slate-400 line-through" : ""}`}>{s.title}</div><div className="truncate text-sm text-slate-500">{s.text}</div></div>
                {!s.done && <button className="btn-primary !py-1.5" onClick={() => go(s.go)}>{s.cta} <ArrowRight className="h-4 w-4" /></button>}
              </div>
            ))}
          </div>
        </div>
      )}

      {pending > 0 && <SyncBar n={pending} />}

      {waiting.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Did you finish these?</h2>
          <div className="card divide-y divide-slate-100 overflow-hidden">{waiting.slice(0, 5).map((r) => <JobRow key={r.id} r={r} act={act} opened />)}</div>
        </section>
      )}
      {(emails.length > 0 || qs.length > 0) && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Waiting for you</h2>
          <div className="card divide-y divide-slate-100 overflow-hidden">{[...emails, ...qs].slice(0, 6).map((r) => <JobRow key={r.id} r={r} act={act} opened={opened[r.id]} />)}</div>
        </section>
      )}
      <section>
        <div className="mb-2 flex items-baseline justify-between"><h2 className="text-lg font-semibold">Best internships for you right now</h2><button className="btn-link" onClick={() => go("internships")}>See all {interns.length} <ArrowRight className="h-4 w-4" /></button></div>
        {best.length ? <div className="card divide-y divide-slate-100 overflow-hidden">{best.map((r) => <JobRow key={r.id} r={r} act={act} opened={opened[r.id]} />)}</div>
          : <div className="card p-8 text-center text-slate-500">No internships yet. The next hourly search will add some.</div>}
      </section>
    </div>
  );
}

function SyncBar({ n }) {
  const on = shared.canWrite();
  return (
    <div className="card flex flex-wrap items-center gap-3 border-amber-200 bg-amber-50/60 p-4">
      <Info className="h-5 w-5 shrink-0 text-amber-600" />
      <div className="min-w-0 flex-1 text-sm text-slate-700">
        <b>{n} change{n > 1 ? "s" : ""}</b> (applied / not interested / answers) {on
          ? "saved on this device, being shared with everyone…"
          : "saved on this device only: sharing with everyone isn't switched on yet. They are shared automatically once it is."}
      </div>
    </div>
  );
}

// ================================================================ Internships / Jobs list
const SEG = (val, set, opts) => (
  <div className="inline-flex rounded-xl bg-slate-100 p-1">
    {opts.map(([k, l]) => (
      <button key={k} onClick={() => set(k)} className={`rounded-lg px-3 py-1.5 text-sm transition ${val === k ? "bg-white font-semibold text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{l}</button>
    ))}
  </div>
);

function JobList({ jobs, kinds, title, sub, act, opened, only }) {
  const [text, setText] = useState("");
  const [where, setWhere] = useState("all");
  const [paid, setPaid] = useState(false);
  const [show, setShow] = useState(40);
  const list = useMemo(() => (jobs || []).filter((r) =>
    (kinds ? kinds.includes(r.kind) : true) && (!only || only(r)) && stage(r, opened[r.id]) !== "applied" &&
    (where === "all" || (where === "remote" ? isRemote(r) : !isRemote(r))) &&
    (!paid || payOk(r.pay) && !/unpaid/i.test(r.pay)) &&
    (!text || `${r.title} ${r.company} ${r.location}`.toLowerCase().includes(text.toLowerCase()))), [jobs, kinds, only, opened, where, paid, text]);
  if (!jobs) return <Loading />;
  const ranked = list.filter((r) => !r.est), est = list.filter((r) => r.est);
  return (
    <div className="fade">
      <PageHead title={title} sub={sub} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input !py-2.5 !pl-10" placeholder="Search role, company or city" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        {SEG(where, setWhere, [["all", "Anywhere"], ["remote", "Remote"], ["onsite", "In office"]])}
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600"><input type="checkbox" className="check" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> Paid only</label>
      </div>
      {!list.length && <div className="card px-6 py-12 text-center text-slate-500">Nothing matches these filters.</div>}
      {ranked.length > 0 && <div className="card mb-6 divide-y divide-slate-100 overflow-hidden">{ranked.slice(0, show).map((r) => <JobRow key={r.id} r={r} act={act} opened={opened[r.id]} />)}</div>}
      {est.length > 0 && show > ranked.length && (
        <>
          <div className="mb-2 flex items-center gap-2 text-sm text-slate-500"><Sparkles className="h-4 w-4" /> <b className="text-slate-700">{est.length} more, not checked by the AI yet.</b> Match is estimated from keywords; they're checked over the next few hourly searches. You can apply already.</div>
          <div className="card divide-y divide-slate-100 overflow-hidden">{est.slice(0, show - ranked.length).map((r) => <JobRow key={r.id} r={r} act={act} opened={opened[r.id]} />)}</div>
        </>
      )}
      {list.length > show && <button className="btn-ghost mt-4 w-full" onClick={() => setShow(show + 40)}>Show more ({list.length - show} left)</button>}
    </div>
  );
}

// ================================================================ Careers pages
const fromCareers = (r) => (r.source || "").startsWith("careers:");
const ATS_NAME = { page: "own website", keka: "Keka", zoho: "Zoho Recruit", zohocom: "Zoho Recruit", freshteam: "Freshteam",
  greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", workable: "Workable", recruitee: "Recruitee", breezy: "Breezy",
  teamtailor: "Teamtailor", personio: "Personio", bamboohr: "BambooHR", rippling: "Rippling" };

function Careers({ jobs, act, opened }) {
  const [co, setCo] = useState(null);
  useEffect(() => { api.get("/api/companies").then(setCo).catch(() => setCo({})); }, []);
  const n = (k) => (co && co[k] != null ? Number(co[k]).toLocaleString("en-IN") : "…");
  const mine = (jobs || []).filter(fromCareers);
  const by = mine.reduce((m, r) => { const k = r.source.split(":")[1] || "page"; m[k] = (m[k] || 0) + 1; return m; }, {});
  return (
    <div className="fade">
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[[n("companies"), "companies watched"], [n("checked"), "careers pages checked"], [n("with_india_openings"), "hiring in India"],
          [mine.length, "openings for you now"]].map(([v, l]) => (
          <div key={l} className="card px-4 py-3"><div className="text-2xl font-bold tabular-nums">{v}</div><div className="text-sm text-slate-500">{l}</div></div>
        ))}
      </div>
      {co?.last_run && <div className="mb-4 text-sm text-slate-500">Last check: {co.last_run}.</div>}
      {Object.keys(by).length > 0 && <div className="mb-4 flex flex-wrap gap-2 text-sm">{Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) =>
        <span key={k} className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">{ATS_NAME[k] || k}: <b>{v}</b></span>)}</div>}
      <JobList jobs={jobs} only={fromCareers} act={act} opened={opened} title="Careers pages"
        sub="Openings read straight from Indian companies' own careers pages and job boards (Keka, Zoho Recruit, Greenhouse, Lever…), not from job sites. Course sellers and foreign-only roles are removed." />
    </div>
  );
}

// ================================================================ Applied
function Applied({ apps, jobs, act, pending }) {
  if (!apps || !jobs) return <Loading />;
  const reply = (k) => (!k ? ["Waiting for reply", "text-slate-500"] : k === "bounce" ? ["Email bounced", "text-rose-600"]
    : k === "rejection" ? ["Not selected", "text-slate-600"] : ["They replied: " + k, "font-semibold text-emerald-700"]);
  const self = jobs.filter((r) => stage(r) === "applied" && !apps.some((a) => a.id === r.id));
  const rows = [...apps.map((a) => ({ ...a, how: `Emailed ${a.to_addr}`, when: a.emailed_at })),
    ...self.map((r) => ({ ...r, how: "Applied on their website", when: r.marked_at || r.packed_at }))];
  return (
    <div className="fade">
      <PageHead title="Applied" sub="Everything you've applied to. Company replies in your Gmail are checked every hour and shown here." />
      {pending > 0 && <div className="mb-4"><SyncBar n={pending} /></div>}
      {rows.length ? (
        <div className="card divide-y divide-slate-100 overflow-hidden">
          {rows.map((r) => {
            const [label, cls] = reply(r.reply_kind);
            return (
              <button key={r.id} onClick={() => act.open(r.id)} className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-slate-50">
                <Logo name={r.company} />
                <div className="min-w-0 flex-1"><div className="font-semibold text-slate-900">{r.title}</div><div className="text-sm text-slate-500">{r.company} · {r.how}</div></div>
                <div className="text-right text-sm"><div className={cls}>{label}</div><div className="text-xs text-slate-400">{fmtDate(r.when)}</div></div>
              </button>
            );
          })}
        </div>
      ) : <div className="card px-6 py-14 text-center text-slate-500">Nothing yet. Press <b>Apply</b> on an internship, submit their form, then <b>I applied</b>.</div>}
    </div>
  );
}

// ================================================================ Profile & documents
function Field({ k, label, kind, P }) {
  const v = P.profile[k] ?? "";
  const fromResume = (P.base?.from_resume || []).includes(k) && !(k in LS.get("is_profile", {}));
  const edited = k in LS.get("is_profile", {});
  const empty = !String(v).trim();
  const set = (x) => P.save({ [k]: x });
  const wide = kind === "wide" || kind === "area";
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 flex items-center gap-2 text-sm font-medium text-slate-700">
        {label}
        {fromResume && !empty && <span className="chip bg-emerald-50 !px-1.5 !py-0 text-[10.5px] text-emerald-700">from resume</span>}
        {edited && <button type="button" className="chip bg-slate-100 !px-1.5 !py-0 text-[10.5px] text-slate-500 hover:text-slate-800" onClick={(e) => { e.preventDefault(); P.reset(k); }}>undo edit</button>}
        {empty && IMPORTANT.includes(k) && <span className="chip bg-amber-50 !px-1.5 !py-0 text-[10.5px] text-amber-700">often asked</span>}
      </span>
      {Array.isArray(kind) ? (
        <select className="input" value={v} onChange={(e) => set(e.target.value)}>{kind.map((o) => <option key={o} value={o}>{o || "Choose…"}</option>)}</select>
      ) : kind === "area" ? (
        <textarea className="input min-h-24" value={v} onChange={(e) => set(e.target.value)} />
      ) : (
        <input className="input" type={kind === "date" ? "date" : "text"} value={v} onChange={(e) => set(e.target.value)} />
      )}
    </label>
  );
}

function Profile({ P, toast }) {
  const [tag, setTag] = useState(DOC_TAGS[0]);
  const [q, setQ] = useState(""), [a, setA] = useState("");
  if (!P.ready) return <Loading />;
  const missing = IMPORTANT.filter((k) => !String(P.profile[k] || "").trim()).length;
  const pct = Math.round(100 * (IMPORTANT.length - missing) / IMPORTANT.length);
  const upload = async (file, id, extra = {}) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast("That file is bigger than 10 MB.");
    if (id === "resume" && file.type !== "application/pdf") return toast("The resume must be a PDF.");
    await P.addFile({ id, name: file.name, type: file.type, size: file.size, b64: await toB64(file), at: Date.now(), ...extra });
    toast(id === "resume" ? "New resume saved. Autofill attaches it from now on." : "Document saved. Autofill attaches it when a form asks for it.");
  };
  const learned = Object.entries(P.learned || {});
  return (
    <div className="fade space-y-6">
      <PageHead title="Profile & documents" sub="Everything application forms ask for, in one place. Filled from your resume; change anything here. Autofill uses it on every form." />
      <div className="card flex flex-wrap items-center gap-4 p-5">
        <div className="relative grid h-14 w-14 place-items-center rounded-full" style={{ background: `conic-gradient(#4f46e5 ${pct * 3.6}deg, #e2e8f0 0)` }}>
          <div className="grid h-11 w-11 place-items-center rounded-full bg-white text-sm font-bold">{pct}%</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{missing ? `${missing} common question${missing > 1 ? "s" : ""} still empty` : "Profile complete"}</div>
          <div className="text-sm text-slate-500">{shared.canWrite() ? "Saved automatically and shared with everyone using this website" : "Saved automatically on this device"}{P.ext ? " and in the Autofill extension" : ""}. Fields marked <span className="chip bg-amber-50 !px-1.5 !py-0 text-[10.5px] text-amber-700">often asked</span> come up in most forms.</div>
        </div>
        <span className={`chip py-1 ${P.ext ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}><Puzzle className="h-3.5 w-3.5" /> {P.ext ? "Extension connected" : "Extension not installed"}</span>
      </div>

      <ShareProfile P={P} toast={toast} />

      {/* documents */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-1 flex items-center gap-2 font-semibold"><FileText className="h-5 w-5 text-brand-600" /> Resume</div>
          <p className="mb-3 text-sm text-slate-500">Attached automatically to every form that has a resume / CV upload.</p>
          {P.resume ? (
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
              <FileText className="h-8 w-8 text-rose-500" />
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{P.resume.name}</div><div className="text-xs text-slate-500">{P.resume.cloud ? "From your InternSearch setup" : "Uploaded on this device"}</div></div>
              <a className="btn-ghost !px-2.5 !py-1.5" href={b64Url(P.resume)} download={P.resume.name} title="Download"><Download className="h-4 w-4" /></a>
              {!P.resume.cloud && <button className="btn-ghost !px-2.5 !py-1.5" title="Go back to the original" onClick={() => P.delFile("resume")}><Trash2 className="h-4 w-4" /></button>}
            </div>
          ) : <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-800">No resume yet.</div>}
          <label className="btn-primary mt-3 cursor-pointer"><Upload className="h-4 w-4" /> Upload a new resume (PDF)<input type="file" accept="application/pdf" hidden onChange={(e) => upload(e.target.files[0], "resume")} /></label>
          {STATIC && <p className="mt-2 text-xs text-slate-400">Emails written by the hourly search attach the resume saved there. To change that one too: replace profile\resumes\resume_main.pdf on your PC and run <code>python -m hunter cloud-push</code>.</p>}
        </div>
        <div className="card p-5">
          <div className="mb-1 flex items-center gap-2 font-semibold"><Briefcase className="h-5 w-5 text-brand-600" /> Other documents</div>
          <p className="mb-3 text-sm text-slate-500">Certificates, marksheets, ID… Autofill attaches one when a form's upload box mentions its type.</p>
          <div className="space-y-2">
            {P.others.map((d) => (
              <div key={d.id} className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2">
                <FileText className="h-5 w-5 text-slate-400" />
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{d.name}</div><div className="text-xs text-slate-500">{d.tag}</div></div>
                <a className="btn-ghost !px-2.5 !py-1.5" href={b64Url(d)} download={d.name}><Download className="h-4 w-4" /></a>
                <button className="btn-ghost !px-2.5 !py-1.5" onClick={() => P.delFile(d.id)}><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            {!P.others.length && <div className="text-sm text-slate-400">None yet.</div>}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <select className="input !w-auto" value={tag} onChange={(e) => setTag(e.target.value)}>{DOC_TAGS.map((t) => <option key={t}>{t}</option>)}</select>
            <label className="btn-ghost cursor-pointer"><Plus className="h-4 w-4" /> Add file<input type="file" hidden onChange={(e) => upload(e.target.files[0], `doc:${Date.now()}`, { tag: tag.split(" / ")[0] })} /></label>
          </div>
        </div>
      </div>

      {/* details */}
      {SECTIONS.map(([title, fields]) => (
        <div key={title} className="card p-5">
          <div className="mb-4 font-semibold">{title}</div>
          <div className="grid gap-4 sm:grid-cols-2">{fields.map(([k, label, kind]) => <Field key={k} k={k} label={label} kind={kind} P={P} />)}</div>
        </div>
      ))}

      <div className="card p-5">
        <div className="mb-1 font-semibold">Your own questions & answers</div>
        <p className="mb-3 text-sm text-slate-500">For questions some forms ask ("Are you okay with night shifts?"). Autofill uses an answer when a form's question is close to yours.</p>
        <div className="space-y-2">
          {P.qa.map((x, i) => (
            <div key={i} className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1"><div className="font-medium">{x.q}</div><div className="text-slate-600">{x.a}</div></div>
              <button className="text-slate-400 hover:text-rose-600" onClick={() => P.setQa(P.qa.filter((_, k) => k !== i))}><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input className="input" placeholder="Question" value={q} onChange={(e) => setQ(e.target.value)} />
          <input className="input" placeholder="Your answer" value={a} onChange={(e) => setA(e.target.value)} />
          <button className="btn-dark" disabled={!q.trim() || !a.trim()} onClick={() => { P.setQa([...P.qa, { q: q.trim(), a: a.trim() }]); setQ(""); setA(""); }}><Plus className="h-4 w-4" /> Add</button>
        </div>
        {learned.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-sm font-semibold text-slate-700">Learned by the extension <span className="font-normal text-slate-400">(from fields you typed yourself; used next time)</span></div>
            <div className="space-y-1.5">{learned.map(([k, v]) => (
              <div key={k} className="flex items-center gap-2 rounded-xl border border-slate-100 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate capitalize text-slate-600">{k}</span><span className="max-w-[45%] truncate font-medium">{v}</span>
                <button className="text-slate-400 hover:text-rose-600" title="Forget" onClick={() => P.forget(k)}><X className="h-4 w-4" /></button>
              </div>
            ))}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function ShareProfile({ P, toast }) {
  const [open, setOpen] = useState(false);
  const load = async (file) => {
    if (!file) return;
    if (!confirm("Replace the profile, documents and answers on this device with the ones in this file?")) return;
    try {
      const n = await P.importAll(file);
      toast(`Profile loaded${n ? ` with ${n} document${n > 1 ? "s" : ""}` : ""}. Autofill uses it from now on.`);
    } catch {
      toast("That file isn't an InternSearch profile.");
    }
  };
  return (
    <div className="card p-5">
      <button className="flex w-full items-center gap-2 text-left font-semibold" onClick={() => setOpen(!open)}>
        <User className="h-5 w-5 text-brand-600" /> <span className="flex-1">Use this profile on another computer</span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-3 space-y-3 text-sm text-slate-600">
          <p>{shared.canWrite()
            ? "Your details and questions & answers are already shared with everyone using this website. Documents (resume you uploaded here, certificates…) are not: to give them to someone else's computer:"
            : "This page is saved only in this browser. To fill forms from someone else's computer too:"}</p>
          <ol className="ml-5 list-decimal space-y-1">
            <li>Here, press <b>Save profile to a file</b>.</li>
            <li>Send that file to them directly (WhatsApp, or email to them only). It has personal details: never post it anywhere.</li>
            <li>On their computer, open this website, go to Profile &amp; documents and press <b>Load profile from a file</b>.</li>
          </ol>
          <div className="flex flex-wrap gap-2 pt-1">
            <button className="btn-primary" onClick={() => P.exportAll().then(() => toast("Saved. Check your Downloads folder."))}><Download className="h-4 w-4" /> Save profile to a file</button>
            <label className="btn-ghost cursor-pointer"><Upload className="h-4 w-4" /> Load profile from a file<input type="file" accept="application/json,.json" hidden onChange={(e) => { load(e.target.files[0]); e.target.value = ""; }} /></label>
          </div>
          <p className="text-xs text-slate-400">Loading replaces what is on this page. Do it again whenever the profile changes.</p>
        </div>
      )}
    </div>
  );
}

// ================================================================ Autofill setup
function Autofill({ P }) {
  const zip = STATIC ? "internsearch-autofill.zip" : "/api/extension.zip";
  const steps = [
    ["Download the extension", <>Click <a className="font-semibold text-brand-700 underline" href={zip} download>Download extension</a> and unzip it (right-click → Extract All). On this PC you can also skip this and use the folder <code className="rounded bg-slate-100 px-1">D:\internsearch\extension</code>.</>],
    ["Open Chrome's extensions page", <>Type <code className="rounded bg-slate-100 px-1">chrome://extensions</code> in the address bar (Edge: <code className="rounded bg-slate-100 px-1">edge://extensions</code>) and switch on <b>Developer mode</b> (top right).</>],
    ["Load it", <>Click <b>Load unpacked</b> and choose the unzipped folder. Pin the ⚡ icon from the puzzle-piece menu.</>],
    ["Come back here", <>Reload this page. Your profile, resume and cover letters are copied into the extension automatically.</>],
  ];
  return (
    <div className="fade space-y-6">
      <PageHead title="Autofill" sub="A small browser extension that fills application forms (Internshala, Greenhouse, Lever, Workday, Google Forms, company sites) with your profile and resume. You check, then press Submit yourself. It never submits." />
      <div className={`card flex items-center gap-3 p-5 ${P.ext ? "border-emerald-200 bg-emerald-50/60" : "border-amber-200 bg-amber-50/60"}`}>
        {P.ext ? <CheckCircle2 className="h-6 w-6 text-emerald-600" /> : <AlertTriangle className="h-6 w-6 text-amber-600" />}
        <div className="flex-1"><div className="font-semibold">{P.ext ? `Installed and connected (v${P.ext})` : "Not installed in this browser yet"}</div>
          <div className="text-sm text-slate-600">{P.ext ? "Your profile, resume and cover letters are in sync. Press Apply on any internship." : "Takes about 2 minutes, once."}</div></div>
        {!P.ext && <a className="btn-primary" href={zip} download><Download className="h-4 w-4" /> Download extension</a>}
      </div>
      {!P.ext && (
        <div className="card p-5">
          <div className="mb-4 font-semibold">Install (once)</div>
          <ol className="space-y-4">{steps.map(([t, d], i) => (
            <li key={t} className="flex gap-3"><div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</div><div><div className="font-medium">{t}</div><div className="text-sm leading-relaxed text-slate-600">{d}</div></div></li>
          ))}</ol>
        </div>
      )}
      <div className="card p-5">
        <div className="mb-4 font-semibold">How applying works</div>
        <div className="grid gap-4 md:grid-cols-4">
          {[[Zap, "Press Apply", "on an internship here. Its application page opens in a new tab."],
            [Sparkles, "It fills itself", "Name, phone, college, CGPA, links, cover letter, resume… Green = filled."],
            [AlertTriangle, "You do the yellow", "Fields it can't answer turn yellow. What you type there is remembered for next time."],
            [Send, "You submit", "Check everything, press their Submit button, then \"I applied\" here."]].map(([Icon, t, d]) => (
            <div key={t} className="rounded-xl bg-slate-50 p-4"><Icon className="mb-2 h-5 w-5 text-brand-600" /><div className="font-semibold">{t}</div><div className="mt-1 text-sm text-slate-600">{d}</div></div>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-500"><b>Internshala and most sites need you to be logged in</b> there first (InternSearch never logs in for you). On a page you opened yourself, click the ⚡ <b>Autofill this form</b> button at the bottom right, or the extension icon.</p>
      </div>
      <div className="card p-5">
        <div className="mb-2 font-semibold">What's a "cover letter"?</div>
        <p className="text-sm leading-relaxed text-slate-600">A short paragraph (4–5 lines) saying why you fit this job. Many forms have a box like <i>"Why should we hire you?"</i> or <i>"Cover letter"</i>. InternSearch writes one for each good match using only facts from your resume; the extension puts it in that box. For jobs without one, it uses your default cover letter from Profile.</p>
      </div>
    </div>
  );
}

// ================================================================ job details panel
function Panel({ id, onClose, act, P, opened }) {
  const [r, setR] = useState(null);
  const [vals, setVals] = useState({});
  useEffect(() => { setR(null); api.get(`/api/jobs/${id}`).then(setR).catch(() => setR({ missing: true })); }, [id]);
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  const listed = act.find(id) || {};
  const job = r && !r.missing ? { ...listed, ...r, est: listed.est, score: listed.score ?? r.score } : listed;
  const p = r?.pack;
  const st = job.id ? stage(job, opened[id]) : "apply";
  const cover = p?.cover_note || P.covers[id];
  const how = {
    apply: ["Apply on their website", P.ext ? "Press Apply: their page opens and the form fills itself. Do the yellow fields, check, submit, then come back and press I applied." : "Press Apply to open their page. Install the Autofill extension so the form fills itself."],
    opened: ["Did you submit it?", "If you finished their form, press I applied. If not, open the page again."],
    email: ["Send the email", STATIC ? "The email is written and your resume is attached, waiting in Gmail Drafts. Open it, read it, press Send." : "The email is written and your resume is attached. Read it below, then press Send email."],
    question: ["Answer to finish the application", "The job asks something your profile doesn't say. Answer once; it's saved for other jobs too."],
    applied: ["Applied", "Replies from the company show up on the Applied page."],
  }[st];
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30" onClick={onClose}>
      <div className="drawer scroll-thin h-full w-full max-w-2xl overflow-y-auto bg-white" onClick={(e) => e.stopPropagation()}>
        {!job.id ? <Loading /> : (
          <div className="p-6 md:p-8">
            <div className="mb-5 flex items-start gap-4">
              <Logo name={job.company} size="h-12 w-12" />
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-slate-900">{job.title}</h2>
                <div className="text-slate-500">{job.company}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className={`chip ${(KIND[job.kind] || KIND.job)[1]}`}>{(KIND[job.kind] || KIND.job)[0]}</span>
                  <span className="chip bg-slate-100 text-slate-600"><MapPin className="h-3 w-3" />{isRemote(job) ? "Remote" : job.location || "Location not given"}</span>
                  {payOk(job.pay) && <span className="chip bg-emerald-50 text-emerald-700"><Wallet className="h-3 w-3" />{job.pay}</span>}
                </div>
              </div>
              <Match r={job} />
              <button onClick={onClose} className="btn-ghost !p-2" title="Close"><X className="h-5 w-5" /></button>
            </div>

            <div className="mb-6 rounded-2xl bg-brand-50/70 p-5">
              <div className="text-xs font-bold uppercase tracking-wide text-brand-700">What to do</div>
              <div className="mt-1 text-lg font-semibold">{how[0]}</div>
              <p className="mt-1 text-sm text-slate-600">{how[1]}</p>
              {st === "question" && (
                <div className="mt-3 space-y-2">
                  {job.needs_info.map((q, i) => (
                    <label key={q} className="block"><span className="mb-1 block text-sm font-medium capitalize">{q}</span>
                      <input className="input" value={vals[i] || ""} onChange={(e) => setVals({ ...vals, [i]: e.target.value })} placeholder="Your answer" /></label>
                  ))}
                  <button className="btn-primary" onClick={() => act.answer(job, vals)}><Check className="h-4 w-4" /> Save answer</button>
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {st !== "question" && <MainButton r={job} st={st} act={act} />}
                {st !== "apply" && st !== "opened" && st !== "applied" && <button className="btn-ghost" onClick={() => act.apply(job)}><ExternalLink className="h-4 w-4" /> Apply on website instead</button>}
                {st === "apply" && <button className="btn-ghost" onClick={() => act.applied(job)}><Check className="h-4 w-4" /> I already applied</button>}
                {st !== "applied" && <button className="btn-ghost text-slate-500" onClick={() => { act.skip(job); onClose(); }}><EyeOff className="h-4 w-4" /> Not interested</button>}
              </div>
            </div>

            <dl className="mb-6 grid grid-cols-[120px_1fr] gap-x-4 gap-y-3 text-sm">
              <dt className="text-slate-500">Why it fits you</dt><dd>{job.est ? "Not checked by the AI yet (estimate from keywords)." : (job.reason || "–").replace(/\s*\[[a-z_]+\]$/, "")}</dd>
              {job.summary && <><dt className="text-slate-500">The work</dt><dd>{job.summary}</dd></>}
              <dt className="text-slate-500">Posted</dt><dd>{job.posted || "–"} · found on {job.origin}</dd>
              <dt className="text-slate-500">Job page</dt><dd><a className="inline-flex items-center gap-1 text-brand-700 hover:underline" href={job.url} target="_blank" rel="noreferrer">Open the original post <ArrowUpRight className="h-3.5 w-3.5" /></a></dd>
              {job.contact_email && <><dt className="text-slate-500">Company email</dt><dd>{job.contact_email}</dd></>}
            </dl>

            {r?.emails?.map((e, i) => <Block key={i} title={`Email you sent on ${fmtDate(e.sent_at)}`}><div className="mb-1 font-medium">{e.subject}</div><pre className="whitespace-pre-wrap font-[inherit] text-slate-700">{e.body}</pre></Block>)}
            {r?.replies?.length > 0 && <Block title="Their reply">{r.replies.map((x, i) => <p key={i}><b className="capitalize">{x.kind}</b>: {x.summary}</p>)}</Block>}
            {(cover || P.profile.why_hire) && st !== "applied" && (
              <Block title={cover ? "Cover letter for this job" : "Cover letter (your default one)"}
                hint={cover ? "Goes into boxes like “Why should we hire you?”. Autofill puts it in for you."
                  : "A tailored one isn't written for this job yet, so autofill uses your default (edit it in Profile)."} copy={cover || P.profile.why_hire}>
                <p className="leading-relaxed text-slate-700">{cover || P.profile.why_hire}</p>
              </Block>
            )}
            {p && !r?.emails?.length && job.contact_email && <Block title="The email written for you" copy={`${p.subject}\n\n${p.email}`}><div className="mb-2 font-medium">{p.subject}</div><pre className="whitespace-pre-wrap font-[inherit] leading-relaxed text-slate-700">{p.email}</pre></Block>}
            {p?.interview?.length > 0 && <Fold title="Interview questions to prepare">{p.interview.map((qa, i) => <div key={i} className="mb-3"><div className="font-medium">{qa.q}</div><p className="text-slate-600">{qa.a}</p></div>)}</Fold>}
            {p?.gaps?.length > 0 && <Fold title="Skills they want that your resume doesn't show">{p.gaps.join(", ")}</Fold>}
            {r?.description && <Fold title="Full job description"><pre className="whitespace-pre-wrap font-[inherit] leading-relaxed text-slate-700">{r.description}</pre></Fold>}
          </div>
        )}
      </div>
    </div>
  );
}

function Block({ title, hint, copy, children }) {
  return (
    <section className="mb-5">
      <div className="mb-2 flex items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-slate-900">{title}</h3>{hint && <p className="text-xs text-slate-500">{hint}</p>}</div>{copy && <CopyBtn text={copy} />}</div>
      <div className="rounded-2xl border border-slate-200 p-4 text-sm">{children}</div>
    </section>
  );
}

function Fold({ title, children }) {
  return (
    <details className="group mb-3 rounded-2xl border border-slate-200">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-slate-900">{title}<ChevronDown className="h-4 w-4 transition group-open:rotate-180" /></summary>
      <div className="px-4 pb-4 text-sm">{children}</div>
    </details>
  );
}

// ================================================================ shell
// which job an application the extension saw belongs to: the job it was opened for, else the same page, else the
// company and role named in the page title
const pageKey = (u) => { try { const x = new URL(u); return (x.hostname.replace(/^www\./, "") + x.pathname).replace(/\/$/, "").toLowerCase(); } catch { return ""; } };
const toks = (s) => new Set(((s || "").toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !/^(the|and|for|pvt|ltd|private|limited|job|jobs|intern|internship|fresher|india|apply|com|www)$/.test(w)));
function matchApplied(it, jobs) {
  if (it.job?.id) { const r = jobs.find((x) => x.id === it.job.id); if (r) return r; }
  const k = pageKey(it.url);
  const r = k && jobs.find((x) => x.url && pageKey(x.url) === k);
  if (r) return r;
  const page = toks(`${it.title} ${it.url}`);
  let best = null, bestS = 0;
  for (const x of jobs) {
    const c = [...toks(x.company)], t = [...toks(x.title)];
    if (!c.length || !c.every((w) => page.has(w))) continue;  // the company must be named
    const s = t.filter((w) => page.has(w)).length / Math.max(1, t.length);
    if (s > bestS) { best = x; bestS = s; }
  }
  return bestS >= 0.5 ? best : null;
}

function StatusLine({ ov, running }) {
  const last = STATIC ? meta().generated_at : ov?.schedule?.last_run;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-100 bg-[#eef0f8] px-5 pb-3 text-[13px] md:px-8">
      <span className="inline-flex items-center gap-2 text-slate-700">
        <span className={`h-2 w-2 rounded-full ${running ? "animate-pulse bg-amber-500" : "bg-emerald-500"}`} />
        {running ? "Searching for jobs right now…" : <>Searches automatically every hour{last && <> · last search <b className="font-medium">{ago(last)}</b></>}</>}
      </span>
      <span className="inline-flex items-center gap-1.5 text-slate-500"><Lock className="h-3.5 w-3.5" /> Nothing is ever sent without you</span>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState(() => location.hash.slice(1) || "home");
  const [job, setJob] = useState(null);
  const [ov, setOv] = useState(null);
  const [rawJobs, setRawJobs] = useState(null);
  const [queues, setQueues] = useState({});
  const [apps, setApps] = useState(null);
  const [running, setRunning] = useState(false);
  const [toastMsg, setToast] = useState(null);
  const [tick, setTick] = useState(0);
  const toast = useCallback((m) => setToast({ text: m, t: Date.now() }), []);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const go = (p) => { setPage(p); location.hash = p; window.scrollTo(0, 0); };
  const closeJob = useCallback(() => setJob(null), []);
  const P = useProfile();
  const Pref = useRef(P);
  Pref.current = P;

  useEffect(() => {
    api.get("/api/jobs").then(setRawJobs).catch(() => setRawJobs([]));
    api.get("/api/applications").then(setApps).catch(() => setApps([]));
    api.get("/api/overview").then(setOv).catch(() => {});
    Promise.all(["approval", "needs_info"].map((s) => api.get(`/api/queue/${s}`).catch(() => [])))
      .then(([a, n]) => setQueues(Object.fromEntries([...a, ...n].map((r) => [r.id, r]))));
  }, [tick]);

  // your local marks (applied / not interested) on top of the data, until the hourly search has them
  const m = useMemo(() => marks.all(), [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const opened = useMemo(() => marks.openedAll(), [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const jobs = useMemo(() => rawJobs && rawJobs
    .filter((r) => m[r.id]?.what !== "skipped" && r.user_status !== "hidden")
    .map((r) => ({ ...(queues[r.id] || {}), ...r,
      ...(m[r.id]?.answered && r.status === "needs_info" ? { status: "queued", needs_info: [] } : {}),
      ...(m[r.id]?.what === "applied" ? { user_status: "applied", marked_at: new Date(m[r.id].at).toISOString() } : {}) }))
    .sort((a, b) => (a.est - b.est) || (b.score || 0) - (a.score || 0)), [rawJobs, queues, m]);
  // changes not yet saved online (no internet, or sharing not switched on)
  const pending = STATIC ? Object.values(m).filter((x) => !x.sharedOk).length : 0;
  // everyone's marks (you, your helpers): fetched every 20 seconds and when you come back to the tab
  useEffect(() => {
    if (!STATIC || !rawJobs || !shared.on()) return;
    let stop = false;
    const codeToId = Object.fromEntries(rawJobs.map((r) => [r.id.slice(0, 6).toUpperCase(), r.id]));
    const tickSync = async () => {
      try {
        let pushed = false;
        for (const [id, x] of marks.unsynced())  // retry what didn't get online before
          if (await shared.push({ id, code: x.code, what: x.what, at: x.at })) {
            const n = marks.all();
            if (n[id] && n[id].at === x.at) { n[id].sharedOk = true; LS.set("is_marks", n); pushed = true; }
          }
        await profileSync.push();  // a profile change that didn't get online before
        const recs = await shared.pull();
        if (stop) return;
        if (recs) Pref.current.fromShared(profileSync.latest(recs));
        if ((recs && marks.merge(recs, codeToId)) || pushed) reload();
      } catch { /* offline: try again next time */ }
    };
    tickSync();
    const t = setInterval(tickSync, shared.canWrite() ? 20000 : 120000);  // without the key GitHub allows 60 reads an hour
    addEventListener("focus", tickSync);
    return () => { stop = true; clearInterval(t); removeEventListener("focus", tickSync); };
  }, [rawJobs]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = { ...useActions(toast, reload, P), open: setJob, find: (id) => (jobs || []).find((x) => x.id === id) };

  // Applications the Autofill extension saw you submit ("application submitted" on their page): marked applied
  // here automatically, so nobody has to press "I applied".
  useEffect(() => {
    if (!rawJobs) return;
    let stop = false;
    const check = async () => {
      const got = await askExt({ type: "applied-get" }, "applied-log");
      if (stop || !got || !got.items?.length) return;
      const done = [], names = [];
      for (const it of got.items) {
        const r = matchApplied(it, rawJobs);
        if (r) {
          if (r.user_status !== "applied" && m[r.id]?.what !== "applied") {
            if (STATIC) marks.set(r.id, "applied", r.code, { auto: true }, r);
            else await api.post(`/api/jobs/${r.id}/status`, { user_status: "applied" }).catch(() => {});
            names.push(`${r.title} at ${r.company}`);
          }
          done.push(it.key);
        } else if (Date.now() - it.at > 7 * 86400e3) done.push(it.key);  // a job InternSearch never listed
      }
      if (done.length) postExt({ type: "applied-ack", keys: done });
      if (names.length) { toast(`Marked as applied automatically: ${names.join(", ")}.`); reload(); }
    };
    check();
    const t = setInterval(check, 20000);
    addEventListener("focus", check);
    return () => { stop = true; clearInterval(t); removeEventListener("focus", check); };
  }, [rawJobs]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {  // PC app only: show when a search is running and refresh when it ends
    if (STATIC) return;
    let was = false;
    const t = setInterval(() => api.get("/api/search/status").then((s) => { if (was && !s.running) reload(); was = s.running; setRunning(s.running); }).catch(() => {}), 4000);
    return () => clearInterval(t);
  }, [reload]);
  const run = () => api.post("/api/search").then(() => { setRunning(true); toast("Searching now. This takes a few minutes."); }).catch((e) => toast(e.message));

  const count = (kinds) => (jobs || []).filter((r) => kinds.includes(r.kind) && stage(r, opened[r.id]) !== "applied").length;
  const NAV = [
    ["home", "Home"],
    ["browse", "Browse all"],
    ["internships", "Internships", count(["internship"])],
    ["jobs", "Fresher jobs", count(["fresher", "job"])],
    ["careers", "Careers pages", (jobs || []).filter((r) => fromCareers(r) && stage(r, opened[r.id]) !== "applied").length],
    ["applied", "Applied", (jobs || []).filter((r) => stage(r) === "applied").length],
    ["profile", "Profile"],
    ["autofill", "Autofill", P.ext ? null : "!"],
  ];

  return (
    <div className="min-h-screen px-0 py-0 md:px-6 md:py-6">
      <div className="mx-auto max-w-[1440px] overflow-hidden bg-white md:rounded-[32px] md:shadow-sm">
        <header className="flex flex-wrap items-center gap-3 bg-[#eef0f8] px-5 py-4 md:px-8">
          <button onClick={() => go("home")} className="mr-auto flex items-center gap-2.5 lg:mr-0 lg:w-48">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white"><Zap className="h-[18px] w-[18px]" /></div>
            <span className="text-xl font-semibold tracking-tight text-slate-800">InternSearch</span>
          </button>
          <nav className="scroll-thin order-3 flex w-full gap-1 overflow-x-auto lg:order-none lg:w-auto lg:flex-1 lg:justify-center">
            {NAV.map(([k, label, n]) => (
              <button key={k} onClick={() => go(k)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-4 py-2 text-[15px] transition ${page === k ? "border-slate-800 font-medium text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
                {label}
                {n != null && n !== 0 && <span className={`rounded-full px-1.5 text-xs font-semibold tabular-nums ${n === "!" ? "bg-amber-100 text-amber-700" : "bg-white text-slate-600"}`}>{n}</span>}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2 lg:w-48 lg:justify-end">
            {!STATIC && <button className="btn-icon !border-slate-300/80 !bg-transparent" title="Search for new jobs now" disabled={running} onClick={run}><RefreshCw className={`h-[18px] w-[18px] ${running ? "animate-spin" : ""}`} /></button>}
            {STATIC && <button className="btn-icon !border-slate-300/80 !bg-transparent" title="Lock" onClick={() => { localStorage.removeItem("is_key"); location.reload(); }}><Lock className="h-[18px] w-[18px]" /></button>}
          </div>
        </header>
        <StatusLine ov={ov} running={running} />
        <main className="min-h-[70vh] px-4 py-6 md:px-6">
          {page === "browse" && <JobBoard jobs={jobs} openJob={setJob} onRun={STATIC ? null : run} running={running} />}
          <div className="mx-auto max-w-4xl md:px-2">
            {page === "home" && <Home jobs={jobs} ov={ov} P={P} act={act} go={go} opened={opened} pending={pending} />}
            {page === "internships" && <JobList jobs={jobs} kinds={["internship"]} act={act} opened={opened} title="Internships"
              sub="Matched to your resume, best first. Fake, paid-to-join, old and far-away ones are already removed." />}
            {page === "jobs" && <JobList jobs={jobs} kinds={["fresher", "job"]} act={act} opened={opened} title="Fresher jobs"
              sub="Entry-level jobs that fit your resume. Internships come first on the Internships page." />}
            {page === "careers" && <Careers jobs={jobs} act={act} opened={opened} />}
            {page === "applied" && <Applied apps={apps} jobs={jobs} act={act} pending={pending} />}
            {page === "profile" && <Profile P={P} toast={toast} />}
            {page === "autofill" && <Autofill P={P} />}
          </div>
        </main>
      </div>
      {job && <Panel id={job} onClose={closeJob} act={act} P={P} opened={opened} />}
      <Toast msg={toastMsg} onDone={() => setToast(null)} />
    </div>
  );
}

export { fmtTime };
