// The script the owner pastes into Google Apps Script. It runs inside their own Gmail, reads customer emails and sends them to the app.
// It never sends, changes or deletes an email. Plain functions, since it's read by a person before it's trusted.
export const gmailScript = (url, key) => `/* LW Orders: customer emails
   Every 10 minutes this sends LW Orders:
     1. emails you've given the "Live Enquiries" label
     2. emails to or from customers with an open quote or order,
        or one finished in the last month
   It only reads. It never sends, changes or deletes an email.
   The key below belongs to your app, so don't share this script. */
const APP = ${JSON.stringify(url)};
const KEY = ${JSON.stringify(key)};
const LABEL = "Live Enquiries";

// Press Run on this one, once
function setUp() {
  if (!GmailApp.getUserLabelByName(LABEL)) GmailApp.createLabel(LABEL);
  PropertiesService.getScriptProperties().deleteProperty("sent");
  checkMail();
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("checkMail").timeBased().everyMinutes(10).create();
  console.log("All done. LW Orders is connected, and you can close this page.");
}

function checkMail() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;   // the last check is still going
  try {
    const me = Session.getEffectiveUser().getEmail().toLowerCase();
    const mine = [me].concat(GmailApp.getAliases().map(function (a) { return a.toLowerCase(); }));
    const customers = send({ account: me, ask: true }).customers || [];
    const searches = ["label:" + LABEL.toLowerCase().replace(/ /g, "-") + " newer_than:30d"];
    for (let i = 0; i < customers.length; i += 20) {
      searches.push("{" + customers.slice(i, i + 20).map(function (a) { return "from:" + a + " to:" + a; }).join(" ") + "} newer_than:30d");
    }
    const store = PropertiesService.getScriptProperties();
    const before = JSON.parse(store.getProperty("sent") || "{}"), after = {};
    let batch = [];
    const flush = function () { if (batch.length) send({ account: me, messages: batch }); batch = []; };
    searches.forEach(function (q) {
      GmailApp.search(q, 0, 40).forEach(function (thread) {
        const id = thread.getId(), stamp = thread.getLastMessageDate().getTime().toString(36);
        if (after[id]) return;
        if (before[id] !== stamp) {
          const list = read(thread, id, mine);
          for (let i = 0; i < list.length; i++) { batch.push(list[i]); if (batch.length === 15) flush(); }
          flush();
        }
        after[id] = stamp;
      });
    });
    // Google limits how much this can remember, so only the newest are kept. Sending one twice does no harm
    const keep = Object.keys(after).sort(function (a, b) { return parseInt(after[b], 36) - parseInt(after[a], 36); }).slice(0, 220);
    store.setProperty("sent", JSON.stringify(keep.reduce(function (o, k) { o[k] = after[k]; return o; }, {})));
  } catch (e) {
    try { send({ error: String(e && e.message || e) }); } catch (_) {}
    throw e;
  } finally { lock.releaseLock(); }
}

function read(thread, id, mine) {
  const messages = thread.getMessages().filter(function (m) { return !m.isDraft() && !m.isInTrash(); });
  const isMe = function (p) { return mine.indexOf(p.email) >= 0; };
  // Website contact forms come from Shopify's address, with the customer's own as the one to reply to.
  // Gmail can lump several of those together, so each customer is given their own conversation
  const people = {};
  let main = null;
  messages.forEach(function (m) {
    const from = person(m.getFrom()), reply = person(m.getReplyTo());
    if (isMe(from) || !from.email) return;
    const form = reply.email && reply.email !== from.email && !isMe(reply);
    if (!main || form) {
      const who = form ? { email: reply.email, name: reply.name || (from.name || "").replace(/ \\(Shopify\\)$/, "") } : from;
      if (!people[who.email]) people[who.email] = { email: who.email, name: who.name, key: main ? m.getId() : id };
      if (!main) main = people[who.email];
    }
  });
  if (!main) messages.forEach(function (m) { const to = person(m.getTo()); if (!main && to.email && !isMe(to)) main = { email: to.email, name: to.name, key: id }; });
  if (!main) return [];
  return messages.slice(-30).map(function (m) {
    const from = person(m.getFrom()), me = isMe(from);
    const who = me ? people[person(m.getTo()).email] || main : people[person(m.getReplyTo()).email] || people[from.email] || main;
    return {
      id: m.getId(), thread: who.key, who: who.email, name: who.name, mine: me,
      subject: m.getSubject(), body: m.getPlainBody().slice(0, 20000), at: m.getDate().getTime(),
      files: m.getAttachments({ includeInlineImages: false }).map(function (a) { return a.getName(); })
    };
  });
}

// "Jo Smith" <jo@example.com> becomes a name and an address
function person(s) {
  s = String(s || "");
  const m = /([^\\s<>"',;]+@[^\\s<>"',;]+)>?/.exec(s.slice(Math.max(0, s.indexOf("<")))) || /([^\\s<>"',;]+@[^\\s<>"',;]+)/.exec(s);
  const name = s.indexOf("<") > 0 ? s.slice(0, s.indexOf("<")).replace(/"/g, "").trim() : "";
  return { email: m ? m[1].toLowerCase() : "", name: name };
}

function send(what) {
  const r = UrlFetchApp.fetch(APP, { method: "post", contentType: "application/json", headers: { Authorization: "Bearer " + KEY }, payload: JSON.stringify(what), muteHttpExceptions: true });
  let answer = {};
  try { answer = JSON.parse(r.getContentText()); } catch (_) {}
  if (r.getResponseCode() !== 200) throw new Error(answer.error || "LW Orders didn't answer (" + r.getResponseCode() + "). It'll try again in 10 minutes.");
  return answer;
}
`;
