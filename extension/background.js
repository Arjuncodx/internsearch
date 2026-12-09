// Remembers which tab you opened from InternSearch (so that tab fills itself) and relays messages between
// the frames of a tab (application forms are often inside an iframe).
const TTL = 2 * 3600e3;

async function tabs() {
  const { tabJobs = {} } = await chrome.storage.session.get("tabJobs");
  for (const [k, v] of Object.entries(tabJobs)) if (Date.now() - v.at > TTL) delete tabJobs[k];
  return tabJobs;
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const tabId = sender.tab && sender.tab.id;
  if (m.type === "expect") {
    chrome.storage.session.set({ expect: { job: m.job, tab: tabId, at: Date.now() } }).then(() => reply({ ok: true }));
    return true;
  } else if (m.type === "whoami") {
    tabs().then((t) => reply({ job: t[tabId] ? t[tabId].job : null }));
    return true;
  } else if (m.type === "fill-all" && tabId != null) {
    chrome.tabs.sendMessage(tabId, { type: "fill", manual: true });
  } else if (m.type === "frame-report" && tabId != null) {
    chrome.tabs.sendMessage(tabId, { ...m, type: "frame-report" }, { frameId: 0 }).catch(() => {});
  }
});

chrome.tabs.onCreated.addListener(async (tab) => {
  const { expect } = await chrome.storage.session.get("expect");
  if (!expect || Date.now() - expect.at > 20000) return;
  if (tab.openerTabId != null && expect.tab != null && tab.openerTabId !== expect.tab) return;
  const t = await tabs();
  t[tab.id] = { job: expect.job, at: Date.now() };
  await chrome.storage.session.set({ tabJobs: t, expect: null });
});

chrome.tabs.onRemoved.addListener(async (id) => {
  const t = await tabs();
  if (t[id]) { delete t[id]; chrome.storage.session.set({ tabJobs: t }); }
});
