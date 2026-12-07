/**
 * FHX Observations — a separate Google Sheet in Drive for the observation page (observation.html)
 * 1. In Google Drive make a new, empty Google Sheet (e.g. "FHX_Observations") → Extensions → Apps Script.
 * 2. Delete the code there, paste this whole file, Save.
 * 3. Choose "setup" at the top and press Run (allow access once). It builds the sheets "תצפיות" and "רישומים".
 * 4. Deploy → New deployment → Web app · Execute as: Me · Who has access: Anyone.
 *    Copy the link that ends with /exec and send it, so it goes into the observation page.
 * Check: open the /exec link in the browser → it says which sheet it is connected to.
 *
 * Each observation is one row in "תצפיות" and one row per tap in "רישומים".
 * When the page sends the same observation again (fields filled after End), its old rows are replaced.
 */

const OBS = 'תצפיות';
const LOG = 'רישומים';
const BLUE = '#0045bd';

const OBS_HEAD = [
  'מזהה תצפית',              // A
  'מזהה ביקור',              // B
  'תאריך',                   // C
  'שם הקבוצה',               // D  (Hebrew)
  'איש קשר',                 // E  (Hebrew)
  'מספר מבקרים',             // F
  'צופה',                    // G
  'שעת התחלה',               // H
  'שעת סיום',                // I
  'משך',                     // J
  'מה רואים בפועל (מספר)',    // K
  'פרשנות (מספר)',           // L
  'מילים – מה רואים בפועל',   // M
  'מילים – פרשנות',          // N
  'סעיפים',                  // O  before / during / after
  'ציטוטים',                 // P
  'סיכום והתרשמות',          // Q
  'שם הקבוצה (מקור)',         // R
  'איש קשר (מקור)'            // S
];
const LOG_HEAD = ['מזהה תצפית', 'תאריך', 'שם הקבוצה', 'צופה', '#', 'זמן בשיחה', 'שעה', 'שלב', 'מה נרשם', 'סוג', 'פרטים'];

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  prep_(ss, OBS, OBS_HEAD, 0, [4, 13, 14, 15, 16, 17, 18], 18);
  prep_(ss, LOG, LOG_HEAD, 1, [3, 9], 0);
  ss.getSheets().forEach(s => {
    if (s.getName() !== OBS && s.getName() !== LOG && s.getLastRow() === 0 && ss.getSheets().length > 2) ss.deleteSheet(s);
  });
}

function prep_(ss, name, head, index, wide, pinkFrom) {
  let s = ss.getSheetByName(name);
  if (!s) s = ss.insertSheet(name, index);
  s.setRightToLeft(true);
  s.getRange(1, 1, 1, head.length).setValues([head]);
  s.setFrozenRows(1);
  s.getRange(1, 1, 1, head.length).setFontWeight('bold').setFontColor('#ffffff').setBackground(BLUE).setWrap(true);
  if (pinkFrom) s.getRange(1, pinkFrom, 1, head.length - pinkFrom + 1).setBackground('#ff99cc').setFontColor('#161616'); // original text
  s.setColumnWidths(1, head.length, 120);
  wide.forEach(c => s.setColumnWidth(c, 240));
  s.getRange(2, 1, Math.max(1, s.getMaxRows() - 1), head.length).setWrap(true).setVerticalAlignment('top');
  return s;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.type !== 'obs' || !d.id) return out_('ignored');
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss.getSheetByName(OBS) || !ss.getSheetByName(LOG)) setup();
    const o = ss.getSheetByName(OBS), l = ss.getSheetByName(LOG);

    // the same observation sent again → replace its rows
    removeRows_(o, d.id);
    removeRows_(l, d.id);

    const groupHe = toHebrew(d.group), id = txt(d.id);
    const row = [
      id, txt(d.visitId), txt(d.date), groupHe, toHebrew(d.contact), Number(d.visitors) || '', d.observer || '',
      txt(d.start), txt(d.end), txt(d.duration),
      Number(d.nSaid) || 0, Number(d.nMine) || 0,
      d.wordsSaid || '', d.wordsMine || '', d.fields || '', d.quotes || '', toHebrew(d.notes),
      d.group || '', d.contact || ''
    ];
    o.getRange(nextRow_(o), 1, 1, row.length).setValues([row]);

    const rows = (d.log || []).map(x => [id, txt(d.date), groupHe, d.observer || '', x.n, txt(x.tin), txt(x.tm), x.ph || '', x.w || '', x.type || '', x.pre || '']);
    if (rows.length) l.getRange(nextRow_(l), 1, rows.length, LOG_HEAD.length).setValues(rows);
    return out_('ok');
  } catch (err) {
    console.error(err);
    return out_('error: ' + err.message);
  } finally {
    lock.releaseLock();
  }
}

// open the /exec link in a browser to check it
function doGet() {
  let ss;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (err) {}
  if (!ss) return out_('❌ This script is not inside a Google Sheet. Open the sheet → Extensions → Apps Script, and paste the code there.');
  const o = ss.getSheetByName(OBS);
  return out_('✅ Connected to "' + ss.getName() + '" · observations: ' + (o ? Math.max(0, nextRow_(o) - 2) : 0));
}

function removeRows_(s, id) {
  const n = s.getLastRow() - 1;
  if (n < 1) return;
  const a = s.getRange(2, 1, n, 1).getDisplayValues();
  for (let i = a.length - 1; i >= 0; i--) if (a[i][0] === String(id)) s.deleteRow(i + 2);
}

// row after the last filled cell in column A
function nextRow_(s) {
  const a = s.getRange(2, 1, Math.max(1, s.getMaxRows() - 1), 1).getDisplayValues();
  let i = a.length;
  while (i > 0 && a[i - 1][0] === '') i--;
  return i + 2;
}

const out_ = t => ContentService.createTextOutput(t);
// keep ids, dates and times exactly as sent
function txt(x) { x = String(x == null ? '' : x); return x ? "'" + x : ''; }
// Hebrew stays as is; Arabic or English is translated (the original is kept in the pink columns)
function toHebrew(text) {
  text = String(text || '').trim();
  if (!text || /[֐-׿]/.test(text)) return text;
  try { return LanguageApp.translate(text, '', 'he'); } catch (err) { return text; }
}
