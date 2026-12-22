/* ตรวจแบบฝน — ส่วนหลังบ้าน (Google Apps Script ผูกกับ Google Sheet ของแอปแบบฝน คนละแผ่นกับแอปกระดาษเขียว)
   หน้าแอปอยู่บน GitHub Pages แล้วคุยกับสคริปต์นี้ผ่าน doPost เท่านั้น

   ติดตั้ง
   1) ในชีตใหม่ เปิด ส่วนขยาย > Apps Script แล้ววางไฟล์นี้แทน Code.gs
   2) กลับไปที่ชีต รีเฟรชหน้า > เมนู "ตรวจแบบฝน" > ตั้งรหัสครู (PIN)
   3) Deploy > New deployment > Web app  Execute as: Me · Who has access: Anyone  แล้วคัดลอก Web app URL
      (เคย Deploy แล้ว: Deploy > Manage deployments > แก้ไข > Version: New version ลิงก์และ PIN เดิมใช้ต่อได้)
   4) เปิดแอป ใส่ Web app URL กับ PIN ครั้งแรกครั้งเดียว

   แท็บที่สคริปต์สร้าง: "ชุดข้อสอบ" (รายการชุด เฉลย และแบบกระดาษ), "คะแนน <ห้อง> <วิชา>" (เลขที่·ชื่อ·คะแนน·รูป), "_คำตอบ" (ซ่อน: คำตอบรายคน ใช้คิดคะแนนใหม่เมื่อแก้เฉลย)

   ความปลอดภัย
   - ทุกคำสั่งต้องมี PIN ถูก  PIN เก็บเป็นค่าแฮชใน Script Properties ไม่อยู่ในโค้ด
   - ใส่ PIN ผิด 5 ครั้งใน 15 นาที ระบบล็อก 15 นาที
   - ฟังก์ชันภายในลงท้ายด้วย _ เรียกจากภายนอกไม่ได้ เรียกได้เฉพาะรายการใน API_ */
const TAB_EXAMS = 'ชุดข้อสอบ', TAB_ANS = '_คำตอบ', FOLDER = 'รูปตรวจแบบฝน';

function doGet() {
  return ContentService.createTextOutput('ตรวจแบบฝน: ส่วนหลังบ้านทำงานอยู่ เปิดใช้งานผ่านแอปบนมือถือ');
}

/* ---------- เมนูในชีต: ตั้งรหัสครู ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('ตรวจแบบฝน').addItem('ตั้งรหัสครู (PIN)', 'setPinFromMenu').addToUi();
}
function setPinFromMenu() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('ตั้งรหัสครู', 'ใส่ PIN ใหม่ ตัวเลขหรือตัวอักษร 6–32 ตัว (ไม่ควรซ้ำกับรหัสอื่นที่ใช้)', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pin = r.getResponseText().trim();
  if (pin.length < 6 || pin.length > 32) { ui.alert('PIN ต้องยาว 6–32 ตัว ยังไม่ได้เปลี่ยน'); return; }
  book_();
  const salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperties({ pinSalt: salt, pinHash: hash_(salt + pin) });
  CacheService.getScriptCache().removeAll(['pinFails', 'pinBad']);
  ui.alert('ตั้ง PIN แล้ว มือถือที่เคยเข้าไว้ต้องใส่ PIN ใหม่');
}
function hash_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}
function checkPin_(pin) {
  const p = PropertiesService.getScriptProperties(), salt = p.getProperty('pinSalt'), h = p.getProperty('pinHash');
  if (!salt || !h) throw apiErr_('NO_PIN', 'ยังไม่ได้ตั้ง PIN: เปิดชีต > เมนู ตรวจแบบฝน > ตั้งรหัสครู');
  const c = CacheService.getScriptCache(), fails = Number(c.get('pinFails') || 0);
  if (fails >= 5) throw apiErr_('LOCKED', 'ใส่ PIN ผิดหลายครั้ง ระบบล็อกไว้ 15 นาที');
  /* เทียบแบบใช้เวลาเท่ากัน */
  const got = hash_(salt + String(pin || ''));
  let diff = got.length ^ h.length;
  for (let i = 0; i < Math.min(got.length, h.length); i++) diff |= got.charCodeAt(i) ^ h.charCodeAt(i);
  if (diff) {
    /* เครื่องที่ยังจำ PIN เก่าอาจส่งซ้ำเองหลายครั้ง: PIN ผิดตัวเดิมนับครั้งเดียว ไม่ให้ล็อกครูทุกคน (การเดารหัสยังถูกนับทุกตัว) */
    const seen = String(c.get('pinBad') || '').split(' ');
    if (seen.indexOf(got) < 0) { c.put('pinFails', String(fails + 1), 900); c.put('pinBad', seen.concat(got).slice(-5).join(' '), 900); }
    throw apiErr_('BAD_PIN', 'PIN ไม่ถูกต้อง');
  }
}
function apiErr_(code, msg) { const e = new Error(msg); e.code = code; return e; }

/* ---------- API ---------- */
const API_ = {
  getInit: () => ({ app: 'fon', exams: listExams_(), url: book_().getUrl() }),
  saveExam: ex => saveExam_(examIn_(ex)),
  deleteExam: id => deleteExam_(idIn_(id)),
  getResults: id => getResults_(idIn_(id)),
  saveResults: ops => saveResults_(opsArr_(ops))
};
function doPost(e) {
  let out;
  try {
    const body = e && e.postData && e.postData.contents || '';
    if (body.length > 3000000) throw apiErr_('TOO_BIG', 'ข้อมูลใหญ่เกินไป');
    const req = JSON.parse(body);
    if (!Object.prototype.hasOwnProperty.call(API_, req.fn)) throw apiErr_('BAD_FN', 'ไม่รู้จักคำสั่ง');
    const lock = LockService.getScriptLock();
    lock.waitLock(25000);
    try {
      checkPin_(req.pin);
      out = { ok: true, data: API_[req.fn].apply(null, Array.isArray(req.args) ? req.args : []) };
    } finally { lock.releaseLock(); }
  } catch (err) {
    out = { ok: false, code: err.code || 'ERR', error: err.code ? err.message : 'เกิดข้อผิดพลาดที่ชีต: ' + err.message };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- ตรวจข้อมูลที่รับเข้ามา ---------- */
function txt_(v, max) {
  let s = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s; /* กันไม่ให้กลายเป็นสูตรในชีต */
  return s;
}
function num_(v, lo, hi) { const n = Math.floor(Number(v)); if (!(n >= lo && n <= hi)) throw apiErr_('BAD_INPUT', 'ข้อมูลไม่ถูกต้อง'); return n; }
function idIn_(v) { const s = String(v || ''); if (!/^[\w-]{6,40}$/.test(s)) throw apiErr_('BAD_INPUT', 'รหัสชุดข้อสอบไม่ถูกต้อง'); return s; }
function ansIn_(v, n) { /* คำตอบเป็นสตริง เช่น "0213-4" (0=ก … 4=จ, - = ไม่ตอบ) */
  const s = String(v == null ? '' : v);
  if (!new RegExp('^[0-4-]{0,' + n + '}$').test(s)) throw apiErr_('BAD_INPUT', 'คำตอบไม่ถูกต้อง');
  return s;
}
function examIn_(ex) {
  if (!ex || typeof ex !== 'object') throw apiErr_('BAD_INPUT', 'ข้อมูลชุดข้อสอบไม่ถูกต้อง');
  const n = num_(ex.n, 1, 50), up = Number(ex.up) === 4 || n > 20 ? 4 : 8, ch = num_(ex.ch, 3, 5), key = ansIn_(ex.key, n);
  if (/\d/.test(key) && Math.max.apply(null, key.replace(/-/g, '').split('').map(Number)) >= ch) throw apiErr_('BAD_INPUT', 'เฉลยมีตัวเลือกเกินแบบกระดาษ');
  const st = ex.students === '' || ex.students == null || Number(ex.students) === 0 ? 0 : num_(ex.students, 1, 100);
  return { id: ex.id ? idIn_(ex.id) : '', room: txt_(ex.room, 30), subject: txt_(ex.subject, 40), n: n, key: key, students: st, ch: ch, digits: num_(ex.digits, 1, 5), up: up, head: headIn_(ex.head) };
}
function headIn_(h) { /* หัวกระดาษ: ชื่อบนหัว และช่องที่ให้พิมพ์ */
  const o = { title: String(h && h.title || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 40) };
  ['logo', 'subject', 'name', 'room', 'no', 'date', 'score', 'fill'].forEach(k => { o[k] = !!(h && h[k]); });
  return o;
}
function opsArr_(ops) {
  if (!Array.isArray(ops) || ops.length < 1 || ops.length > 10) throw apiErr_('BAD_INPUT', 'จำนวนรายการไม่ถูกต้อง');
  return ops.map(o => { try {
    const who = String(o && o.who || '').trim();
    if (!/^[0-9A-Za-z\u0E00-\u0E7F\-]{1,10}$/.test(who)) throw apiErr_('BAD_INPUT', 'เลขที่ "' + who.slice(0, 15) + '" ใช้ไม่ได้');
    const r = { op: o.op === 'del' ? 'del' : 'save', exam: idIn_(o.exam), who: who };
    if (Array.isArray(o.base)) r.base = o.base.slice(0, 8).map(x => String(x).slice(0, 80)); /* ผลที่แอปเห็นล่าสุดก่อนบันทึก */
    r.force = !!o.force;
    if (r.op === 'save') {
      r.name = txt_(o.name, 60);
      r.clearName = !!o.clearName;
      r.absent = !!o.absent;
      r.ans = r.absent ? '' : ansIn_(o.ans, 50);
      if (o.img) {
        if (typeof o.img !== 'string' || o.img.indexOf('data:image/jpeg;base64,') !== 0 || o.img.length > 400000) throw apiErr_('BAD_INPUT', 'รูปไม่ถูกต้องหรือใหญ่เกิน');
        r.img = o.img;
      }
    }
    return r;
  } catch (e) { if (!e.code) throw e; return { bad: e.message }; } });  /* รายการเสียไม่ลากรายการอื่นตกไปด้วย */
}

function book_() {
  let b = SpreadsheetApp.getActiveSpreadsheet();
  const p = PropertiesService.getScriptProperties();
  if (b) { if (p.getProperty('sheetId') !== b.getId()) p.setProperty('sheetId', b.getId()); return b; }
  const id = p.getProperty('sheetId');
  if (id) return SpreadsheetApp.openById(id);
  throw new Error('หาชีตไม่เจอ: เปิดชีตแล้วตั้ง PIN จากเมนูอีกครั้ง');
}
function tab_(name) { const b = book_(); return b.getSheetByName(name) || b.insertSheet(name); }
const clean_ = s => String(s || '').replace(/[\[\]*\/\\?:]/g, '-').trim();


/* ---------- ชุดข้อสอบ ---------- */
const COLS_ = ['รหัส', 'ห้อง', 'วิชา', 'จำนวนข้อ', 'เฉลย (0=ก 1=ข 2=ค 3=ง 4=จ)', 'แท็บคะแนน', 'สร้างเมื่อ', 'จำนวนนักเรียน', 'ตัวเลือก', 'หลักเลขที่', 'แผ่นต่อ A4', 'หัวกระดาษ'];
function examsSheet_() {
  const b = book_();
  let s = b.getSheetByName(TAB_EXAMS);
  if (s && s.getLastRow() >= 1 && String(s.getRange(1, 9).getValue()) !== COLS_[8]) { /* แท็บจากโค้ดรุ่นก่อน เก็บไว้ ไม่ลบ */
    s.setName(TAB_EXAMS + ' (เก่า ' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd-MM HH.mm') + ')'); s = null;
  }
  if (!s) {
    s = b.insertSheet(TAB_EXAMS);
    s.getRange(1, 1, 1, COLS_.length).setValues([COLS_]).setFontWeight('bold');
    s.setFrozenRows(1);
  }
  return s;
}
function readExams_() {
  const s = examsSheet_(), last = s.getLastRow(), out = [];
  if (last < 2) return out;
  s.getRange(2, 1, last - 1, COLS_.length).getValues().forEach((r, i) => {
    if (!String(r[0]).trim()) return;
    out.push({ id: String(r[0]), room: String(r[1]), subject: String(r[2]), n: Number(r[3]) || 0, key: String(r[4]).replace(/^'/, ''), tab: String(r[5]), created: String(r[6] || ''), students: Number(r[7]) || 0, ch: Number(r[8]) || 5, digits: Number(r[9]) || 2, up: Number(r[10]) || 8, head: head_(r[11]), row: i + 2 });
  });
  return out;
}
function head_(t) { try { return headIn_(JSON.parse(t)); } catch (e) { return headIn_(null); } }
function examById_(id) { const e = readExams_().find(x => x.id === id); if (!e) throw apiErr_('NO_EXAM', 'ไม่พบชุดข้อสอบนี้ (อาจถูกลบไปแล้ว)'); return e; }
const score_ = (ans, key) => { let s = 0; for (let i = 0; i < key.length; i++) if (key[i] !== '-' && ans[i] === key[i]) s++; return s; };
const keyMax_ = key => key.replace(/-/g, '').length;

function listExams_() {
  return readExams_().map(e => {
    const s = book_().getSheetByName(e.tab);
    let count = 0, absent = 0, sum = 0;
    if (s && s.getLastRow() >= 2) s.getRange(2, 3, s.getLastRow() - 1, 1).getValues().forEach(r => {
      if (r[0] === '' || r[0] === null) return; count++;
      if (r[0] === 'ขาด') absent++; else sum += Number(r[0]) || 0;
    });
    return { id: e.id, room: e.room, subject: e.subject, n: e.n, key: e.key, max: keyMax_(e.key), created: e.created, students: e.students, ch: e.ch, digits: e.digits, up: e.up, head: e.head, count: count, absent: absent, avg: count - absent ? Math.round(sum / (count - absent) * 10) / 10 : null };
  });
}
function saveExam_(ex) {
  const s = examsSheet_(), all = readExams_();
  const key = (ex.key + '-'.repeat(ex.n)).slice(0, ex.n);
  if (!ex.room && !ex.subject) throw apiErr_('BAD_INPUT', 'ใส่ห้องหรือวิชาอย่างน้อย 1 อย่าง');
  const tab = scoreName_(ex.room, ex.subject);
  const clash = all.find(e => e.tab === tab && e.id !== ex.id);
  if (clash) throw apiErr_('DUP', 'มีชุดข้อสอบห้อง/วิชานี้อยู่แล้ว');
  let old = ex.id ? all.find(e => e.id === ex.id) : null, id = ex.id || Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  if (ex.id && !old) throw apiErr_('NO_EXAM', 'ไม่พบชุดข้อสอบนี้');
  if (old && ['n', 'ch', 'digits', 'up'].some(k => old[k] !== ex[k])) {
    const t = book_().getSheetByName(old.tab);
    if (t && t.getLastRow() >= 2) throw apiErr_('HAS_RESULTS', 'ชุดนี้มีผลตรวจแล้ว เปลี่ยนแบบกระดาษไม่ได้ ให้สร้างชุดใหม่');
  }
  if (old && old.tab !== tab) { const t = book_().getSheetByName(old.tab); if (t && !book_().getSheetByName(tab)) t.setName(tab); }
  const row = old ? old.row : Math.max(2, s.getLastRow() + 1);
  const created = old && old.created ? old.created : Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  s.getRange(row, 1, 1, COLS_.length).setNumberFormat('@').setValues([[id, ex.room, ex.subject, ex.n, key, tab, created, ex.students ? String(ex.students) : '', ex.ch, ex.digits, ex.up, JSON.stringify(ex.head)]]);
  let rescored = 0;
  if (old && (old.key !== key || old.n !== ex.n)) rescored = rescore_(id, tab, key);
  return { id: id, rescored: rescored };
}
function deleteExam_(id) {
  const e = examById_(id), s = examsSheet_();
  s.deleteRow(e.row);
  const t = book_().getSheetByName(e.tab);
  if (t) t.setName((e.tab + ' (ลบแล้ว ' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd-MM HH.mm') + ')').slice(0, 99));
  return true;
}

/* ---------- คำตอบรายคน (แท็บซ่อน) ---------- */
function ansSheet_() {
  const b = book_();
  let s = b.getSheetByName(TAB_ANS);
  if (!s) { s = b.insertSheet(TAB_ANS); s.getRange(1, 1, 1, 3).setValues([['ชุด', 'เลขที่', 'คำตอบ']]); s.hideSheet(); }
  return s;
}
function ansMap_(id) {
  const s = ansSheet_(), last = s.getLastRow(), m = {};
  if (last >= 2) s.getRange(2, 1, last - 1, 3).getValues().forEach((r, i) => { if (String(r[0]) === id) m[String(r[1])] = { ans: String(r[2]).replace(/^'/, ''), row: i + 2 }; });
  return m;
}
function setAns_(id, who, ans, map) {
  const s = ansSheet_(), cur = map[who];
  if (ans === null) { if (cur) { s.getRange(cur.row, 1, 1, 3).clearContent(); delete map[who]; } return; }
  const row = cur ? cur.row : s.getLastRow() + 1;
  s.getRange(row, 1, 1, 3).setNumberFormat('@').setValues([[id, who, ans]]);
  map[who] = { ans: ans, row: row };
}
function rescore_(id, tab, key) {
  const s = book_().getSheetByName(tab); if (!s || s.getLastRow() < 2) return 0;
  const m = ansMap_(id), rng = s.getRange(2, 1, s.getLastRow() - 1, 3), v = rng.getValues();
  let n = 0;
  v.forEach(r => { const a = m[String(r[0]).trim()]; if (a && r[2] !== 'ขาด') { r[2] = score_(a.ans, key); n++; } });
  s.getRange(2, 3, v.length, 1).setValues(v.map(r => [r[2]]));
  return n;
}

function getResults_(id) {
  const e = examById_(id), s = book_().getSheetByName(e.tab), m = ansMap_(id), rows = [];
  if (s && s.getLastRow() >= 2) {
    const last = s.getLastRow(), v = s.getRange(2, 1, last - 1, 3).getValues(), f = s.getRange(2, 4, last - 1, 1).getFormulas();
    v.forEach((r, i) => {
      const who = String(r[0]).trim(); if (!who) return;
      const mm = String(f[i][0]).match(IMG_ID_);
      rows.push({ who: who, name: String(r[1]).replace(/^'/, ''), score: r[2], ans: m[who] ? m[who].ans : null, img: mm ? mm[1] : '' });
    });
  }
  return { exam: { id: e.id, room: e.room, subject: e.subject, n: e.n, key: e.key, max: keyMax_(e.key), created: e.created, students: e.students, ch: e.ch, digits: e.digits, up: e.up, head: e.head }, rows: rows };
}

function scoreName_(room, exam) { return clean_(['คะแนน', room, exam].filter(Boolean).join(' ')).slice(0, 99); }
function scoreSheet_(room, exam) {
  const b = book_(), name = scoreName_(room, exam);
  let s = b.getSheetByName(name);
  if (s && s.getLastRow() >= 1 && s.getRange(1, 4).getValue() !== 'รูป') {
    s.setName(name + ' (เก่า ' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd-MM HH.mm') + ')'); s = null;
  }
  if (!s) {
    s = b.insertSheet(name);
    s.getRange(1, 1, 1, 4).setValues([['เลขที่', 'ชื่อ', 'คะแนน', 'รูป']]).setFontWeight('bold');
    s.setFrozenRows(1); s.setColumnWidth(2, 200); s.setColumnWidth(4, IMG_W_);
    s.getRange(2, 1, 999, 3).setVerticalAlignment('middle');
    s.getRange(2, 3, 999, 1).setHorizontalAlignment('center');
    s.setConditionalFormatRules([SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('ขาด').setBackground('#e3e3e3').setRanges([s.getRange(2, 3, 999, 1)]).build()]);
  }
  return s;
}
function folder_(room, exam) {
  const root = DriveApp.getFoldersByName(FOLDER), top = root.hasNext() ? root.next() : DriveApp.createFolder(FOLDER);
  const sub = clean_([room, exam].filter(Boolean).join(' '));
  if (!sub) return top;
  const it = top.getFoldersByName(sub); return it.hasNext() ? it.next() : top.createFolder(sub);
}

const IMG_W_ = 240; /* กว้างของช่องรูป (พิกเซล) รูปเป็นกระดาษทั้งแผ่น ให้พออ่านชื่อได้ */
const IMG_ID_ = /\/d\/([\w-]+)/;
/* ops: [{op:'save', exam, who, name, ans|absent, img?} | {op:'del', exam, who}]  คะแนนคิดที่นี่จากเฉลยในชีต */
function saveResults_(ops) {
  const ctxs = {}, out = [];
  const ctx = id => {
    if (!ctxs[id]) {
      const e = examById_(id), s = scoreSheet_(e.room, e.subject), last = s.getLastRow(), rows = {};
      if (last >= 2) s.getRange(2, 1, last - 1, 1).getValues().forEach((r, i) => { const w = String(r[0]).trim(); if (w) rows[w] = i + 2; });
      ctxs[id] = { e: e, s: s, rows: rows, last: Math.max(1, last), folder: null, ans: ansMap_(id) };
    }
    return ctxs[id];
  };
  ops.forEach(item => {
    if (item.bad) { out.push({ ok: false, error: item.bad }); return; }
    let c;
    try { c = ctx(item.exam); } catch (e) { if (e.code !== 'NO_EXAM') throw e; out.push({ ok: false, error: e.message, gone: true }); return; }
    const who = item.who, s = c.s;
    let row = c.rows[who];
    const oldImg = () => { if (!row) return; const m = String(s.getRange(row, 4).getFormula()).match(IMG_ID_); if (m) try { DriveApp.getFileById(m[1]).setTrashed(true); } catch (e) {} };
    /* มีคนอื่นบันทึกเลขที่นี้ไปแล้วหลังจากที่แอปโหลดผล: ไม่ทับ ส่งผลในชีตกลับไปให้ครูเลือก */
    if (row && item.base && !item.force) {
      const v = s.getRange(row, 1, 1, 3).getValues()[0], a = c.ans[who];
      const cur = v[2] === 'ขาด' ? 'ขาด' : a ? a.ans : '?' + v[2], want = item.op === 'del' ? null : item.absent ? 'ขาด' : item.ans;
      if (cur !== want && item.base.indexOf(cur) < 0) {
        const m = String(s.getRange(row, 4).getFormula()).match(IMG_ID_);
        out.push({ ok: false, error: 'มีผลอื่นอยู่แล้ว', score: item.op === 'del' ? null : item.absent ? 'ขาด' : score_(item.ans, c.e.key), conflict: { who: who, name: String(v[1]).replace(/^'/, ''), score: v[2], ans: a ? a.ans : null, img: m ? m[1] : '' } });
        return;
      }
    }
    if (item.op === 'del') {
      if (row) { oldImg(); s.deleteRow(row); Object.keys(c.rows).forEach(w => { if (c.rows[w] > row) c.rows[w]--; }); delete c.rows[who]; c.last--; }
      setAns_(item.exam, who, null, c.ans);
      out.push({ ok: true }); return;
    }
    const score = item.absent ? 'ขาด' : score_(item.ans, c.e.key);
    if (!row) { row = ++c.last; c.rows[who] = row; }
    let shared = true;
    s.getRange(row, 1).setNumberFormat('@').setValue(who); s.getRange(row, 3).setValue(score);
    if (item.name) s.getRange(row, 2).setValue(item.name); else if (item.clearName) s.getRange(row, 2).clearContent();
    setAns_(item.exam, who, item.absent ? null : item.ans, c.ans);
    if (item.img) {
      oldImg();
      if (!c.folder) c.folder = folder_(c.e.room, c.e.subject);
      const file = c.folder.createFile(Utilities.newBlob(Utilities.base64Decode(item.img.split(',')[1]), 'image/jpeg', 'เลขที่ ' + who + '.jpg'));
      try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { shared = false; }
      s.getRange(row, 4).setFormula('=IMAGE("https://lh3.googleusercontent.com/d/' + file.getId() + '")');
      if (!c.wide) { c.wide = true; if (s.getColumnWidth(4) < IMG_W_) s.setColumnWidth(4, IMG_W_); }
      s.setRowHeight(row, Math.round(IMG_W_ * 1.42));
    } else if (item.absent) { oldImg(); s.getRange(row, 4).clearContent(); s.setRowHeight(row, 24); }
    out.push({ ok: true, shared: shared, score: score });
  });
  return out;
}
