import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, ArrowUpRight, Briefcase, Check, CheckCircle2, ChevronDown, Clock, Copy, ExternalLink, FileText,
  Lock, Mail, MapPin, MessageSquare, RefreshCw, Search, Send, Sparkles, X,
} from "lucide-react";

// ================================================================ data
// STATIC = the website built by GitHub (and shown by start.bat on localhost). All data comes from data.enc, unlocked
// in the browser with your password. It can't change anything itself: sending happens in Gmail, and answers /
// "I applied" / "skip" are short emails to yourself that the next hourly search reads.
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

// things you did on this website that the next hourly search hasn't picked up yet (static site only)
const DONE_KEY = "is_done";
const doneMap = () => {  // kept 3 hours: by then the hourly search has read your email and the data shows it
  const m = JSON.parse(localStorage.getItem(DONE_KEY) || "{}");
  return Object.fromEntries(Object.entries(m).filter(([, v]) => Date.now() - v.at < 3 * 3600e3));
};
const markDone = (id, what) => localStorage.setItem(DONE_KEY, JSON.stringify({ ...doneMap(), [id]: { what, at: Date.now() } }));
const mailto = (body) =>
  `mailto:${meta().report_to || ""}?subject=${encodeURIComponent("InternSearch update")}&body=${encodeURIComponent(body)}`;

// ================================================================ helpers
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "");
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" }) : "");
const ago = (iso) => {
  if (!iso) return "";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} hours ago`;
  return `${Math.round(m / 1440)} days ago`;
};
const hue = (s) => [...(s || "?")].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

// every job status in plain words
const STATUS = {
  approval: ["Ready to send", "bg-emerald-50 text-emerald-700"],
  ready: ["Sending", "bg-emerald-50 text-emerald-700"],
  needs_info: ["Needs your answer", "bg-amber-50 text-amber-800"],
  manual: ["Apply on their website", "bg-sky-50 text-sky-700"],
  queued: ["Application being written", "bg-slate-100 text-slate-600"],
  scored: ["Lower match", "bg-slate-100 text-slate-500"],
  sent: ["Applied", "bg-violet-50 text-violet-700"],
  replied: ["They replied", "bg-violet-50 text-violet-700"],
};

function Logo({ name }) {
  const h = hue(name);
  return (
    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-sm font-semibold"
      style={{ background: `hsl(${h} 70% 95%)`, color: `hsl(${h} 45% 35%)` }}>
      {(name || "?").replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "?"}
    </div>
  );
}

function Match({ v }) {
  if (v == null) return null;
  const c = v >= 80 ? "text-emerald-700" : v >= 65 ? "text-slate-800" : "text-slate-500";
  return <div className={`text-right ${c}`}><div className="text-lg font-semibold leading-none tabular-nums">{v}%</div><div className="mt-1 text-[11px] text-slate-500">match</div></div>;
}

function Tag({ s }) {
  const [label, cls] = STATUS[s] || [s, "bg-slate-100 text-slate-600"];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}

function CopyBtn({ text, label = "Copy" }) {
  const [ok, setOk] = useState(false);
  return (
    <button className="btn-ghost" onClick={() => { navigator.clipboard.writeText(text || ""); setOk(true); setTimeout(() => setOk(false), 1500); }}>
      {ok ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />} {ok ? "Copied" : label}
    </button>
  );
}

function Toast({ msg, onDone }) {
  useEffect(() => { if (msg) { const t = setTimeout(onDone, 6000); return () => clearTimeout(t); } }, [msg, onDone]);
  if (!msg) return null;
  return <div className="fade fixed bottom-6 left-1/2 z-50 w-[min(560px,92vw)] -translate-x-1/2 rounded-2xl bg-slate-900 px-5 py-3.5 text-sm leading-relaxed text-white shadow-lg">{msg.text}</div>;
}

function Loading() {
  return <div className="py-20 text-center text-sm text-slate-400">Loading…</div>;
}

function JobLine({ r }) {
  return (
    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
      <span className="font-medium text-slate-700">{r.company}</span>
      <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{r.work_mode === "remote" ? "Remote" : r.location || "Location not given"}</span>
      {r.pay && !/not (listed|mentioned)|unknown/i.test(r.pay) && <span>{r.pay}</span>}
    </div>
  );
}

// ================================================================ actions (same buttons work on the PC app and the GitHub site)
function useActions(toast, reload) {
  const viaEmail = (id, what, body, msg) => {
    markDone(id, what);
    location.href = mailto(body);
    toast(msg);
    reload();
  };
  return {
    skip: (r) => STATIC
      ? viaEmail(r.id, "skipped", `SKIP ${r.code}`, "An email to yourself has opened with \"SKIP\" in it. Press Send there. The job disappears from your list now.")
      : api.post(`/api/jobs/${r.id}/skip`).then(() => { toast("Skipped."); reload(); }),
    applied: (r) => STATIC
      ? viaEmail(r.id, "applied", `APPLIED ${r.code}`, "An email to yourself has opened. Press Send there so InternSearch records that you applied.")
      : api.post(`/api/jobs/${r.id}/status`, { user_status: "applied" }).then(() => { toast("Marked as applied."); reload(); }),
    answer: (r, answers) => {
      const filled = r.needs_info.map((q, i) => [q, i, (answers[i] || "").trim()]).filter(([, , v]) => v);
      if (!filled.length) return toast("Type an answer first.");
      if (STATIC) return viaEmail(r.id, "answered", filled.map(([, i, v]) => `${r.code}-${i + 1}: ${v}`).join("\n"),
        "An email to yourself has opened with your answers. Press Send there. Within an hour the application is rewritten and moves to \"Send applications\".");
      return api.post(`/api/jobs/${r.id}/answer`, { answers: Object.fromEntries(filled.map(([q, , v]) => [q, v])) })
        .then(() => { toast("Saved. The application is being rewritten with your answer."); reload(); });
    },
    send: (r) => {
      if (STATIC) {
        window.open(r.draft_url, "_blank");
        toast("Gmail opened your drafts. Open the email to " + r.contact_email + ", read it, and press Send. InternSearch notices within the hour.");
        return;
      }
      if (!confirm(`Send this application to ${r.contact_email} now?`)) return;
      api.post(`/api/jobs/${r.id}/approve`).then((x) => { toast(x.message || "Sending now."); reload(); }).catch((e) => toast(e.message));
    },
  };
}

// ================================================================ "To do" page
function HowItWorks() {
  const [hidden, setHidden] = useState(() => localStorage.getItem("is_howto") === "hide");
  if (hidden) return null;
  const steps = [
    [Search, "We search for you", "Every hour, new internships and jobs that fit your resume (paid or unpaid). Fake ones, ones that ask you for money, old and far-away ones are removed."],
    [FileText, "We write the application", "A short email from you, with your resume attached, for every good match."],
    [Send, "You check and send", "Nothing is ever sent without you. Your tasks are listed below."],
  ];
  return (
    <div className="mb-6 rounded-3xl bg-slate-900 p-6 text-white">
      <div className="mb-4 flex items-center justify-between">
        <div className="font-semibold">How InternSearch works</div>
        <button className="text-sm text-slate-300 hover:text-white" onClick={() => { localStorage.setItem("is_howto", "hide"); setHidden(true); }}>Got it, hide this</button>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {steps.map(([Icon, t, d], i) => (
          <div key={t} className="flex gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-sm font-semibold">{i + 1}</div>
            <div><div className="flex items-center gap-1.5 font-medium"><Icon className="h-4 w-4" />{t}</div><div className="mt-1 text-sm leading-relaxed text-slate-300">{d}</div></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Section({ n, title, count, what, children, empty }) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-baseline gap-3">
        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-900 text-sm font-semibold text-white">{n}</div>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title} <span className="font-normal text-slate-400">({count})</span></h2>
          <p className="text-sm text-slate-500">{what}</p>
        </div>
      </div>
      {count ? <div className="space-y-3">{children}</div> : <div className="rounded-2xl border border-dashed border-slate-200 px-5 py-4 text-sm text-slate-500">{empty}</div>}
    </section>
  );
}

function SendCard({ r, act, openJob }) {
  const [show, setShow] = useState(false);
  const p = r.pack || {};
  return (
    <div className="card p-5">
      <div className="flex items-start gap-4">
        <Logo name={r.company} />
        <div className="min-w-0 flex-1">
          <button onClick={() => openJob(r.id)} className="text-left text-[17px] font-semibold text-slate-900 hover:underline">{r.title}</button>
          <JobLine r={r} />
          {r.reason && <p className="mt-2 text-sm text-slate-600"><span className="font-medium text-slate-700">Why it fits you: </span>{r.reason}</p>}
        </div>
        <Match v={r.score} />
      </div>
      {show && (
        <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm">
          <div className="text-xs text-slate-500">To: <b>{r.contact_email}</b> · Attached: your resume</div>
          <div className="mt-2 font-medium">{p.subject}</div>
          <pre className="mt-2 whitespace-pre-wrap font-[inherit] leading-relaxed text-slate-700">{p.email}</pre>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {STATIC && !r.draft_url
          ? <span className="self-center text-sm text-slate-500">The Gmail draft is being made in the next hourly search.</span>
          : <button className="btn-primary" onClick={() => act.send(r)}><Send className="h-4 w-4" /> {STATIC ? "Open in Gmail to send" : "Send now"}</button>}
        <button className="btn-ghost" onClick={() => setShow(!show)}>{show ? "Hide email" : "Read the email"}</button>
        <button className="btn-ghost text-slate-500" onClick={() => act.skip(r)}>Not interested</button>
      </div>
    </div>
  );
}

function AnswerCard({ r, act, openJob }) {
  const [vals, setVals] = useState({});
  return (
    <div className="card p-5">
      <div className="flex items-start gap-4">
        <Logo name={r.company} />
        <div className="min-w-0 flex-1">
          <button onClick={() => openJob(r.id)} className="text-left text-[17px] font-semibold text-slate-900 hover:underline">{r.title}</button>
          <JobLine r={r} />
        </div>
        <Match v={r.score} />
      </div>
      <div className="mt-4 space-y-3">
        {r.needs_info.map((q, i) => (
          <label key={q} className="block">
            <span className="mb-1 block text-sm font-medium text-slate-800">They ask: <span className="capitalize">{q}</span></span>
            <input className="input" placeholder="Type your answer" value={vals[i] || ""} onChange={(e) => setVals({ ...vals, [i]: e.target.value })} />
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">Your answer is saved and reused for other applications that ask the same thing.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" onClick={() => act.answer(r, vals)}><Check className="h-4 w-4" /> Save answer</button>
        <button className="btn-ghost text-slate-500" onClick={() => act.skip(r)}>Not interested</button>
      </div>
    </div>
  );
}

function ApplyCard({ r, act, openJob }) {
  const note = r.pack?.cover_note;
  return (
    <div className="card p-5">
      <div className="flex items-start gap-4">
        <Logo name={r.company} />
        <div className="min-w-0 flex-1">
          <button onClick={() => openJob(r.id)} className="text-left text-[17px] font-semibold text-slate-900 hover:underline">{r.title}</button>
          <JobLine r={r} />
          {r.reason && <p className="mt-2 text-sm text-slate-600"><span className="font-medium text-slate-700">Why it fits you: </span>{r.reason}</p>}
        </div>
        <Match v={r.score} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <a className="btn-primary" href={r.url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /> Open application page</a>
        {note && <CopyBtn text={note} label="Copy cover letter" />}
        <button className="btn-ghost" onClick={() => act.applied(r)}><Check className="h-4 w-4" /> I've applied</button>
        <button className="btn-ghost text-slate-500" onClick={() => act.skip(r)}>Not interested</button>
      </div>
    </div>
  );
}

function Problems({ ov }) {
  const ev = ov?.events || [];
  const start = ev.findIndex((e) => e.text === "Hourly run started");  // events of the latest search only
  const errs = ev.slice(0, start === -1 ? ev.length : start + 1).filter((e) => e.kind === "error");
  if (!errs.length) return null;
  return (
    <div className="mb-6 rounded-3xl border border-rose-200 bg-rose-50 p-5">
      <div className="flex items-center gap-2 font-semibold text-rose-800"><AlertTriangle className="h-5 w-5" /> Something needs fixing</div>
      {[...new Set(errs.map((e) => e.text))].slice(0, 3).map((t) => <p key={t} className="mt-2 text-sm leading-relaxed text-rose-900">{t}</p>)}
    </div>
  );
}

function Todo({ q, ov, act, openJob }) {
  const [more, setMore] = useState(false);
  if (!q) return <Loading />;
  const send = q.approval, ans = q.needs_info, apply = q.manual;
  const total = send.length + ans.length + apply.length;
  return (
    <div className="fade">
      <HowItWorks />
      <Problems ov={ov} />
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{total ? `You have ${total} thing${total > 1 ? "s" : ""} to do` : "You're all caught up"}</h1>
        <p className="mt-1 text-slate-500">{total ? "Start from the top. Each card tells you exactly what to press." : "New jobs are searched every hour. Anything that needs you will appear here."}</p>
      </div>
      <Section n={1} title="Send applications" count={send.length}
        what={STATIC ? "The email is written and your resume is attached. It's waiting in your Gmail drafts: open it, read it, press Send."
          : "The email is written and your resume is attached. Read it, then press Send now."}
        empty="No applications waiting. When a good job with an email address is found, its application appears here.">
        {send.map((r) => <SendCard key={r.id} r={r} act={act} openJob={openJob} />)}
      </Section>
      <Section n={2} title="Answer questions" count={ans.length}
        what="These jobs ask something your resume doesn't say. Answer once and the application is finished for you."
        empty="No questions for you right now.">
        {ans.map((r) => <AnswerCard key={r.id} r={r} act={act} openJob={openJob} />)}
      </Section>
      <Section n={3} title="Apply on company websites" count={apply.length}
        what="These companies only accept applications on their own website. Open the page, paste the cover letter, upload your resume."
        empty="Nothing to apply for by hand right now.">
        {(more ? apply : apply.slice(0, 6)).map((r) => <ApplyCard key={r.id} r={r} act={act} openJob={openJob} />)}
        {apply.length > 6 && !more && <button className="btn-ghost w-full" onClick={() => setMore(true)}>Show all {apply.length}</button>}
      </Section>
    </div>
  );
}

// ================================================================ "All jobs" page
const SEG = (val, set, opts) => (
  <div className="inline-flex rounded-full bg-slate-100 p-1">
    {opts.map(([k, l]) => (
      <button key={k} onClick={() => set(k)} className={`rounded-full px-3.5 py-1.5 text-sm transition ${val === k ? "bg-white font-medium text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{l}</button>
    ))}
  </div>
);

function Jobs({ jobs, openJob }) {
  const [text, setText] = useState("");
  const [where, setWhere] = useState("all");
  const [min, setMin] = useState(0);
  const list = useMemo(() => (jobs || []).filter((r) =>
    (r.score ?? 0) >= min &&
    (where === "all" || (where === "remote" ? r.work_mode === "remote" : r.work_mode !== "remote")) &&
    (!text || `${r.title} ${r.company} ${r.location}`.toLowerCase().includes(text.toLowerCase()))), [jobs, text, where, min]);
  if (!jobs) return <Loading />;
  return (
    <div className="fade">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">All jobs found for you</h1>
      <p className="mt-1 text-slate-500">Every job that passed the checks, best match first. Click a job to see everything about it.</p>
      <div className="my-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input !rounded-full !py-2.5 !pl-10" placeholder="Search by role, company or city" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        {SEG(where, setWhere, [["all", "Anywhere"], ["remote", "Remote"], ["onsite", "In office"]])}
        {SEG(min, setMin, [[0, "Any match"], [70, "70%+"], [80, "80%+"]])}
      </div>
      <div className="mb-2 text-sm text-slate-500">{list.length} job{list.length === 1 ? "" : "s"}</div>
      {list.length ? (
        <div className="card divide-y divide-slate-100 overflow-hidden">
          {list.map((r) => (
            <button key={r.id} onClick={() => openJob(r.id)} className="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-slate-50">
              <Logo name={r.company} />
              <div className="min-w-0 flex-1">
                <div className="font-medium text-slate-900">{r.title}</div>
                <JobLine r={r} />
              </div>
              <div className="hidden sm:block"><Tag s={r.user_status === "applied" ? "sent" : r.status} /></div>
              <Match v={r.score} />
            </button>
          ))}
        </div>
      ) : <div className="card px-6 py-12 text-center text-slate-500">No jobs match these filters.</div>}
    </div>
  );
}

// ================================================================ "Applied" page
function Applied({ apps, jobs, openJob }) {
  if (!apps || !jobs) return <Loading />;
  const self = jobs.filter((r) => r.user_status === "applied" && !apps.some((a) => a.id === r.id));
  const reply = (k) => (!k ? ["No reply yet", "text-slate-500"] : k === "bounce" ? ["Email bounced", "text-rose-600"]
    : k === "rejection" ? ["Not selected", "text-slate-600"] : ["They replied: " + k, "font-medium text-emerald-700"]);
  const rows = [...apps.map((a) => ({ ...a, how: `Emailed ${a.to_addr}`, when: a.emailed_at })),
    ...self.map((r) => ({ ...r, how: "Applied on their website", when: r.packed_at }))];
  return (
    <div className="fade">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Applied</h1>
      <p className="mt-1 mb-5 text-slate-500">Every application you've sent, and whether the company has answered. Replies are checked every hour.</p>
      {rows.length ? (
        <div className="card divide-y divide-slate-100 overflow-hidden">
          {rows.map((r) => {
            const [label, cls] = reply(r.reply_kind);
            return (
              <button key={r.id} onClick={() => openJob(r.id)} className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-slate-50">
                <Logo name={r.company} />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-slate-900">{r.title}</div>
                  <div className="text-sm text-slate-500">{r.company} · {r.how}</div>
                </div>
                <div className="text-right text-sm"><div className={cls}>{label}</div><div className="text-xs text-slate-400">{fmtDate(r.when)}</div></div>
              </button>
            );
          })}
        </div>
      ) : <div className="card px-6 py-12 text-center text-slate-500">Nothing sent yet. Applications you send from "To do" appear here.</div>}
    </div>
  );
}

// ================================================================ "My profile" page
function Profile({ ov }) {
  const [d, setD] = useState(null), [ans, setAns] = useState({}), [prof, setProf] = useState(null), [st, setSt] = useState(null);
  useEffect(() => {
    api.get("/api/documents").then(setD).catch(() => {}); api.get("/api/answers").then(setAns).catch(() => {});
    api.get("/api/profile").then(setProf).catch(() => {}); api.get("/api/stats").then(setSt).catch(() => {});
  }, []);
  const today = (ov?.events || []).filter((e) => e.kind !== "run");
  return (
    <div className="fade space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My profile</h1>
        <p className="mt-1 text-slate-500">What InternSearch knows about you and uses in every application.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <div className="mb-1 flex items-center gap-2 font-semibold"><FileText className="h-5 w-5 text-slate-500" /> Resume</div>
          {d?.resume?.exists
            ? <p className="text-sm text-slate-600">Your resume is attached to every application as <b>Arjun_A_Resume.pdf</b> (updated {fmtDate(d.resume.modified)}).</p>
            : <p className="text-sm text-rose-700">No resume yet. Applications can't be sent without one.</p>}
          {STATIC && <p className="mt-3 text-sm text-slate-500">To change it: put the new PDF at <code className="text-xs">profile\resumes\resume_main.pdf</code> on your PC, then run <code className="text-xs">python -m hunter cloud-push</code>.</p>}
        </div>
        <div className="card p-6">
          <div className="mb-1 flex items-center gap-2 font-semibold"><MessageSquare className="h-5 w-5 text-slate-500" /> Your saved answers</div>
          <p className="mb-3 text-sm text-slate-500">Things not on your resume that you told us (stipend, start date…). Used only when a job asks.</p>
          {Object.keys(ans).length ? (
            <div className="space-y-1.5">{Object.entries(ans).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 rounded-xl bg-slate-50 px-3 py-2 text-sm"><span className="capitalize text-slate-600">{k}</span><span className="text-right font-medium text-slate-800">{v}</span></div>
            ))}</div>
          ) : <p className="text-sm text-slate-400">None yet. They're added when you answer a question in "To do".</p>}
        </div>
      </div>
      {prof && (
        <div className="card p-6">
          <div className="mb-1 flex items-center gap-2 font-semibold"><Sparkles className="h-5 w-5 text-slate-500" /> What we look for</div>
          <p className="text-sm leading-relaxed text-slate-600">Internships and fresher jobs in AI, machine learning, data science, software, web and robotics that match: <i>{prof.headline}</i></p>
          <p className="mt-2 text-sm leading-relaxed text-slate-600"><b>Where:</b> remote from anywhere, or in-office in Tamil Nadu, Karnataka, Kerala, Telangana, Andhra Pradesh and Puducherry.</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-600"><b>Removed automatically:</b> jobs that ask you to pay money, courses posing as internships, scams, senior roles, and posts older than 3 weeks.</p>
        </div>
      )}
      {st && (
        <div className="card p-6">
          <div className="mb-3 font-semibold">So far</div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[["Jobs checked", st.total_seen], ["Good matches", st.open], ["Removed", st.rejected], ["Applied", st.applied]].map(([k, v]) => (
              <div key={k}><div className="text-2xl font-semibold tabular-nums">{v}</div><div className="text-sm text-slate-500">{k}</div></div>
            ))}
          </div>
        </div>
      )}
      <div className="card p-6">
        <div className="mb-3 font-semibold">What happened today</div>
        {today.length ? (
          <ul className="space-y-2.5">{today.slice(0, 40).map((e, i) => (
            <li key={i} className="flex gap-3 text-sm"><span className="w-16 shrink-0 text-slate-400">{fmtTime(e.at)}</span><span className={e.kind === "error" ? "text-rose-700" : "text-slate-700"}>{e.text}</span></li>
          ))}</ul>
        ) : <p className="text-sm text-slate-400">Nothing yet today.</p>}
      </div>
    </div>
  );
}

// ================================================================ job details panel
function Panel({ id, onClose, act }) {
  const [r, setR] = useState(null);
  useEffect(() => { setR(null); api.get(`/api/jobs/${id}`).then(setR).catch(() => onClose()); }, [id, onClose]);
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  const p = r?.pack;
  const todo = r && {
    approval: ["Ready to send", "The email is written and your resume is attached.", <button key="a" className="btn-primary" onClick={() => act.send(r)}><Send className="h-4 w-4" /> {STATIC ? "Open in Gmail to send" : "Send now"}</button>],
    needs_info: ["Needs your answer", `They ask: ${(r.needs_info || []).join(", ")}. Answer it on the To do page.`, null],
    manual: ["Apply on their website", "This company only takes applications on its own page.", <a key="b" className="btn-primary" href={r.url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /> Open application page</a>],
    queued: ["Application being written", "It will be ready after the next hourly search.", null],
    scored: ["Lower match", "Not a strong enough match to prepare an application. You can still apply yourself.", null],
    sent: ["Applied", "You've applied. Replies show up on the Applied page.", null],
    replied: ["They replied", "Check your Gmail for their message.", null],
  }[r.status];
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30" onClick={onClose}>
      <div className="drawer scroll-thin h-full w-full max-w-2xl overflow-y-auto bg-white" onClick={(e) => e.stopPropagation()}>
        {!r ? <Loading /> : (
          <div className="p-6 md:p-8">
            <div className="mb-5 flex items-start gap-4">
              <Logo name={r.company} />
              <div className="min-w-0 flex-1"><h2 className="text-xl font-semibold text-slate-900">{r.title}</h2><JobLine r={r} /></div>
              <button onClick={onClose} className="btn-icon" title="Close"><X className="h-5 w-5" /></button>
            </div>

            {todo && (
              <div className="mb-6 rounded-2xl bg-slate-50 p-5">
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">What to do</div>
                <div className="font-semibold text-slate-900">{todo[0]}</div>
                <p className="mt-1 text-sm text-slate-600">{todo[1]}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {todo[2]}
                  <a className="btn-ghost" href={r.url} target="_blank" rel="noreferrer">See the job post <ArrowUpRight className="h-4 w-4" /></a>
                  {!["sent", "replied"].includes(r.status) && r.user_status !== "applied" && <button className="btn-ghost" onClick={() => act.applied(r)}>I've applied</button>}
                  {!["sent", "replied"].includes(r.status) && <button className="btn-ghost text-slate-500" onClick={() => { act.skip(r); onClose(); }}>Not interested</button>}
                </div>
              </div>
            )}

            <dl className="mb-6 grid grid-cols-[130px_1fr] gap-x-4 gap-y-3 text-sm">
              <dt className="text-slate-500">Match</dt><dd className="font-medium">{r.score ?? "–"}%</dd>
              <dt className="text-slate-500">Why it fits you</dt><dd>{r.reason || "–"}</dd>
              <dt className="text-slate-500">The work</dt><dd>{r.summary || "–"}</dd>
              <dt className="text-slate-500">Pay</dt><dd>{r.pay || "Not listed"}</dd>
              <dt className="text-slate-500">Posted</dt><dd>{r.posted || "–"} · found on {r.origin}</dd>
              <dt className="text-slate-500">Company email</dt><dd>{r.contact_email || "Not published"}</dd>
            </dl>

            {r.emails?.length > 0 && r.emails.map((e, i) => (
              <Block key={i} title={`Email you sent on ${fmtDate(e.sent_at)}`}><div className="mb-1 font-medium">{e.subject}</div><pre className="whitespace-pre-wrap font-[inherit] text-slate-700">{e.body}</pre></Block>
            ))}
            {r.replies?.length > 0 && <Block title="Their reply">{r.replies.map((x, i) => <p key={i}><b className="capitalize">{x.kind}</b>: {x.summary}</p>)}</Block>}
            {p && !r.emails?.length && r.contact_email && <Block title="The email we wrote for you" copy={`${p.subject}\n\n${p.email}`}><div className="mb-2 font-medium">{p.subject}</div><pre className="whitespace-pre-wrap font-[inherit] leading-relaxed text-slate-700">{p.email}</pre></Block>}
            {p?.cover_note && <Block title="Cover letter (for application forms)" copy={p.cover_note}><p className="leading-relaxed text-slate-700">{p.cover_note}</p></Block>}
            {p?.interview?.length > 0 && <Fold title="Interview questions to prepare">{p.interview.map((qa, i) => <div key={i} className="mb-3"><div className="font-medium">{qa.q}</div><p className="text-slate-600">{qa.a}</p></div>)}</Fold>}
            {p?.gaps?.length > 0 && <Fold title="Skills they want that your resume doesn't show">{p.gaps.join(", ")}</Fold>}
            <Fold title="Full job description"><pre className="whitespace-pre-wrap font-[inherit] leading-relaxed text-slate-700">{r.description || "–"}</pre></Fold>
          </div>
        )}
      </div>
    </div>
  );
}

function Block({ title, copy, children }) {
  return (
    <section className="mb-5">
      <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-900">{title}</h3>{copy && <CopyBtn text={copy} />}</div>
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
function StatusLine({ ov, running, onRun }) {
  const last = STATIC ? meta().generated_at : ov?.schedule?.last_run;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-sm md:px-8">
      <span className="inline-flex items-center gap-2 text-slate-700">
        <span className={`h-2 w-2 rounded-full ${running ? "animate-pulse bg-amber-500" : "bg-emerald-500"}`} />
        {running ? "Searching for jobs right now…" : <>Searches automatically every hour{last && <> · last search <b className="font-medium">{ago(last)}</b></>}</>}
      </span>
      <span className="inline-flex items-center gap-1.5 text-slate-500"><Lock className="h-3.5 w-3.5" /> Nothing is ever sent without you</span>
      {!STATIC && <button className="btn-ghost ml-auto !py-1.5" disabled={running} onClick={onRun}><RefreshCw className="h-4 w-4" /> Search now</button>}
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState(() => location.hash.slice(1) || "todo");
  const [job, setJob] = useState(null);
  const [ov, setOv] = useState(null);
  const [q, setQ] = useState(null);
  const [jobs, setJobs] = useState(null);
  const [apps, setApps] = useState(null);
  const [running, setRunning] = useState(false);
  const [toastMsg, setToast] = useState(null);
  const [tick, setTick] = useState(0);
  const toast = useCallback((m) => setToast({ text: m, t: Date.now() }), []);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const go = (p) => { setPage(p); location.hash = p; window.scrollTo(0, 0); };
  const closeJob = useCallback(() => setJob(null), []);
  const act = useActions(toast, reload);

  useEffect(() => {
    const done = STATIC ? doneMap() : {};
    const hide = (rows, whats) => rows.filter((r) => !whats.includes(done[r.id]?.what));
    Promise.all(["approval", "needs_info", "manual"].map((s) => api.get(`/api/queue/${s}`).catch(() => [])))
      .then(([a, n, m]) => setQ({
        approval: hide(a, ["skipped", "applied"]),
        needs_info: hide(n, ["skipped", "answered"]),
        manual: hide(m.filter((r) => r.user_status !== "applied"), ["skipped", "applied"]),
      }));
    api.get("/api/overview").then(setOv).catch(() => {});
    api.get("/api/jobs").then((rs) => setJobs(rs.map((r) => (done[r.id]?.what === "applied" ? { ...r, user_status: "applied" } : r)))).catch(() => setJobs([]));
    api.get("/api/applications").then(setApps).catch(() => setApps([]));
  }, [tick]);

  useEffect(() => {  // PC app only: show when a search is running and refresh when it ends
    if (STATIC) return;
    let was = false;
    const t = setInterval(() => api.get("/api/search/status").then((s) => { if (was && !s.running) reload(); was = s.running; setRunning(s.running); }).catch(() => {}), 4000);
    return () => clearInterval(t);
  }, [reload]);

  const run = () => api.post("/api/search").then(() => { setRunning(true); toast("Searching now. This takes a few minutes."); }).catch((e) => toast(e.message));
  const todoCount = q ? q.approval.length + q.needs_info.length + q.manual.length : 0;
  const NAV = [["todo", "To do", todoCount], ["jobs", "All jobs"], ["applied", "Applied"], ["profile", "Profile"]];

  return (
    <div className="min-h-screen px-0 py-0 md:px-6 md:py-6">
      <div className="mx-auto max-w-5xl overflow-hidden bg-white md:rounded-[28px] md:shadow-sm">
        <header className="flex flex-wrap items-center gap-3 px-5 pt-5 md:px-8">
          <button onClick={() => go("todo")} className="mr-4 flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-slate-900 text-white"><Briefcase className="h-5 w-5" /></div>
            <span className="text-lg font-semibold tracking-tight">InternSearch</span>
          </button>
          <nav className="order-3 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
            {NAV.map(([k, label, n]) => (
              <button key={k} onClick={() => go(k)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-[15px] transition ${page === k ? "bg-slate-900 font-medium text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>
                {label}{n > 0 && <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs font-semibold ${page === k ? "bg-white text-slate-900" : "bg-rose-500 text-white"}`}>{n}</span>}
              </button>
            ))}
          </nav>
          {STATIC && <button className="btn-ghost ml-auto !py-1.5" onClick={() => { localStorage.removeItem("is_key"); location.reload(); }}><Lock className="h-4 w-4" /> Lock</button>}
        </header>
        <div className="mt-4"><StatusLine ov={ov} running={running} onRun={run} /></div>
        <main className="min-h-[70vh] px-5 py-7 md:px-8">
          {page === "todo" && <Todo q={q} ov={ov} act={act} openJob={setJob} />}
          {page === "jobs" && <Jobs jobs={jobs} openJob={setJob} />}
          {page === "applied" && <Applied apps={apps} jobs={jobs} openJob={setJob} />}
          {page === "profile" && <Profile ov={ov} />}
        </main>
      </div>
      {job && <Panel id={job} onClose={closeJob} act={act} />}
      <Toast msg={toastMsg} onDone={() => setToast(null)} />
    </div>
  );
}
