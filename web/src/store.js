// Your profile edits, documents and what you did on this device. Kept in this browser (localStorage + IndexedDB),
// and copied into the InternSearch Autofill extension so it can fill application forms.

export const LS = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

// ---------------------------------------------------------------- files (IndexedDB)
const db = () => new Promise((res, rej) => {
  const r = indexedDB.open("internsearch", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("files", { keyPath: "id" });
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const tx = async (mode, fn) => {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction("files", mode);
    const q = fn(t.objectStore("files"));
    t.oncomplete = () => res(q && q.result);
    t.onerror = () => rej(t.error);
  });
};
export const files = {
  all: () => tx("readonly", (s) => s.getAll()).then((x) => x || []),
  put: (f) => tx("readwrite", (s) => s.put(f)),
  del: (id) => tx("readwrite", (s) => s.delete(id)),
};
export const toB64 = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(",")[1]);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(file);
});
export const b64Url = (f) => `data:${f.type || "application/pdf"};base64,${f.b64}`;

// ---------------------------------------------------------------- what you did (applied / not interested / opened)
// On the GitHub website these are kept here, and sent to the hourly search in one email when you press "Sync".
export const marks = {
  all: () => LS.get("is_marks", {}),
  set: (id, what, code) => {
    const m = marks.all();
    m[id] = { what, code, at: Date.now(), synced: false };
    LS.set("is_marks", m);
  },
  opened: (id) => {
    const m = LS.get("is_opened", {});
    m[id] = Date.now();
    LS.set("is_opened", m);
  },
  openedAll: () => LS.get("is_opened", {}),
};

// ---------------------------------------------------------------- the extension
export const extVersion = () => document.documentElement.dataset.internsearchExt || "";
export const postExt = (msg) => window.postMessage({ source: "internsearch", ...msg }, location.origin);
export const askExt = (msg, want, ms = 1500) => new Promise((res) => {
  if (!extVersion()) return res(null);
  const on = (e) => {
    if (e.source === window && e.data && e.data.source === "internsearch-ext" && e.data.type === want) {
      removeEventListener("message", on);
      res(e.data);
    }
  };
  addEventListener("message", on);
  postExt(msg);
  setTimeout(() => { removeEventListener("message", on); res(null); }, ms);
});

// ---------------------------------------------------------------- profile fields
export const SECTIONS = [
  ["About you", [
    ["full_name", "Full name"], ["first_name", "First name"], ["last_name", "Last name"],
    ["email", "Email"], ["phone_local", "Mobile number (10 digits)"], ["phone_code", "Country code"],
    ["dob", "Date of birth", "date"], ["gender", "Gender", ["", "Male", "Female", "Other", "Prefer not to say"]],
  ]],
  ["Address", [
    ["address", "Street address", "wide"], ["city", "City"], ["state", "State"], ["pincode", "PIN code"], ["country", "Country"],
  ]],
  ["Education", [
    ["college", "College / university", "wide"], ["degree", "Degree"], ["major", "Branch / major"],
    ["start_year", "Start year"], ["grad_year", "Graduation year"], ["cgpa", "CGPA (out of 10)"],
    ["hsc_percent", "12th (HSC) %"], ["sslc_percent", "10th (SSLC) %"],
  ]],
  ["Links", [["linkedin", "LinkedIn"], ["github", "GitHub"], ["portfolio", "Portfolio / website"]]],
  ["Job preferences", [
    ["expected_stipend", "Expected stipend (₹ per month)"], ["expected_ctc", "Expected salary (for jobs)"],
    ["available_from", "When can you start?"], ["duration", "Internship duration you can do"],
    ["notice_period", "Notice period"], ["experience_years", "Years of work experience"],
    ["current_title", "Current role"], ["relocate", "Willing to relocate?", ["Yes", "No"]],
    ["work_auth", "Allowed to work in India?", ["Yes", "No"]], ["sponsorship", "Need visa sponsorship?", ["No", "Yes"]],
    ["languages", "Languages you speak"], ["hear_about", "\"How did you hear about us?\" answer"],
  ]],
  ["Ready-made answers", [
    ["headline", "One-line headline", "area"], ["skills", "Skills", "area"],
    ["why_hire", "Default cover letter (used when a job has no tailored one)", "area"],
  ]],
];
export const IMPORTANT = ["full_name", "email", "phone_local", "city", "pincode", "dob", "gender", "college", "grad_year",
  "cgpa", "expected_stipend", "available_from", "duration", "linkedin"];
export const DOC_TAGS = ["Certificate", "Marksheet / transcript", "ID proof", "Portfolio", "Other"];
