"use strict";
// Permanent card link: https://dftar.github.io/r/#CODE (8 characters, no 0/O/1/I).
// SERVICE: the address of the form service (deploy/google/Code.gs, ends with /exec). Empty = the form is not open yet.
// The code and the form's answers go to this service only. Old printed cards keep working when it moves.
const SERVICE = "https://script.google.com/macros/s/AKfycbzIJL5Ui0G5bamF0fcAK1I-qs0S9CuG1tlDDUtIqN_hOXtK3ujTEtAaQe2MPTeg1TmAMg/exec";
const PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;
const WAIT = {unknown: "فورم التسجيل الأونلاين لسه مش متاح للمدرّس ده. اسأل المدرّس أو المساعد.",
  busy: "فيه ضغط دلوقتي. استنى دقيقة وجرّب تاني.", full: "الفورم مليان دلوقتي. كلّم المدرّس.",
  net: "مفيش اتصال بالفورم. اتأكد من النت وجرّب تاني.", bad: "حصلت مشكلة. جرّب تاني."};
const $ = id => document.getElementById(id);
let code = "", form = null, request = "", stopScan = () => {};

function make(tag, props, ...inside) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...inside);
  return node;
}
function caption(text, required) {
  return make("span", {className: "cap"}, text, required ? make("span", {className: "must", textContent: " *"}) : " (اختياري)");
}
// Arabic and Persian digits become 0-9, and the marks phones add between digits go away.
function latin(text) {
  return text.replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 0x6f0)
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
}
const tidy = {phone: text => latin(text).replace(/[\s().\u2010-\u2015-]/g, ""), number: text => latin(text).replace(/\s/g, ""), card: text => latin(text).replace(/\s/g, "")};
function hint(text) { return text ? make("small", {className: "hint", textContent: text}) : ""; }
function field(name, text, required, props, help) {
  return make("label", {}, caption(text, required), hint(help), make("input", Object.assign({name, required, maxLength: 150, autocomplete: "off"}, props)));
}
function select(name, text, required, options, help) {
  const box = make("select", {name, required}, make("option", {value: "", textContent: "اختار"}));
  for (const item of options) box.append(make("option", {value: item, textContent: item}));
  return make("label", {}, caption(text, required), hint(help), box);
}
function question(q) {
  const name = "q" + q.id;
  if (q.kind === "choice") return select(name, q.label, q.required, q.options, "اختار إجابة واحدة.");
  if (q.kind === "yesno") return select(name, q.label, q.required, ["أيوه", "لأ"], "اختار أيوه أو لأ.");
  const props = q.kind === "number" ? {inputMode: "numeric"} : q.kind === "phone" ? {inputMode: "tel", dir: "ltr"} : {};
  const digits = " الأرقام عربي أو إنجليزي.";
  const help = q.kind === "number" ? "اكتب رقم بس." + digits : q.kind === "phone" ? "رقم موبايل ١١ رقم ويبدأ بـ 01." + digits : "سؤال من المدرّس. اكتب إجابتك.";
  return field(name, q.label, q.required, props, help);
}

async function call(body) {
  const options = {credentials: "omit", redirect: "follow", referrerPolicy: "no-referrer"};
  // text/plain keeps this a simple request, which the service accepts from a page.
  if (body) Object.assign(options, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify(body)});
  try { return await (await fetch(body ? SERVICE : SERVICE + "?teacher=" + code, options)).json(); }
  catch (e) { return {ok: false, error: "net"}; }
}

// The camera only fills the card field; typing it stays possible. The picture never leaves the phone.
let decoder = null;
function loadDecoder() {
  decoder = decoder || new Promise((done, failed) => {
    const script = make("script", {src: "zxing-browser.min.js", onload: done,
      onerror: () => { decoder = null; script.remove(); failed(new Error("decoder")); }});
    document.head.append(script);
  });
  return decoder;
}
function cardScanner() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return "";
  const video = make("video", {hidden: true, muted: true, playsInline: true});
  const button = make("button", {type: "button", className: "scan", textContent: "صوّر باركود الكارت بالكاميرا"});
  const note = make("p", {textContent: "بدل ما تكتب الرقم. الكاميرا بتقرا الرقم بس، ومش بتحفظ صورة."});
  note.setAttribute("role", "status");
  let controls = null, turn = 0;
  const stop = () => {
    turn++;
    if (controls) controls.stop();
    controls = null; video.hidden = true; button.textContent = "صوّر باركود الكارت بالكاميرا";
  };
  stopScan = stop;
  button.addEventListener("click", async () => {
    if (!video.hidden) { stop(); note.textContent = "الكاميرا اتقفلت."; return; }
    const mine = ++turn;
    video.hidden = false; button.textContent = "اقفل الكاميرا"; note.textContent = "قرّب الباركود أو الـQR من الكاميرا…";
    try {
      await loadDecoder();
      if (mine !== turn) return;
      const started = await new window.ZXingBrowser.BrowserMultiFormatReader().decodeFromConstraints(
        {video: {facingMode: {ideal: "environment"}}}, video, scan => {
          if (!scan || mine !== turn) return;
          const text = scan.getText().trim();
          if (!text || text.length > 64 || text.includes("://")) { note.textContent = "ده مش كود الكارت. صوّر الباركود اللي جنب رقم الكارت."; return; }
          $("form").elements.card.value = text;
          stop();
          note.textContent = "اتكتب الرقم: " + text + ". اتأكد إنه زي المكتوب على الكارت.";
        });
      if (mine === turn) controls = started; else started.stop();
    } catch (e) {
      if (mine !== turn) return;
      stop();
      note.textContent = "الكاميرا مش شغالة. اسمح بالكاميرا من المتصفح، أو اكتب الرقم بإيدك.";
    }
  });
  return make("div", {className: "scanner"}, video, button, note);
}

function draw() {
  stopScan();
  const box = $("fields");
  const tel = {inputMode: "tel", dir: "ltr", placeholder: "01xxxxxxxxx"};
  box.replaceChildren(
    field("name", "اسم الطالب", true, {}, "الاسم ثلاثي أو رباعي، بالعربي أو بالإنجليزي."),
    field("phone", "موبايل الطالب", true, tel, "١١ رقم ويبدأ بـ 01. الأرقام عربي أو إنجليزي."),
    field("guardian", "موبايل ولي الأمر", true, tel, "رقم الأب أو الأم. المدرّس بيتواصل عليه بخصوص الحضور والدرجات."),
    field("guardian2", "موبايل ولي أمر تاني", false, tel, "رقم احتياطي لو الأول مردّش."),
    form.grades.length ? select("grade", "الصف الدراسي", true, form.grades, "اختار صفك السنة دي.")
      : field("grade", "الصف الدراسي", true, {maxLength: 100}, "مثال: الصف الأول الثانوي."),
    field("card", "رقم الكارت المطبوع", true, {dir: "ltr", maxLength: 64, autocapitalize: "characters"}, "الرقم المكتوب تحت الباركود على كارت الطالب."),
    cardScanner(), ...form.questions.map(question));
  request = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
  $("wait").hidden = true; $("done").hidden = true; $("form").hidden = false;
}

async function send(event) {
  event.preventDefault();
  const data = {op: "submit", id: request, code, answers: {}};
  const kinds = {phone: "phone", guardian: "phone", guardian2: "phone", card: "card"};
  for (const q of form.questions) kinds["q" + q.id] = q.kind;
  for (const [key, typed] of new FormData($("form"))) {
    const value = Object.hasOwn(tidy, kinds[key]) ? tidy[kinds[key]](typed) : typed;
    if (/^q[0-9]+$/.test(key)) data.answers[key.slice(1)] = value; else data[key] = value;
  }
  $("send").disabled = true; $("say").hidden = false; $("say").textContent = "بنبعت بياناتك…";
  const answer = await call(data);
  $("send").disabled = false;
  if (!answer.ok) { $("say").textContent = answer.say || WAIT[answer.error] || WAIT.bad; return; }
  stopScan(); $("say").hidden = true; $("form").hidden = true; $("done").hidden = false; window.scrollTo(0, 0);
}

// One quiet colour per teacher, always the same for the same code.
function identity(answer) {
  const name = answer && answer.teacher || "", about = answer && answer.subject || "";
  $("title").textContent = name ? "تسجيل طلاب " + name : "تسجيل الطلاب";
  $("subject").textContent = about; $("subject").hidden = !about;
  $("badge").textContent = name ? Array.from(name)[0] : "✎";
  document.title = $("title").textContent;
  document.body.dataset.tone = answer ? Array.from(code).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 6 : "";
}

async function show() {
  stopScan(); identity(null);
  try { code = decodeURIComponent(location.hash.slice(1)).trim().toUpperCase(); } catch (e) { code = ""; }
  const valid = PATTERN.test(code);
  $("bad").hidden = valid; $("ok").hidden = !valid; $("form").hidden = true; $("done").hidden = true; $("wait").hidden = false;
  $("code").textContent = valid ? code : "";
  if (!valid) return;
  if (!SERVICE) { $("wait").textContent = WAIT.unknown; return; }
  const asked = code;
  $("wait").textContent = "بنفتحلك الفورم…";
  const answer = await call();
  if (asked !== code) return;
  if (!answer.ok) { $("wait").textContent = WAIT[answer.error] || WAIT.bad; return; }
  form = answer;
  identity(answer);
  draw();
}

document.addEventListener("DOMContentLoaded", () => {
  $("form").addEventListener("submit", send);
  $("again").addEventListener("click", () => { $("form").reset(); draw(); });
  show();
});
window.addEventListener("hashchange", show);
window.addEventListener("pagehide", () => stopScan());
