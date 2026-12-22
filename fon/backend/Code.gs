/* ตรวจกระดาษคำตอบแบบฝน: ส่วนหลังบ้าน (Google Apps Script ผูกกับ Google Sheet แผ่นใหม่)
   แยกจากแอปกระดาษเขียวทั้งหมด ไม่ใช้ชีต PIN หรือลิงก์ร่วมกัน

   หน้าแอปอยู่บน GitHub Pages (โฟลเดอร์ fon) แล้วคุยกับสคริปต์นี้ผ่าน doPost

   ติดตั้ง
   1) เปิดชีตใหม่ > ส่วนขยาย > Apps Script  วางไฟล์นี้ทับ Code.gs > บันทึก
   2) กลับไปที่ชีต รีเฟรช > เมนู "ตรวจแบบฝน" > ตั้งรหัสครู (PIN) และกดอนุญาตสิทธิ์
   3) กลับมาที่ Apps Script > Deploy > New deployment > Web app
      Execute as: Me · Who has access: Anyone  แล้วคัดลอก Web app URL ไปใส่ในแอปพร้อม PIN

   แท็บที่สคริปต์สร้าง: "ชุดข้อสอบ" และ "คะแนน <วิชา> <ห้อง>" (เลขที่ · ชื่อ · คะแนน · คำตอบ) */
const TAB_EXAMS = 'ชุดข้อสอบ', LET = ['ก', 'ข', 'ค', 'ง', 'จ'];
const HEAD_EXAMS = ['รหัส', 'วิชา', 'ห้อง', 'จำนวนข้อ', 'ตัวเลือก', 'หลักเลขที่', 'แผ่นต่อ A4', 'คะแนนต่อข้อ', 'เฉลย', 'หัวกระดาษ', 'แท็บคะแนน', 'สร้างเมื่อ'];

function doGet() { return ContentService.createTextOutput('ตรวจแบบฝน: ส่วนหลังบ้านทำงานอยู่ คัดลอกลิงก์ของหน้านี้ไปใส่ในแอป'); }
function doPost(e) { return ContentService.createTextOutput(api_(e && e.postData && e.postData.contents || '')).setMimeType(ContentService.MimeType.JSON); }

/* ---------- PIN ---------- */
function onOpen() { SpreadsheetApp.getUi().createMenu('ตรวจแบบฝน').addItem('ตั้งรหัสครู (PIN)', 'setPinFromMenu').addToUi(); }
function setPinFromMenu() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('ตั้งรหัสครู', 'ใส่ PIN ใหม่ ตัวเลขหรือตัวอักษร 6–32 ตัว (ไม่ควรซ้ำกับรหัสอื่นที่ใช้)', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pin = r.getResponseText().trim();
  if (pin.length < 6 || pin.length > 32) { ui.alert('PIN ต้องยาว 6–32 ตัว ยังไม่ได้เปลี่ยน'); return; }
  const salt = Utilities.getUuid(); book_();
  PropertiesService.getScriptProperties().setProperties({ pinSalt: salt, pinHash: hash_(salt + pin) });
  CacheService.getScriptCache().removeAll(['pinFails', 'pinBad']);
  ui.alert('ตั้ง PIN แล้ว');
}
function hash_(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function err_(code, msg) { const e = new Error(msg); e.code = code; return e; }
function checkPin_(pin) {
  const p = PropertiesService.getScriptProperties(), salt = p.getProperty('pinSalt'), h = p.getProperty('pinHash');
  if (!salt || !h) throw err_('NO_PIN', 'ยังไม่ได้ตั้ง PIN: เปิดชีต > เมนู ตรวจแบบฝน > ตั้งรหัสครู');
  const c = CacheService.getScriptCache(), fails = Number(c.get('pinFails') || 0);
  if (fails >= 5) throw err_('LOCKED', 'ใส่ PIN ผิดหลายครั้ง ระบบล็อกไว้ 15 นาที');
  const got = hash_(salt + String(pin || ''));
  let diff = got.length ^ h.length;
  for (let i = 0; i < Math.min(got.length, h.length); i++) diff |= got.charCodeAt(i) ^ h.charCodeAt(i);
  if (!diff) return;
  /* PIN ผิดตัวเดิมที่เครื่องส่งซ้ำนับครั้งเดียว */
  const seen = String(c.get('pinBad') || '').split(' ');
  if (seen.indexOf(got) < 0) { c.put('pinFails', String(fails + 1), 900); c.put('pinBad', seen.concat(got).slice(-5).join(' '), 900); }
  throw err_('BAD_PIN', 'PIN ไม่ถูกต้อง');
}

/* ---------- ทางเข้าเดียวจากแอป ---------- */
const API_ = { init: init_, saveExam: saveExam_, setKey: setKey_, deleteExam: deleteExam_, results: results_, save: save_, remove: remove_ };
function api_(text) {
  try {
    if (String(text).length > 1000000) throw err_('BAD', 'ข้อมูลใหญ่เกินไป');
    const req = JSON.parse(text);
    if (!Object.prototype.hasOwnProperty.call(API_, req.fn)) throw err_('BAD', 'ไม่รู้จักคำสั่ง');
    const lock = LockService.getScriptLock(); lock.waitLock(25000);
    try { checkPin_(req.pin); const data = API_[req.fn](req.arg || {}); SpreadsheetApp.flush(); return JSON.stringify({ ok: true, data: data }); } finally { lock.releaseLock(); }
  } catch (e) { return JSON.stringify({ ok: false, code: e.code || 'ERR', error: e.code ? e.message : 'เกิดข้อผิดพลาดที่ชีต: ' + e.message }); }
}

/* ---------- ตรวจข้อมูลเข้า ---------- */
function txt_(v, max) { let s = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max); return /^[=+\-@']/.test(s) ? s.replace(/^[=+\-@']+/, '') : s; }
function int_(v, lo, hi) { const n = Number(v); if (!(n >= lo && n <= hi) || n % 1) throw err_('BAD', 'ข้อมูลไม่ถูกต้อง'); return n; }
function ans_(v, e) { const s = String(v || ''); if (s.length !== e.n || !new RegExp('^[0-' + (e.ch - 1) + '*-]+$').test(s)) throw err_('BAD', 'คำตอบไม่ตรงกับจำนวนข้อ'); return s; }
/* ในชีตเก็บเป็นตัวอักษรไทยให้อ่านได้: "กขค-ง*" */
const toThai_ = s => s.split('').map(c => /\d/.test(c) ? LET[c] : c).join('');
const toNum_ = s => String(s).split('').map(c => LET.indexOf(c) >= 0 ? LET.indexOf(c) : c === '*' ? '*' : '-').join('');
const score_ = (a, key, pts) => { let s = 0; for (let i = 0; i < key.length; i++) if (/\d/.test(key[i]) && a[i] === key[i]) s++; return Math.round(s * pts * 100) / 100; };

function book_() {
  const b = SpreadsheetApp.getActiveSpreadsheet(), p = PropertiesService.getScriptProperties();
  if (b) { if (p.getProperty('sheetId') !== b.getId()) p.setProperty('sheetId', b.getId()); return b; }
  const id = p.getProperty('sheetId'); if (id) return SpreadsheetApp.openById(id);
  throw err_('NO_PIN', 'หาชีตไม่เจอ: เปิดชีตแล้วตั้ง PIN จากเมนูอีกครั้ง');
}

/* ---------- ชุดข้อสอบ ---------- */
function exSheet_() {
  const b = book_(); let s = b.getSheetByName(TAB_EXAMS);
  if (!s) { s = b.insertSheet(TAB_EXAMS); s.getRange(1, 1, 1, HEAD_EXAMS.length).setValues([HEAD_EXAMS]).setFontWeight('bold'); s.setFrozenRows(1); }
  return s;
}
function exams_() {
  const s = exSheet_(), last = s.getLastRow(); if (last < 2) return [];
  return s.getRange(2, 1, last - 1, HEAD_EXAMS.length).getValues().map((r, i) => {
    let head = {}; try { head = JSON.parse(r[9]); } catch (e) { }
    return { row: i + 2, id: String(r[0]), subject: String(r[1]), room: String(r[2]), n: Number(r[3]), ch: Number(r[4]), digits: Number(r[5]), up: Number(r[6]), pts: Number(r[7]), key: toNum_(r[8]), head: head, tab: String(r[10]), created: String(r[11]) };
  }).filter(e => e.id);
}
function exam_(id) { const e = exams_().find(x => x.id === String(id)); if (!e) throw err_('GONE', 'ไม่พบชุดข้อสอบนี้ (อาจถูกลบไปแล้ว)'); return e; }
function rows_(e) {
  const s = book_().getSheetByName(e.tab); if (!s || s.getLastRow() < 2) return [];
  return s.getRange(2, 1, s.getLastRow() - 1, 4).getValues().map((r, i) => ({ row: i + 2, no: String(r[0]).trim(), name: String(r[1]), score: r[2], ans: (toNum_(r[3]) + '-'.repeat(e.n)).slice(0, e.n) })).filter(r => r.no);
}
function pub_(e) { const R = rows_(e), o = Object.assign({}, e, { count: R.length, avg: R.length ? Math.round(R.reduce((s, r) => s + (Number(r.score) || 0), 0) / R.length * 10) / 10 : null }); delete o.row; delete o.tab; return o; }
function init_() { return { exams: exams_().map(pub_), url: book_().getUrl() }; }
function saveExam_(x) {
  const subject = txt_(x.subject, 40), room = txt_(x.room, 30), up = Number(x.up) === 4 ? 4 : 8, h = x.head || {};
  const n = int_(x.n, 1, up === 4 ? 50 : 20), ch = int_(x.ch, 2, 5), digits = int_(x.digits, 1, 5), pts = Number(x.pts);
  if (!(pts > 0 && pts <= 100)) throw err_('BAD', 'คะแนนต่อข้อไม่ถูกต้อง');
  if (!subject) throw err_('BAD', 'ใส่ชื่อวิชาก่อน');
  const head = { title: txt_(h.title, 40) }; ['logo', 'subject', 'name', 'room', 'no', 'date', 'score', 'fill'].forEach(k => head[k] = !!h[k]);
  const s = exSheet_(), all = exams_(), old = x.id ? exam_(x.id) : null;
  const tab = ['คะแนน', subject, room].filter(Boolean).join(' ').replace(/[\[\]*\/\\?:]/g, '-').slice(0, 95);
  if (all.some(e => e.tab === tab && (!old || e.id !== old.id))) throw err_('DUP', 'มีชุดของวิชาและห้องนี้อยู่แล้ว');
  if (old && (old.n !== n || old.ch !== ch || old.digits !== digits) && rows_(old).length) throw err_('BAD', 'ชุดนี้มีผลตรวจแล้ว เปลี่ยนแบบกระดาษไม่ได้ ให้สร้างชุดใหม่');
  const b = book_();
  if (old && old.tab !== tab) { const t = b.getSheetByName(old.tab); if (t) { if (b.getSheetByName(tab)) throw err_('DUP', 'มีแท็บชื่อ "' + tab + '" อยู่แล้ว'); t.setName(tab); } }
  const key = old ? (old.key + '-'.repeat(n)).slice(0, n).split('').map(c => Number(c) >= ch ? '-' : c).join('') : '-'.repeat(n);
  const id = old ? old.id : Utilities.getUuid().replace(/-/g, '').slice(0, 16), row = old ? old.row : Math.max(2, s.getLastRow() + 1);
  s.getRange(row, 1, 1, HEAD_EXAMS.length).setNumberFormat('@').setValues([[id, subject, room, n, ch, digits, up, pts, toThai_(key), JSON.stringify(head), tab, old ? old.created : Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd')].map(String)]);
  const e = exam_(id); if (old && old.pts !== pts) rescore_(e);
  return pub_(e);
}
function rescore_(e) {
  const R = rows_(e), s = book_().getSheetByName(e.tab);
  R.forEach(r => { const v = score_(r.ans, e.key, e.pts); if (v !== r.score) s.getRange(r.row, 3).setValue(v); });
}
function setKey_(x) {
  const e = exam_(x.id); if (/\*/.test(x.key)) throw err_('BAD', 'เฉลยมีข้อที่ฝนเกินหนึ่งวง');
  e.key = ans_(x.key, e); exSheet_().getRange(e.row, 9).setNumberFormat('@').setValue(toThai_(e.key)); rescore_(e); return pub_(e);
}
function deleteExam_(x) {
  const e = exam_(x.id), t = book_().getSheetByName(e.tab); exSheet_().deleteRow(e.row);
  if (t) t.setName((e.tab + ' (ลบแล้ว ' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd-MM HH.mm.ss') + ')').slice(0, 99));
  return true;
}

/* ---------- ผลสอบ ---------- */
function results_(x) { const e = exam_(x.id); return { exam: pub_(e), rows: rows_(e).map(r => ({ no: r.no, name: r.name, score: r.score, ans: r.ans })) }; }
/* items: [{no, ans, over}]  over = คำตอบเดิมที่ครูเห็นแล้วและยอมให้ทับ  ถ้าในชีตเป็นอย่างอื่น จะไม่ทับและส่งของเดิมกลับไปให้เลือก */
function save_(x) {
  const e = exam_(x.id), b = book_(); if (!Array.isArray(x.items) || x.items.length > 200) throw err_('BAD', 'รายการไม่ถูกต้อง');
  let s = b.getSheetByName(e.tab);
  if (!s) {
    s = b.insertSheet(e.tab); s.getRange(1, 1, 1, 4).setValues([['เลขที่', 'ชื่อ', 'คะแนน', 'คำตอบ']]).setFontWeight('bold'); s.setFrozenRows(1);
    s.setColumnWidth(2, 200); s.setColumnWidth(4, 260);
  }
  const map = {}; rows_(e).forEach(r => map[r.no] = r); let last = Math.max(1, s.getLastRow());
  const out = x.items.map(it => {
    try {
      const no = String(it.no || '').trim(); if (!/^\d{1,5}$/.test(no) || !Number(no)) throw err_('BAD', 'เลขที่ใช้ไม่ได้');
      const w = String(Number(no)), a = ans_(it.ans, e), cur = map[w], sc = score_(a, e.key, e.pts);
      if (cur && cur.ans !== a && cur.ans !== it.over) return { ok: false, conflict: { ans: cur.ans, score: cur.score } };
      const row = cur ? cur.row : ++last;
      s.getRange(row, 4).setNumberFormat('@').setValue(toThai_(a)); s.getRange(row, 3).setValue(sc); s.getRange(row, 1).setValue(Number(w));
      map[w] = { row: row, no: w, ans: a, score: sc }; return { ok: true, score: sc };
    } catch (err) { if (!err.code) throw err; return { ok: false, error: err.message }; }
  });
  if (last > 2) s.getRange(2, 1, last - 1, 4).sort(1);
  return out;
}
function remove_(x) { const e = exam_(x.id), r = rows_(e).find(r => r.no === String(x.no)); if (r) book_().getSheetByName(e.tab).deleteRow(r.row); return true; }
