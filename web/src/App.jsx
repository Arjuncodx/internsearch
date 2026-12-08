import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ArrowUpRight, Bell, Briefcase, Check, CheckCircle2, ChevronRight, CircleDashed, Clock, Copy,
  Download, FileText, Filter, FolderOpen, Globe, Hand, Heart, Inbox, LayoutDashboard, Loader2, Mail, MapPin, Pause,
  Pencil, Play, RefreshCw, Search, Send, Settings, ShieldCheck, SkipForward, Trash2, Upload, X,
} from "lucide-react";

// ---------------------------------------------------------------- api
const j = async (r) => {
  if (r.status === 401) { location.reload(); return new Promise(() => {}); }  // signed out: show the login page
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || data.message || `HTTP ${r.status}`);
  return data;
};
// STATIC: the GitHub Pages build. All data comes from data.enc (decrypted in the browser with your password);
// actions are done in Gmail (drafts) or by emailing yourself a short command the next hourly run reads.
export const STATIC = import.meta.env.VITE_STATIC === "1";
export const DATA = { pages: null };
const READ_ONLY = "This website is read-only. Use the Gmail buttons, or run InternSearch on your PC.";
const fromData = (u) => {
  const d = DATA.pages || {};
  if (u in d) return Promise.resolve(structuredClone(d[u]));
  if (u.startsWith("/api/overview")) return Promise.resolve(structuredClone(d["/api/overview"]));
  if (u.startsWith("/api/blocked")) return Promise.resolve(d["/api/blocked?limit=60"] || []);
  return Promise.reject(new Error("Not in this snapshot"));
};
const meta = () => (DATA.pages || {})._meta || {};
// mailto link for an email command: the next hourly run reads it (subject must contain InternSearch)
export const mailCmd = (body) =>
  `mailto:${meta().report_to || ""}?subject=${encodeURIComponent("InternSearch update")}&body=${encodeURIComponent(body)}`;
const api = STATIC ? {
  get: fromData,
  post: () => Promise.reject(new Error(READ_ONLY)),
  del: () => Promise.reject(new Error(READ_ONLY)),
  upload: () => Promise.reject(new Error(READ_ONLY)),
} : {
  get: (u) => fetch(u).then(j),
  post: (u, body) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }).then(j),
  del: (u) => fetch(u, { method: "DELETE" }).then(j),
  upload: (kind, file) => {
    const f = new FormData();
    f.append("kind", kind);
    f.append("file", file);
    return fetch("/api/documents/upload", { method: "POST", body: f }).then(j);
  },
};

// ---------------------------------------------------------------- helpers
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");
const fmtDay = (d) => (d ? new Date(d + "T00:00").toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) : "");
const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const ago = (iso) => {
  if (!iso) return "";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
};
const until = (iso) => {
  const m = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  return m <= 0 ? "due now" : m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h ${m % 60} min`;
};
const size = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const hue = (s) => [...(s || "?")].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

const STATUS = {
  ready: ["Approved, sending", "bg-brand-50 text-brand-600 ring-brand-100"],
  approval: ["Needs approval", "bg-amber-50 text-amber-700 ring-amber-200"],
  needs_info: ["Needs info", "bg-violet-50 text-violet-700 ring-violet-200"],
  manual: ["Apply yourself", "bg-slate-100 text-slate-700 ring-slate-200"],
  queued: ["Writing application", "bg-sky-50 text-sky-700 ring-sky-200"],
  scored: ["Lower match", "bg-slate-50 text-slate-500 ring-slate-200"],
  sent: ["Applied", "bg-emerald-50 text-emerald-700 ring-emerald-200"],
  replied: ["Replied", "bg-emerald-50 text-emerald-700 ring-emerald-200"],
};
const EVENT = {
  run: [RefreshCw, "text-slate-500 bg-slate-100"],
  found: [Search, "text-sky-600 bg-sky-50"],
  filtered: [ShieldCheck, "text-rose-600 bg-rose-50"],
  applied: [Send, "text-emerald-600 bg-emerald-50"],
  ready: [Send, "text-brand-500 bg-brand-50"],
  approval: [Hand, "text-amber-600 bg-amber-50"],
  needs_info: [AlertTriangle, "text-violet-600 bg-violet-50"],
  manual: [ArrowUpRight, "text-slate-600 bg-slate-100"],
  reply: [Inbox, "text-emerald-700 bg-emerald-50"],
  report: [Mail, "text-brand-500 bg-brand-50"],
  error: [AlertTriangle, "text-rose-600 bg-rose-50"],
};

function Logo({ name, size = 36, tile = false }) {
  const h = hue(name);
  return (
    <div className={`grid shrink-0 place-items-center font-semibold ${tile ? "rounded-2xl text-lg shadow-sm" : "rounded-xl text-sm"}`}
      style={{ width: size, height: size, background: tile ? "#fff" : `hsl(${h} 70% 95%)`, color: `hsl(${h} 50% 38%)` }}>
      {(name || "?").replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "?"}
    </div>
  );
}

function Score({ v }) {
  const c = v >= 80 ? "text-emerald-700 bg-emerald-50 ring-emerald-200" : v >= 65 ? "text-brand-600 bg-brand-50 ring-brand-100" : "text-slate-600 bg-slate-50 ring-slate-200";
  return <span className={`chip ${c} tabular-nums`}>{v ?? "–"}% match</span>;
}

function Status({ s }) {
  const [label, cls] = STATUS[s] || [s, "bg-slate-50 text-slate-600 ring-slate-200"];
  return <span className={`chip ${cls}`}>{label}</span>;
}

function Empty({ icon: Icon = Inbox, title, text }) {
  return (
    <div className="card grid place-items-center px-6 py-14 text-center">
      <Icon className="mb-3 h-8 w-8 text-slate-300" />
      <div className="font-medium text-slate-700">{title}</div>
      {text && <div className="mt-1 max-w-md text-sm text-slate-500">{text}</div>}
    </div>
  );
}

function PageHead({ title, sub, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

function CopyBtn({ text, label = "Copy" }) {
  const [ok, setOk] = useState(false);
  return (
    <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => { navigator.clipboard.writeText(text || ""); setOk(true); setTimeout(() => setOk(false), 1200); }}>
      {ok ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />} {ok ? "Copied" : label}
    </button>
  );
}

function Toast({ msg, onDone }) {
  useEffect(() => { if (msg) { const t = setTimeout(onDone, 3500); return () => clearTimeout(t); } }, [msg, onDone]);
  if (!msg) return null;
  return (
    <div className="fade fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg">{msg.text || msg}</div>
  );
}

// ---------------------------------------------------------------- run bar
function RunBar({ status, schedule, mode, onRun, onToggle }) {
  const running = status?.running;
  if (STATIC) {
    const m = meta();
    return (
      <div className="mb-5 flex flex-wrap items-center gap-4 rounded-3xl bg-[#f6f6fb] px-5 py-3">
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        <div className="text-sm text-slate-700">
          Searches every hour in the cloud. Updated <b className="font-medium">{ago(m.generated_at)}</b>.
          <span className="text-slate-400"> Nothing is sent by itself: emails wait in your Gmail Drafts.</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {m.repo && <a className="btn-ghost" href={`https://github.com/${m.repo}/actions/workflows/hourly.yml`} target="_blank" rel="noreferrer"><RefreshCw className="h-4 w-4" /> Search now</a>}
          <button className="btn-primary" onClick={() => { localStorage.removeItem("is_key"); location.reload(); }}>Lock</button>
        </div>
      </div>
    );
  }
  return (
    <div className="mb-5 flex flex-wrap items-center gap-4 rounded-3xl bg-[#f6f6fb] px-5 py-3">
      <div className="flex items-center gap-3">
        <span className={`relative flex h-2.5 w-2.5`}>
          {running && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-60" />}
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${running ? "bg-brand-500" : schedule?.enabled ? "bg-emerald-500" : "bg-slate-300"}`} />
        </span>
        <div className="text-sm">
          {running ? (
            <span className="font-medium text-slate-800">Running: {status.stage}…</span>
          ) : schedule?.enabled ? (
            <span className="text-slate-700">Automation on{mode === "live" ? ", every application waits for your approval" : ", sending is off"}. Runs every {schedule.every_minutes} min. Next run <b className="font-medium">{until(schedule.next_run)}</b>
              {schedule.last_run && <span className="text-slate-400"> · last {ago(schedule.last_run)}</span>}</span>
          ) : (
            <span className="text-slate-700">Automation paused. Nothing runs until you switch it on.</span>
          )}
        </div>
      </div>
      {running && (
        <div className="relative h-1 min-w-24 flex-1 overflow-hidden rounded bg-brand-50">
          <div className="indeterminate absolute h-full w-1/3 rounded bg-brand-500" />
        </div>
      )}
      <div className="ml-auto flex items-center gap-2">
        <button className="btn-ghost" onClick={onToggle}>
          {schedule?.enabled ? <><Pause className="h-4 w-4" /> Pause</> : <><Play className="h-4 w-4" /> Switch on</>}
        </button>
        <button className="btn-primary" disabled={running} onClick={onRun}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Run now
        </button>
      </div>
      {status?.error && <div className="w-full text-sm text-rose-600">Last run failed: {status.error}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- Today
function Stat({ label, value, sub, tone = "slate", onClick }) {
  const bg = { slate: "#e6e8ee", blue: "#d7e7fb", green: "#cdf3d5", amber: "#fbe9c9", violet: "#e4e0fb", rose: "#f5d2d2" };
  return (
    <button onClick={onClick} disabled={!onClick} style={{ background: bg[tone] }}
      className="flex flex-col items-start justify-start rounded-3xl px-5 py-4 text-left transition enabled:hover:brightness-[0.97]">
      <div className="text-[28px] font-semibold tabular-nums text-slate-900">{value ?? "–"}</div>
      <div className="mt-0.5 text-sm text-slate-700">{label}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </button>
  );
}

function Setup({ items }) {
  const missing = (items || []).filter((i) => !i.ok && !i.optional);
  if (!missing.length) return null;
  return (
    <div className="card mb-6 border-amber-200 bg-amber-50/40 p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-800">
        <AlertTriangle className="h-4 w-4" /> Finish setup to start applying automatically
      </div>
      <ul className="space-y-2">
        {items.map((i) => (
          <li key={i.key} className="flex gap-2.5 text-sm">
            {i.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
            <div>
              <span className={i.ok ? "text-slate-500" : "font-medium text-slate-800"}>{i.label}</span>
              {!i.ok && <div className="text-slate-600">{i.fix}</div>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Today({ go, openJob, status, refreshKey }) {
  const [day, setDay] = useState("");
  const [o, setO] = useState(null);
  useEffect(() => { api.get(`/api/overview${day ? `?day=${day}` : ""}`).then(setO).catch(() => {}); }, [day, refreshKey, status?.running]);
  if (!o) return <Loading />;
  const c = o.counts;
  const isToday = !day || day === o.days?.[0];
  return (
    <div className="fade">
      <PageHead title={isToday ? "Today" : fmtDay(o.day)} sub={`Daily summary of everything InternSearch did on ${fmtDay(o.day)}.`}>
        <select className="input !w-auto" value={day || o.day} onChange={(e) => setDay(e.target.value)}>
          {[o.day, ...(o.days || []).filter((d) => d !== o.day)].map((d) => <option key={d} value={d}>{fmtDay(d)}</option>)}
        </select>
      </PageHead>
      <Setup items={o.setup} />
      {c.approval > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-4 rounded-3xl bg-[#e4e0fb] px-6 py-5">
          <Hand className="h-6 w-6 text-brand-600" />
          <div className="flex-1">
            <div className="text-lg font-medium text-slate-900">{c.approval} application{c.approval > 1 ? "s are" : " is"} ready for your review</div>
            <div className="text-sm text-slate-600">Emails and details are filled in. Check each one and press Approve & send.</div>
          </div>
          <button className="btn-primary !px-6 !py-3" onClick={() => go("approvals")}>Review now</button>
        </div>
      )}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <Stat label="Listings checked" value={c.found} />
        <Stat label="Relevant to you" value={c.relevant} tone="blue" onClick={() => go("jobs")} />
        <Stat label="Fake / paid blocked" value={c.blocked} tone="rose" onClick={() => go("sources")} />
        <Stat label="Applied" value={c.applied} sub={`${c.total_applied} in total`} tone="green" onClick={() => go("applications")} />
        <Stat label="Need your approval" value={c.approval} tone="amber" onClick={() => go("approvals")} />
        <Stat label="Need information" value={c.needs_info} tone="violet" onClick={() => go("needs")} />
        <Stat label="Apply yourself" value={c.manual} onClick={() => go("manual")} />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-6 xl:col-span-3">
          <section>
            <h2 className="mb-2 text-sm font-semibold text-slate-700">Applications sent {isToday ? "today" : "this day"}</h2>
            {o.applied.length ? (
              <div className="card overflow-hidden">
                {o.applied.map((a) => (
                  <button key={a.id} onClick={() => openJob(a.id)} className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50">
                    <Logo name={a.company} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{a.title}</div>
                      <div className="truncate text-xs text-slate-500">{a.company} · {a.location || "location n/a"} · emailed {a.to_addr}</div>
                    </div>
                    <span className="text-xs text-slate-400">{fmtTime(a.emailed_at)}</span>
                    <ChevronRight className="h-4 w-4 text-slate-300" />
                  </button>
                ))}
              </div>
            ) : (
              <Empty icon={Send} title="Nothing sent yet" text={o.mode === "live" ? "Applications go out between the send-window hours, a few per hourly run." : "Automatic sending is off until setup is finished (see above)."} />
            )}
          </section>
          <section>
            <h2 className="mb-2 text-sm font-semibold text-slate-700">Best open matches</h2>
            {o.top.length ? (
              <div className="card overflow-hidden">
                {o.top.map((t) => (
                  <button key={t.id} onClick={() => openJob(t.id)} className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50">
                    <Logo name={t.company} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{t.title}</div>
                      <div className="truncate text-xs text-slate-500">{t.company} · {t.location || "n/a"} · {t.origin}</div>
                    </div>
                    <Status s={t.status} />
                    <Score v={t.score} />
                  </button>
                ))}
              </div>
            ) : <Empty icon={Briefcase} title="No matches yet" text="Press Run now, or wait for the next hourly run." />}
          </section>
        </div>
        <section className="xl:col-span-2">
          <h2 className="mb-2 text-sm font-semibold text-slate-700">Activity</h2>
          {o.events.length ? (
            <div className="card scroll-thin max-h-[640px] overflow-auto p-2">
              {o.events.map((e, i) => {
                const [Icon, cls] = EVENT[e.kind] || EVENT.run;
                return (
                  <div key={i} onClick={() => e.job_id && openJob(e.job_id)} className={`flex gap-3 rounded-lg px-2 py-2 ${e.job_id ? "cursor-pointer hover:bg-slate-50" : ""}`}>
                    <div className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${cls}`}><Icon className="h-3.5 w-3.5" /></div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-slate-700">{e.text}</div>
                      <div className="text-[11px] text-slate-400">{fmtTime(e.at)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <Empty icon={Clock} title="No activity on this day" />}
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Jobs (card grid + filters)
const PASTEL = ["#e4e0fb", "#d7e7fb", "#cdf3d5", "#f5d2d2", "#e6e8ee", "#fbe9c9"];
const REGION = { tamil_nadu: "Tamil Nadu", south_india: "Other South India", remote: "Remote", india: "Other India", unknown: "Not stated", abroad: "Abroad" };
const STATUS_FILTER = { ready: "Approved, sending", approval: "Needs approval", needs_info: "Needs info", manual: "Apply yourself", queued: "Writing application", scored: "Lower match" };

function payLabel(pay) {
  const p = (pay || "").trim();
  if (!p || /not listed|not stated|unknown/i.test(p)) return null;
  return p.length > 26 ? p.slice(0, 26) + "…" : p;
}

function CheckGroup({ title, options, value, onChange }) {
  const toggle = (k) => { const s = new Set(value); s.has(k) ? s.delete(k) : s.add(k); onChange(s); };
  return (
    <div className="mb-6">
      <div className="mb-3 text-[15px] font-medium text-slate-800">{title}</div>
      <div className="space-y-2.5">
        {Object.entries(options).map(([k, label]) => (
          <label key={k} className="flex cursor-pointer items-center gap-3 text-sm text-slate-700">
            <input type="checkbox" className="check" checked={value.has(k)} onChange={() => toggle(k)} />
            <span className="flex-1">{label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function JobCard({ r, i, onOpen, onSave }) {
  const pay = payLabel(r.pay);
  const action = {
    sent: ["Applied", null], replied: ["Replied", null], approval: ["Review & send", "open"],
    needs_info: ["Add details", "open"], ready: ["Sending…", "open"],
  }[r.status] || ["Apply now", "url"];
  const saved = r.user_status === "saved";
  return (
    <div className="fade flex flex-col rounded-3xl p-5" style={{ background: PASTEL[i % PASTEL.length] }}>
      <div className="mb-4 text-[22px] font-semibold tracking-tight text-slate-900">
        {pay ? <>{pay.replace(/\s*\/\s*month/i, "")}{/month/i.test(pay) && <span className="text-sm font-medium text-slate-700">/month</span>}</>
          : <>{r.score ?? "–"}%<span className="text-sm font-medium text-slate-700"> match</span></>}
      </div>
      <div className="mb-5 flex items-start gap-3">
        <button onClick={onOpen} className="min-w-0 flex-1 text-left">
          <div className="line-clamp-2 text-[17px] font-medium leading-snug text-slate-900 hover:underline">{r.title}</div>
          <div className="mt-1 truncate text-sm text-slate-600">{r.company}</div>
        </button>
        <Logo name={r.company} size={56} tile />
      </div>
      <div className="mb-5 space-y-2 text-sm text-slate-700">
        <div className="flex items-center gap-2.5"><MapPin className="h-4 w-4 shrink-0 text-slate-500" /><span className="truncate">{r.location || "Location not stated"}</span></div>
        <div className="flex items-center gap-2.5"><Clock className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="truncate">posted {r.posted}{r.applicants ? ` • ${r.applicants} applicants` : ""} • {r.origin}</span></div>
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        <span className="pill">{KIND_LABEL[r.kind] || "Job"}</span>
        <span className="pill capitalize">{r.work_mode || "onsite"}</span>
        {pay && <span className="pill">{r.score}% match</span>}
        {r.status !== "scored" && !["sent", "replied"].includes(r.status) && <span className="pill">{STATUS[r.status]?.[0] || r.status}</span>}
      </div>
      <div className="mt-auto flex gap-2.5">
        {action[1] === "url" ? (
          <a href={r.url} target="_blank" rel="noreferrer" className="btn-primary flex-1 !py-3">{action[0]}</a>
        ) : (
          <button onClick={action[1] ? onOpen : undefined} className={`btn-primary flex-1 !py-3 ${action[1] ? "" : "!bg-ink/80 cursor-default"}`}>
            {!action[1] && <Check className="h-4 w-4" />}{action[0]}</button>
        )}
        <button onClick={onSave} title={saved ? "Saved" : "Save"} className="btn-icon !h-12 !w-12 !border-slate-900/25 !bg-transparent hover:!bg-white/50">
          <Heart className={`h-5 w-5 ${saved ? "fill-ink text-ink" : "text-slate-800"}`} />
        </button>
      </div>
    </div>
  );
}

function PromoCard({ ov, onRun, running }) {
  const c = ov?.counts || {};
  return (
    <div className="relative flex flex-col overflow-hidden rounded-3xl p-6 text-white" style={{ background: "radial-gradient(120% 90% at 85% 15%, #8b5cf6 0%, #5b21b6 35%, #2a1063 70%), #2a1063" }}>
      <div className="pointer-events-none absolute -bottom-16 -left-10 h-56 w-72 rounded-full opacity-70 blur-3xl" style={{ background: "#ec4899" }} />
      <div className="relative">
        <div className="text-[32px] font-semibold leading-tight">Find your <span className="text-pink-300">dream job</span></div>
        <p className="mt-4 text-[17px] leading-snug text-white/90">
          Today: {c.found ?? 0} listings checked, {c.relevant ?? 0} relevant, {c.applied ?? 0} applications sent.
        </p>
        <p className="mt-2 text-sm text-white/70">{ov?.schedule?.enabled ? `Next automatic run ${until(ov.schedule.next_run)}.` : "Automation is paused."}</p>
      </div>
      <button onClick={onRun} disabled={running} className="relative mt-auto rounded-full bg-white py-3 text-sm font-medium text-slate-900 transition hover:bg-white/90 disabled:opacity-60">
        {running ? "Searching…" : "Search & apply now"}
      </button>
    </div>
  );
}

const KIND_LABEL = { internship: "Internship", fresher: "Fresher role", job: "Full-time" };

function Jobs({ openJob, refreshKey, ov, onRun, status, bump, toast }) {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  const empty = () => new Set();
  const [mode, setMode] = useState(empty), [kind, setKind] = useState(empty), [st, setSt] = useState(empty);
  const [reg, setReg] = useState(empty), [src, setSrc] = useState(empty), [saved, setSaved] = useState(false);
  const [min, setMin] = useState(60);
  useEffect(() => {
    const ids = new Set(STATIC ? JSON.parse(localStorage.getItem("is_saved") || "[]") : []);
    api.get("/api/jobs").then((rs) => setRows(rs.map((x) => (ids.has(x.id) ? { ...x, user_status: "saved" } : x)))).catch(() => setRows([]));
  }, [refreshKey]);
  const origins = useMemo(() => {
    const o = { alerts: "Job alerts (LinkedIn, Naukri…)" };
    [...new Set((rows || []).map((r) => r.origin))].sort().forEach((x) => { if (!x.endsWith(" alert")) o[x] = x; });
    return o;
  }, [rows]);
  const regionOf = (r) => (r.work_mode === "remote" ? "remote" : r.region === "tamil_nadu" ? "tamil_nadu" : r.region === "south_india" ? "south_india" : "other");
  const list = useMemo(() => (rows || []).filter((r) =>
    (r.score ?? 0) >= min &&
    (!saved || r.user_status === "saved") &&
    (!mode.size || mode.has(r.work_mode === "remote" ? "remote" : r.work_mode === "hybrid" ? "hybrid" : "onsite")) &&
    (!kind.size || kind.has(r.kind)) &&
    (!st.size || st.has(r.status)) &&
    (!reg.size || reg.has(regionOf(r))) &&
    (!src.size || [...src].some((s) => (s === "alerts" ? r.origin.endsWith(" alert") : r.origin === s))) &&
    (!q || `${r.title} ${r.company} ${r.location} ${r.summary}`.toLowerCase().includes(q.toLowerCase()))),
  [rows, q, mode, kind, st, reg, src, min, saved]);
  const reset = () => { setMode(empty()); setKind(empty()); setSt(empty()); setReg(empty()); setSrc(empty()); setMin(60); setSaved(false); setQ(""); };
  const chips = [
    ...[...mode].map((k) => [`mode:${k}`, { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" }[k], () => { const s = new Set(mode); s.delete(k); setMode(s); }]),
    ...[...kind].map((k) => [`kind:${k}`, KIND_LABEL[k], () => { const s = new Set(kind); s.delete(k); setKind(s); }]),
    ...[...reg].map((k) => [`reg:${k}`, REGION[k] || "Elsewhere", () => { const s = new Set(reg); s.delete(k); setReg(s); }]),
    ...[...st].map((k) => [`st:${k}`, STATUS_FILTER[k], () => { const s = new Set(st); s.delete(k); setSt(s); }]),
    ...[...src].map((k) => [`src:${k}`, origins[k] || k, () => { const s = new Set(src); s.delete(k); setSrc(s); }]),
    ...(saved ? [["saved", "Saved", () => setSaved(false)]] : []),
    ...(min !== 60 ? [["min", `${min}%+ match`, () => setMin(60)]] : []),
  ];
  const save = async (r) => {
    if (STATIC) {  // saved jobs are remembered in this browser
      const ids = new Set(JSON.parse(localStorage.getItem("is_saved") || "[]"));
      r.user_status === "saved" ? ids.delete(r.id) : ids.add(r.id);
      localStorage.setItem("is_saved", JSON.stringify([...ids]));
    } else await api.post(`/api/jobs/${r.id}/status`, { user_status: r.user_status === "saved" ? "" : "saved" });
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, user_status: r.user_status === "saved" ? "" : "saved" } : x)));
    toast(r.user_status === "saved" ? "Removed from saved" : "Saved");
  };
  if (!rows) return <Loading />;
  const cards = list.map((r, i) => <JobCard key={r.id} r={r} i={i} onOpen={() => openJob(r.id)} onSave={() => save(r)} />);
  cards.splice(Math.min(1, cards.length), 0, <PromoCard key="promo" ov={ov} onRun={onRun} running={status?.running} />);
  return (
    <div className="fade flex gap-5">
      <aside className="card hidden w-64 shrink-0 self-start p-5 lg:block">
        <div className="mb-6 flex items-center justify-between">
          <div className="text-xl font-medium">Filters</div>
          <button onClick={reset} className="text-sm text-brand-500 hover:underline">Reset all</button>
        </div>
        <CheckGroup title="Work style" options={{ remote: "Remote", hybrid: "Hybrid", onsite: "On-site" }} value={mode} onChange={setMode} />
        <CheckGroup title="Job type" options={KIND_LABEL} value={kind} onChange={setKind} />
        <CheckGroup title="Location" options={{ tamil_nadu: "Tamil Nadu", south_india: "Other South India", remote: "Remote / anywhere", other: "Location not stated" }} value={reg} onChange={setReg} />
        <div className="mb-6">
          <div className="mb-3 text-[15px] font-medium text-slate-800">Match score</div>
          <input type="range" min={0} max={95} step={5} value={min} onChange={(e) => setMin(+e.target.value)} className="w-full" />
          <div className="mt-2 flex gap-2">
            <div className="flex-1 rounded-2xl border border-slate-200 px-3 py-2 text-sm">{min}<span className="float-right text-slate-500">%</span></div>
            <div className="flex-1 rounded-2xl border border-slate-200 px-3 py-2 text-sm">100<span className="float-right text-slate-500">%</span></div>
          </div>
        </div>
        <CheckGroup title="Application" options={STATUS_FILTER} value={st} onChange={setSt} />
        <CheckGroup title="Source" options={origins} value={src} onChange={setSrc} />
        <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-700">
          <input type="checkbox" className="check" checked={saved} onChange={() => setSaved(!saved)} /> Saved only
        </label>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="btn-icon !h-12 !w-12"><Search className="h-5 w-5" /></div>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search role, company or place"
            className="min-w-48 flex-1 bg-transparent text-[22px] font-medium text-slate-900 outline-none placeholder:text-slate-400" />
          <div className="flex flex-wrap gap-2">
            {chips.map(([k, label, rm]) => (
              <span key={k} className="inline-flex items-center gap-2 rounded-full border border-slate-900/70 bg-white py-1.5 pl-4 pr-1.5 text-sm">
                {label}<button onClick={rm} className="grid h-5 w-5 place-items-center rounded-full bg-ink text-white"><X className="h-3 w-3" /></button></span>
            ))}
          </div>
        </div>
        <div className="mb-3 text-sm text-slate-500">{list.length} jobs</div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards}</div>
        {!list.length && <div className="mt-4"><Empty icon={Briefcase} title="No jobs match these filters" text="Clear some filters or lower the match score." /></div>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Applications
function Applications({ openJob, refreshKey }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { api.get("/api/applications").then(setRows).catch(() => setRows([])); }, [refreshKey]);
  if (!rows) return <Loading />;
  const byDay = rows.reduce((a, r) => ((a[r.day] = a[r.day] || []).push(r), a), {});
  return (
    <div className="fade">
      <PageHead title="Applications" sub={`Every application sent from your Gmail, with the email, the resume attached, and any reply. ${rows.length} in total.`} />
      {!rows.length && <Empty icon={Send} title="No applications sent yet" text="Strong matches with a published email are sent automatically each hour. The rest wait in Approvals, Needs info, or Apply yourself." />}
      {Object.entries(byDay).map(([d, list]) => (
        <section key={d} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold text-slate-700">{fmtDay(d)} <span className="font-normal text-slate-400">· {list.length}</span></h2>
          <div className="card overflow-hidden">
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-slate-50/60"><tr><th className="th">Company & role</th><th className="th hidden md:table-cell">Sent to</th>
                <th className="th hidden lg:table-cell">Subject</th><th className="th">Reply</th><th className="th text-right">Time</th></tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} onClick={() => openJob(r.id)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="td"><div className="flex items-center gap-3"><Logo name={r.company} size={32} /><div><div className="font-medium">{r.company}</div><div className="text-xs text-slate-500">{r.title}</div></div></div></td>
                    <td className="td hidden text-slate-600 md:table-cell">{r.to_addr}</td>
                    <td className="td hidden max-w-xs truncate text-slate-600 lg:table-cell">{r.subject}</td>
                    <td className="td">{r.reply_kind ? <span className="chip bg-emerald-50 text-emerald-700 ring-emerald-200 capitalize">{r.reply_kind}</span>
                      : <span className="text-xs text-slate-400">{r.followups ? "followed up" : "waiting"}</span>}</td>
                    <td className="td text-right text-xs text-slate-500">{fmtTime(r.emailed_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Approvals
function EmailEditor({ job, onSaved, toast }) {
  const p = job.pack || {};
  const [to, setTo] = useState(job.contact_email || "");
  const [subject, setSubject] = useState(p.subject || "");
  const [body, setBody] = useState(p.email || "");
  const [busy, setBusy] = useState(false);
  const dirty = to !== (job.contact_email || "") || subject !== p.subject || body !== p.email;
  const save = async () => {
    setBusy(true);
    try { await api.post(`/api/jobs/${job.id}/edit`, { to, subject, email: body }); toast("Saved"); onSaved?.(); }
    catch (e) { toast(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[64px_1fr] items-center gap-2 text-sm">
        <span className="text-slate-500">To</span><input className="input" value={to} onChange={(e) => setTo(e.target.value)} placeholder="hr@company.com" />
        <span className="text-slate-500">Subject</span><input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>
      <textarea className="input scroll-thin min-h-56 font-[inherit] leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Attachment: your resume (PDF)</span>
        {dirty && <button className="btn-ghost !py-1 text-xs" disabled={busy} onClick={save}><Pencil className="h-3.5 w-3.5" /> Save changes</button>}
      </div>
    </div>
  );
}

function Approvals({ openJob, toast, bump, refreshKey }) {
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api.get("/api/queue/approval").then(setRows).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load, refreshKey]);
  if (!rows) return <Loading />;
  const act = async (id, what) => {
    try {
      const r = await api.post(`/api/jobs/${id}/${what}`);
      toast(r.message || (what === "skip" ? "Skipped" : "Done"));
      load(); bump();
    } catch (e) { toast(e.message); }
  };
  return (
    <div className="fade">
      <PageHead title="Waiting for your approval" sub={STATIC
        ? "Every application is ready as a draft in your Gmail (email + resume attached). Open it, change anything you like, and press Send. Nothing goes out until you do. Delete the draft to skip it."
        : "Every application is prepared for you: the job, the email to the company and your resume. Nothing is sent until you press Approve & send. Edit anything first if you want."} />
      {!rows.length && <Empty icon={CheckCircle2} title="Nothing waiting for you" />}
      <div className="space-y-4">
        {rows.map((r) => (
          <div key={r.id} className="card p-5">
            <div className="mb-4 flex flex-wrap items-start gap-3">
              <Logo name={r.company} />
              <div className="min-w-0 flex-1">
                <button onClick={() => openJob(r.id)} className="font-medium hover:underline">{r.title}</button>
                <div className="text-sm text-slate-500">{r.company} · {r.location || "n/a"} · {r.origin}</div>
                {r.note && <div className="mt-1 text-xs text-amber-700">{r.note}</div>}
              </div>
              <Score v={r.score} />
            </div>
            {STATIC ? (
              <div className="rounded-2xl border border-slate-200 p-4 text-sm">
                <div className="mb-1 text-xs text-slate-500">To <b>{r.contact_email}</b> · attachment: your resume (PDF)</div>
                <div className="mb-2 font-medium">{r.pack?.subject}</div>
                <pre className="whitespace-pre-wrap font-[inherit] leading-relaxed text-slate-700">{r.pack?.email}</pre>
              </div>
            ) : <EmailEditor job={r} onSaved={load} toast={toast} />}
            <div className="mt-4 flex flex-wrap gap-2">
              {STATIC ? <>
                {r.draft_url
                  ? <a className="btn-primary" href={r.draft_url} target="_blank" rel="noreferrer"><Send className="h-4 w-4" /> Review & send in Gmail</a>
                  : <span className="text-sm text-slate-500">The Gmail draft is made in the next hourly run.</span>}
                <a className="btn-ghost" href={mailCmd(`SKIP ${r.code}`)}><SkipForward className="h-4 w-4" /> Skip</a>
              </> : <>
                <button className="btn-primary" onClick={() => act(r.id, "approve")}><Send className="h-4 w-4" /> Approve & send</button>
                <button className="btn-ghost" onClick={() => act(r.id, "skip")}><SkipForward className="h-4 w-4" /> Skip</button>
              </>}
              <a className="btn-ghost ml-auto" href={r.url} target="_blank" rel="noreferrer">Job post <ArrowUpRight className="h-4 w-4" /></a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Needs info
function NeedsInfo({ openJob, toast, bump, refreshKey }) {
  const [rows, setRows] = useState(null);
  const [vals, setVals] = useState({});
  const load = useCallback(() => api.get("/api/queue/needs_info").then(setRows).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load, refreshKey]);
  if (!rows) return <Loading />;
  const submit = async (r) => {
    if (STATIC) {  // email the answers to yourself; the next hourly run reads them and rewrites the application
      const lines = r.needs_info.map((q, i) => [i, vals[`${r.id}|${q}`] || ""]).filter(([, v]) => v.trim()).map(([i, v]) => `${r.code}-${i + 1}: ${v}`);
      if (!lines.length) return toast("Type at least one answer");
      location.href = mailCmd(lines.join("\n"));
      return;
    }
    const answers = Object.fromEntries(r.needs_info.map((q) => [q, vals[`${r.id}|${q}`] || ""]).filter(([, v]) => v.trim()));
    try { await api.post(`/api/jobs/${r.id}/answer`, { answers }); toast("Saved. The application is being rewritten with your answers."); load(); bump(); }
    catch (e) { toast(e.message); }
  };
  return (
    <div className="fade">
      <PageHead title="Needs information" sub="These postings ask for something your resume doesn't say. Answer once: answers are saved and reused for every later application." />
      {!rows.length && <Empty icon={CheckCircle2} title="Nothing missing right now" />}
      <div className="space-y-4">
        {rows.map((r) => (
          <div key={r.id} className="card p-5">
            <div className="mb-4 flex items-start gap-3">
              <Logo name={r.company} />
              <div className="flex-1"><button onClick={() => openJob(r.id)} className="font-medium hover:underline">{r.title}</button>
                <div className="text-sm text-slate-500">{r.company} · {r.location || "n/a"}</div></div>
              <Score v={r.score} />
            </div>
            <div className="space-y-3">
              {r.needs_info.map((q) => (
                <label key={q} className="block">
                  <span className="mb-1 block text-sm font-medium capitalize text-slate-700">{q}</span>
                  <input className="input" value={vals[`${r.id}|${q}`] || ""} onChange={(e) => setVals({ ...vals, [`${r.id}|${q}`]: e.target.value })} />
                </label>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button className="btn-primary" onClick={() => submit(r)}><Check className="h-4 w-4" /> {STATIC ? "Send answers (email to yourself)" : "Save answers"}</button>
              {STATIC ? <a className="btn-ghost" href={mailCmd(`SKIP ${r.code}`)}><SkipForward className="h-4 w-4" /> Skip job</a>
                : <button className="btn-ghost" onClick={() => api.post(`/api/jobs/${r.id}/skip`).then(() => { load(); bump(); })}><SkipForward className="h-4 w-4" /> Skip job</button>}
              <a className="btn-ghost ml-auto" href={r.url} target="_blank" rel="noreferrer">Job post <ArrowUpRight className="h-4 w-4" /></a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Apply yourself
function Manual({ openJob, toast, bump, refreshKey }) {
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api.get("/api/queue/manual").then(setRows).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load, refreshKey]);
  if (!rows) return <Loading />;
  const mark = async (id, st) => { await api.post(`/api/jobs/${id}/status`, { user_status: st }); toast(st === "applied" ? "Marked as applied" : "Hidden"); load(); bump(); };
  const list = rows.filter((r) => r.user_status !== "applied");
  return (
    <div className="fade">
      <PageHead title="Apply yourself" sub="Good matches where the company publishes no email: they only take applications on their own page or portal. A cover note is ready to paste." />
      {!list.length && <Empty icon={CheckCircle2} title="Nothing here right now" />}
      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((r) => (
          <div key={r.id} className="card flex flex-col p-5">
            <div className="mb-3 flex items-start gap-3">
              <Logo name={r.company} />
              <div className="min-w-0 flex-1"><button onClick={() => openJob(r.id)} className="text-left font-medium hover:underline">{r.title}</button>
                <div className="text-sm text-slate-500">{r.company} · {r.location || "n/a"} · {r.origin}</div></div>
              <Score v={r.score} />
            </div>
            {r.pack?.cover_note && <p className="mb-3 flex-1 rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{r.pack.cover_note}</p>}
            <div className="flex flex-wrap gap-2">
              <a className="btn-primary" href={r.url} target="_blank" rel="noreferrer">Open & apply <ArrowUpRight className="h-4 w-4" /></a>
              {r.pack?.cover_note && <CopyBtn text={r.pack.cover_note} label="Copy cover note" />}
              {STATIC ? <>
                <a className="btn-ghost" href={mailCmd(`APPLIED ${r.code}`)}><Check className="h-4 w-4" /> I applied</a>
                <a className="btn-ghost" href={mailCmd(`SKIP ${r.code}`)}><X className="h-4 w-4" /> Hide</a>
              </> : <>
                <button className="btn-ghost" onClick={() => mark(r.id, "applied")}><Check className="h-4 w-4" /> I applied</button>
                <button className="btn-ghost" onClick={() => mark(r.id, "hidden")}><X className="h-4 w-4" /> Hide</button>
              </>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Documents
function Documents({ toast, refreshKey }) {
  const [d, setD] = useState(null);
  const [answers, setAnswers] = useState({});
  const [newQ, setNewQ] = useState({ k: "", v: "" });
  const resumeRef = useRef(), docRef = useRef();
  const load = useCallback(() => { api.get("/api/documents").then(setD); api.get("/api/answers").then(setAnswers); }, []);
  useEffect(() => { load(); }, [load, refreshKey]);
  if (!d) return <Loading />;
  const up = async (kind, f) => { if (!f) return; try { await api.upload(kind, f); toast(kind === "resume" ? "Resume uploaded. It's attached to every application from now on." : "Uploaded"); load(); } catch (e) { toast(e.message); } };
  const fileLink = (p) => `/api/documents/file?path=${encodeURIComponent(p)}`;
  return (
    <div className="fade">
      <PageHead title="Documents" sub={STATIC ? "Your private library. Stored encrypted with your password; nobody else can read it." : "Your private library. Everything here stays on this computer (the vault folder is never uploaded to GitHub)."} />
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-1 flex items-center gap-2 font-medium"><FileText className="h-4 w-4 text-brand-500" /> Resume</div>
          <p className="mb-4 text-sm text-slate-500">Attached to every application as <i>Arjun_A_Resume.pdf</i>.</p>
          {d.resume.exists ? (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm">
              <FileText className="h-5 w-5 text-rose-500" /><div className="flex-1"><div className="font-medium">resume_main.pdf</div><div className="text-xs text-slate-500">updated {fmtDateTime(d.resume.modified)}</div></div>
              {!STATIC && <a className="btn-ghost !py-1 text-xs" href="/api/resume" target="_blank" rel="noreferrer">View</a>}
            </div>
          ) : <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50/50 p-3 text-sm text-amber-800">No resume yet. Nothing can be sent until you upload one.</div>}
          <input ref={resumeRef} type="file" accept="application/pdf" hidden onChange={(e) => up("resume", e.target.files[0])} />
          {STATIC ? <p className="mt-3 text-xs text-slate-500">To change it, put the new PDF in profile/resumes on your PC and run <code>python -m hunter cloud-push</code>.</p> : <button className="btn-primary mt-3" onClick={() => resumeRef.current.click()}><Upload className="h-4 w-4" /> {d.resume.exists ? "Replace resume" : "Upload resume (PDF)"}</button>}
        </div>
        <div className="card p-5">
          <div className="mb-1 flex items-center gap-2 font-medium"><FolderOpen className="h-4 w-4 text-brand-500" /> Other documents</div>
          <p className="mb-3 text-sm text-slate-500">Certificates, mark sheets, ID copies, portfolio: kept here for when a company asks.</p>
          <div className="scroll-thin max-h-52 space-y-1 overflow-auto">
            {d.documents.length ? d.documents.map((f) => (
              <div key={f.path} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                <FileText className="h-4 w-4 text-slate-400" /><span className="flex-1 truncate">{f.path.replace("vault/documents/", "")}</span>
                <span className="text-xs text-slate-400">{size(f.size)}</span>
                {!STATIC && <a href={fileLink(f.path)} className="text-slate-400 hover:text-slate-700"><Download className="h-4 w-4" /></a>}
                {!STATIC && <button onClick={() => api.del(fileLink(f.path)).then(load)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>}
              </div>
            )) : <div className="text-sm text-slate-400">No documents yet.</div>}
          </div>
          <input ref={docRef} type="file" hidden onChange={(e) => up("document", e.target.files[0])} />
          {!STATIC && <button className="btn-ghost mt-3" onClick={() => docRef.current.click()}><Upload className="h-4 w-4" /> Upload document</button>}
        </div>
      </div>

      <div className="card mb-6 p-5">
        <div className="mb-1 font-medium">Saved answers</div>
        <p className="mb-3 text-sm text-slate-500">Facts not on your resume (expected stipend, earliest start date, notice period…). Applications may use these, never anything else.</p>
        <div className="space-y-1.5">
          {Object.entries(answers).map(([k, v]) => (
            <div key={k} className="grid grid-cols-[minmax(120px,220px)_1fr] gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm"><span className="font-medium capitalize text-slate-700">{k}</span><span className="text-slate-600">{v}</span></div>
          ))}
        </div>
        {!STATIC && <div className="mt-3 flex flex-wrap gap-2">
          <input className="input !w-56" placeholder="e.g. earliest start date" value={newQ.k} onChange={(e) => setNewQ({ ...newQ, k: e.target.value })} />
          <input className="input flex-1" placeholder="your answer" value={newQ.v} onChange={(e) => setNewQ({ ...newQ, v: e.target.value })} />
          <button className="btn-ghost" disabled={!newQ.k || !newQ.v} onClick={() => api.post("/api/answers", { [newQ.k]: newQ.v }).then((a) => { setAnswers(a); setNewQ({ k: "", v: "" }); })}>Add</button>
        </div>}
      </div>

      <h2 className="mb-2 text-sm font-semibold text-slate-700">Application folders <span className="font-normal text-slate-400">· one per application: the exact email, the job post, and the resume that was attached</span></h2>
      {d.applications.length ? (
        <div className="card overflow-hidden">
          {d.applications.map((a) => (
            <details key={a.day + a.folder} className="border-b border-slate-100 last:border-0">
              <summary className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm hover:bg-slate-50">
                <FolderOpen className="h-4 w-4 text-amber-500" /><span className="flex-1 font-medium">{a.folder.replace("__", " · ").replaceAll("-", " ")}</span>
                <span className="text-xs text-slate-400">{fmtDay(a.day)}</span>
              </summary>
              <div className="space-y-1 px-11 pb-3">
                {a.files.map((f) => (
                  <a key={f.path} href={fileLink(f.path)} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-brand-600 hover:underline">
                    <FileText className="h-3.5 w-3.5" />{f.name}<span className="text-xs text-slate-400">{size(f.size)}</span></a>
                ))}
              </div>
            </details>
          ))}
        </div>
      ) : <Empty icon={FolderOpen} title="No application folders yet" text="A folder is created for every application that is sent." />}
    </div>
  );
}

// ---------------------------------------------------------------- Sources & filters
function Sources({ refreshKey }) {
  const [src, setSrc] = useState([]), [st, setSt] = useState(null), [blk, setBlk] = useState([]), [prof, setProf] = useState(null);
  useEffect(() => {
    api.get("/api/sources").then(setSrc); api.get("/api/stats").then(setSt); api.get("/api/blocked?limit=60").then(setBlk); api.get("/api/profile").then(setProf);
  }, [refreshKey]);
  if (!st || !prof) return <Loading />;
  return (
    <div className="fade">
      <PageHead title="Sources & rules" sub="Where jobs come from, what gets filtered out, and the rules applications follow." />
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-3 font-medium">Rules</div>
          <ul className="space-y-2 text-sm text-slate-600">
            <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />On-site and hybrid: South India only (Tamil Nadu, Karnataka, Kerala, Telangana, Andhra Pradesh, Puducherry). Remote: any location, unless it's limited to residents of another country.</li>
            <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />Dropped: any listing that asks you to pay (registration/training/kit fees), courses dressed up as internships, scam signs, unpaid roles, CGPA cut-offs above yours, 3+ years experience. A company caught charging fees is blocked completely.</li>
            <li className="flex gap-2"><Hand className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />Nothing is sent automatically. Every {prof.min_score}%+ match gets a ready email and waits in Approvals; it is sent from {prof.send_from} only when you press Approve & send (max {prof.caps.daily_cap} per day). One application per company per 30 days. Missing information is asked of you, never invented.</li>
            <li className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />Reports go to {prof.report_to}: after each run that sent something or needs you, plus a daily summary at 21:00.</li>
          </ul>
        </div>
        <div className="card p-5">
          <div className="mb-3 font-medium">Why listings were filtered out <span className="text-sm font-normal text-slate-400">· {st.rejected} of {st.total_seen}</span></div>
          <div className="space-y-2">
            {Object.entries(st.reject_reasons).map(([k, v]) => (
              <div key={k} className="text-sm">
                <div className="mb-1 flex justify-between"><span className="capitalize text-slate-600">{k}</span><span className="tabular-nums text-slate-500">{v}</span></div>
                <div className="h-1.5 rounded bg-slate-100"><div className="h-1.5 rounded bg-slate-400" style={{ width: `${(100 * v) / Math.max(1, st.rejected)}%` }} /></div>
              </div>
            ))}
            {!Object.keys(st.reject_reasons).length && <div className="text-sm text-slate-400">Nothing filtered yet.</div>}
          </div>
        </div>
      </div>
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 font-medium">Sources checked every hour</div>
          {src.map((s) => (
            <div key={s.name} className="flex gap-3 border-b border-slate-100 px-4 py-2.5 text-sm last:border-0">
              <Globe className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><div className="flex-1"><div className="font-medium">{s.name}</div><div className="text-slate-500">{s.what}</div></div>
              <span className="chip h-fit bg-slate-50 text-slate-500 ring-slate-200">{s.how}</span>
            </div>
          ))}
        </div>
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 font-medium">Jobs found per source</div>
          <table className="w-full"><thead className="bg-slate-50/60"><tr><th className="th">Source</th><th className="th text-right">Seen</th><th className="th text-right">Relevant</th></tr></thead>
            <tbody>{st.sources.map((s) => <tr key={s.name} className="border-t border-slate-100"><td className="td">{s.name}</td><td className="td text-right tabular-nums">{s.seen}</td><td className="td text-right tabular-nums">{s.relevant}</td></tr>)}</tbody></table>
          {!st.sources.length && <div className="p-4 text-sm text-slate-400">No runs yet.</div>}
        </div>
      </div>
      <h2 className="mb-2 text-sm font-semibold text-slate-700">Recently blocked as fake / paid</h2>
      {blk.length ? (
        <div className="card overflow-hidden">
          {blk.map((b) => (
            <div key={b.id} className="flex items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-sm last:border-0">
              <ShieldCheck className="h-4 w-4 text-rose-500" /><div className="min-w-0 flex-1"><span className="font-medium">{b.company}</span> <span className="text-slate-500">· {b.title}</span></div>
              <span className="max-w-xs truncate text-xs text-rose-600">{b.note}</span>
            </div>
          ))}
        </div>
      ) : <Empty icon={ShieldCheck} title="Nothing blocked yet" />}
    </div>
  );
}

// ---------------------------------------------------------------- job drawer
function Drawer({ id, onClose, toast, bump }) {
  const [j, setJ] = useState(null);
  useEffect(() => { setJ(null); api.get(`/api/jobs/${id}`).then(setJ).catch(() => onClose()); }, [id, onClose]);
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const p = j?.pack;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/20" onClick={onClose}>
      <div className="drawer scroll-thin h-full w-full max-w-2xl overflow-auto bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        {!j ? <Loading /> : (
          <div className="p-6">
            <div className="mb-5 flex items-start gap-3">
              <Logo name={j.company} size={44} />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold leading-tight">{j.title}</h2>
                <div className="text-sm text-slate-500">{j.company}</div>
              </div>
              <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="mb-5 flex flex-wrap gap-2"><Score v={j.score} /><Status s={j.status} />
              <span className="chip bg-slate-50 text-slate-600 ring-slate-200"><MapPin className="h-3 w-3" />{j.location || "n/a"} · {j.work_mode}</span>
              <span className="chip bg-slate-50 text-slate-600 ring-slate-200">{j.origin}</span>
              <span className="chip bg-slate-50 text-slate-600 ring-slate-200">posted {j.posted}</span></div>
            <dl className="mb-5 grid grid-cols-[120px_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-slate-500">Why it matches</dt><dd>{j.reason || "–"}</dd>
              <dt className="text-slate-500">What you'd do</dt><dd>{j.summary || "–"}</dd>
              <dt className="text-slate-500">Pay</dt><dd>{j.pay || "not listed"}</dd>
              <dt className="text-slate-500">Interview</dt><dd>{j.rounds || "not listed"}</dd>
              <dt className="text-slate-500">Contact</dt><dd>{j.contact_email || "no published email"}</dd>
              {j.note && <><dt className="text-slate-500">Note</dt><dd className="text-amber-700">{j.note}</dd></>}
            </dl>
            <div className="mb-6 flex flex-wrap gap-2">
              <a className="btn-primary" href={j.url} target="_blank" rel="noreferrer">Open job post <ArrowUpRight className="h-4 w-4" /></a>
              {STATIC ? <>
                {j.status === "approval" && j.draft_url && <a className="btn-ghost" href={j.draft_url} target="_blank" rel="noreferrer"><Send className="h-4 w-4" /> Review & send in Gmail</a>}
                {!["sent", "replied"].includes(j.status) && <a className="btn-ghost" href={mailCmd(`APPLIED ${j.code}`)}><Check className="h-4 w-4" /> I applied myself</a>}
                {!["sent", "replied"].includes(j.status) && <a className="btn-danger" href={mailCmd(`SKIP ${j.code}`)}><X className="h-4 w-4" /> Not interested</a>}
              </> : <>
              {j.status === "approval" && <button className="btn-ghost" onClick={() => api.post(`/api/jobs/${j.id}/approve`).then((r) => { toast(r.message); bump(); onClose(); }).catch((e) => toast(e.message))}><Send className="h-4 w-4" /> Approve & send</button>}
              {!["sent", "replied"].includes(j.status) && <button className="btn-ghost" onClick={() => api.post(`/api/jobs/${j.id}/status`, { user_status: "applied" }).then(() => { toast("Marked as applied"); bump(); })}><Check className="h-4 w-4" /> I applied myself</button>}
              {!["sent", "replied"].includes(j.status) && <button className="btn-danger" onClick={() => api.post(`/api/jobs/${j.id}/skip`).then(() => { bump(); onClose(); })}><X className="h-4 w-4" /> Not interested</button>}
              </>}
            </div>

            {j.emails?.length > 0 && (
              <section className="mb-6">
                <h3 className="mb-2 text-sm font-semibold">Sent</h3>
                {j.emails.map((e, i) => (
                  <div key={i} className="mb-2 rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="mb-2 text-xs text-slate-500">{e.kind === "followup" ? "Follow-up" : "Application"} to <b>{e.to_addr}</b> · {fmtDateTime(e.sent_at)}</div>
                    <div className="mb-1 font-medium">{e.subject}</div>
                    <pre className="whitespace-pre-wrap font-[inherit] text-slate-700">{e.body}</pre>
                  </div>
                ))}
                {j.vault_dir && <div className="text-xs text-slate-500">Saved in <code>{j.vault_dir}</code> (Documents → Application folders)</div>}
              </section>
            )}
            {j.replies?.length > 0 && (
              <section className="mb-6"><h3 className="mb-2 text-sm font-semibold">Replies</h3>
                {j.replies.map((r, i) => <div key={i} className="mb-2 rounded-lg bg-emerald-50 p-3 text-sm"><b className="capitalize">{r.kind}</b>: {r.summary} <span className="text-xs text-slate-500">({r.from_addr}, {fmtDateTime(r.received_at)})</span></div>)}
              </section>
            )}
            {p && !j.emails?.length && (
              <section className="mb-6">
                <h3 className="mb-2 flex items-center justify-between text-sm font-semibold">Application email <CopyBtn text={`${p.subject}\n\n${p.email}`} /></h3>
                <div className="rounded-lg border border-slate-200 p-3 text-sm"><div className="mb-2 font-medium">{p.subject}</div><pre className="whitespace-pre-wrap font-[inherit] text-slate-700">{p.email}</pre></div>
              </section>
            )}
            {p?.cover_note && (
              <section className="mb-6"><h3 className="mb-2 flex items-center justify-between text-sm font-semibold">Cover note for portals <CopyBtn text={p.cover_note} /></h3>
                <p className="rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{p.cover_note}</p></section>
            )}
            {p?.interview?.length > 0 && (
              <section className="mb-6"><h3 className="mb-2 text-sm font-semibold">Interview prep</h3>
                {p.interview.map((qa, i) => <details key={i} className="mb-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm"><summary className="cursor-pointer font-medium">{qa.q}</summary><p className="mt-2 text-slate-600">{qa.a}</p></details>)}
              </section>
            )}
            {p?.gaps?.length > 0 && <section className="mb-6"><h3 className="mb-2 text-sm font-semibold">Skills they ask for that your resume doesn't show</h3>
              <div className="flex flex-wrap gap-1.5">{p.gaps.map((g) => <span key={g} className="chip bg-amber-50 text-amber-700 ring-amber-200">{g}</span>)}</div></section>}
            <section><h3 className="mb-2 text-sm font-semibold">Job description</h3>
              <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-[inherit] text-sm leading-relaxed text-slate-700">{j.description || "–"}</pre></section>
          </div>
        )}
      </div>
    </div>
  );
}

function Loading() {
  return <div className="grid place-items-center py-24 text-slate-400"><Loader2 className="h-6 w-6 animate-spin" /></div>;
}

// ---------------------------------------------------------------- shell
const NAV = [
  ["today", "Today"], ["jobs", "Jobs"], ["applications", "Applications"], ["approvals", "Approvals", "approval"],
  ["needs", "Needs info", "needs_info"], ["manual", "Apply yourself", "manual"], ["documents", "Documents"], ["sources", "Sources"],
];

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" fill="none">
      <path d="M26 9.5A12 12 0 1 0 27.5 21" stroke="#7468ee" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M21 12a6.5 6.5 0 1 0 1.2 7" stroke="#a39bf6" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function App() {
  const [page, setPage] = useState(() => location.hash.slice(1) || "today");
  const [job, setJob] = useState(null);
  const [status, setStatus] = useState(null);
  const [ov, setOv] = useState(null);
  const [toastMsg, setToast] = useState(null);
  const [refreshKey, setKey] = useState(0);
  const bump = useCallback(() => setKey((k) => k + 1), []);
  const toast = useCallback((m) => setToast({ text: m, t: Date.now() }), []);
  const go = (p) => { setPage(p); location.hash = p; window.scrollTo(0, 0); };
  const wasRunning = useRef(false);

  useEffect(() => {
    const tick = () => {
      api.get("/api/search/status").then((s) => {
        setStatus(s);
        if (wasRunning.current && !s.running) bump();
        wasRunning.current = s.running;
      }).catch(() => {});
      api.get("/api/overview").then(setOv).catch(() => {});
    };
    tick();
    const t = setInterval(tick, 5000);
    return () => clearInterval(t);
  }, [bump]);

  const run = () => api.post("/api/search").then(() => toast("Search started")).catch((e) => toast(e.message));
  const toggle = () => api.post("/api/schedule", { enabled: !ov?.schedule?.enabled }).then(() => api.get("/api/overview").then(setOv));
  const counts = ov?.counts || {};
  const waiting = (counts.approval || 0) + (counts.needs_info || 0);
  const P = { openJob: setJob, toast, bump, refreshKey, go, status, ov, onRun: run };

  return (
    <div className="px-3 py-4 md:px-6 md:py-8">
      <div className="mx-auto max-w-[1440px] overflow-hidden rounded-[28px] bg-white shadow-sm">
        <header className="flex items-center gap-4 bg-[#f1f1fa] px-5 py-4 md:px-7">
          <button onClick={() => go("today")} className="flex items-center gap-2.5">
            <BrandMark /><span className="text-lg font-medium tracking-tight text-slate-800">InternSearch</span>
          </button>
          <nav className="scroll-thin mx-auto flex items-center gap-1 overflow-x-auto">
            {NAV.map(([key, label, badge]) => (
              <button key={key} onClick={() => go(key)}
                className={`relative whitespace-nowrap rounded-full px-4 py-2 text-[15px] transition ${page === key ? "border border-slate-800 text-slate-900" : "border border-transparent text-slate-700 hover:text-slate-950"}`}>
                {label}
                {badge && counts[badge] > 0 && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2.5">
            <button onClick={() => go("sources")} title="Sources & rules" className="btn-icon !border-slate-300 !bg-transparent"><Settings className="h-5 w-5" /></button>
            <button onClick={() => go(counts.approval ? "approvals" : "needs")} title={`${waiting} waiting for you`} className="btn-icon relative !border-slate-300 !bg-transparent">
              <Bell className="h-5 w-5" />{waiting > 0 && <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-rose-500" />}
            </button>
            <button onClick={() => go("documents")} title="Your documents" className="grid h-10 w-10 place-items-center rounded-full bg-brand-500 text-sm font-semibold text-white">AA</button>
          </div>
        </header>

        <main className="min-h-[80vh] px-4 py-5 md:px-6">
          <RunBar status={status} schedule={ov?.schedule} mode={ov?.mode} onRun={run} onToggle={toggle} />
          {page === "today" && <Today {...P} />}
          {page === "jobs" && <Jobs {...P} />}
          {page === "applications" && <Applications {...P} />}
          {page === "approvals" && <Approvals {...P} />}
          {page === "needs" && <NeedsInfo {...P} />}
          {page === "manual" && <Manual {...P} />}
          {page === "documents" && <Documents {...P} />}
          {page === "sources" && <Sources {...P} />}
        </main>
      </div>
      {job && <Drawer id={job} onClose={() => setJob(null)} toast={toast} bump={bump} />}
      <Toast msg={toastMsg} onDone={() => setToast(null)} />
    </div>
  );
}
