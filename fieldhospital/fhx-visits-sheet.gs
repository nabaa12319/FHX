/**
 * FHX Visits — Google Sheet
 * 1. Open a new, empty Google Sheet → Extensions → Apps Script.
 * 2. Delete the code there, paste this whole file, Save.
 * 3. Choose the function "setup" at the top and press Run (allow access once).
 *    It builds the sheets "ביקורים" (visits) and "הגדרות" (settings).
 * 4. Deploy → New deployment → Web app · Execute as: Me · Who has access: Anyone.
 *    Copy the link that ends with /exec and paste it in the site: Settings → Google Sheet link.
 *
 * Prices live in "הגדרות": B2 = ticket per visitor (80), B3 = experience processing conversation (450).
 * Change them there; the price column is a formula, so every row follows the current prices.
 */

const VISITS = 'ביקורים';
const SETTINGS = 'הגדרות';
const BLUE = '#0045bd';

const HEAD = [
  'תאריך',                 // A
  'שעת התחלה',             // B
  'שעת סיום',              // C
  'שם הקבוצה',             // D  (Hebrew)
  'איש קשר / מלווה',        // E  (Hebrew)
  'מפעילות',               // F
  'מספר מבקרים',           // G
  'שיחת עיבוד חוויה',       // H  (checkbox כן/לא)
  'מחיר הביקור (₪)',        // I  (formula)
  'משך הביקור',            // J
  'מספרי תור',             // K
  'שפת הרישום',            // L
  'שם הקבוצה (מקור)',       // M  original text
  'איש קשר (מקור)',         // N  original text
  'מפעילות (מקור)'          // O  original text
];
const COL_OPS = 6, COL_TALK = 8, COL_PRICE = 9;
const LANG_HE = { en: 'אנגלית', he: 'עברית', ar: 'ערבית' };

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // settings
  const st = ss.getSheetByName(SETTINGS) || ss.insertSheet(SETTINGS);
  st.setRightToLeft(true);
  if (st.getLastRow() === 0) {
    st.getRange('A1:B3').setValues([
      ['הגדרה', 'מחיר (₪)'],
      ['מחיר כרטיס למבקר', 80],
      ['מחיר שיחת עיבוד חוויה', 450]
    ]);
    st.getRange('D1').setValue('מפעילות');
    st.getRange('D2:D3').setValues([['ערין'], ['נבאא']]);
  }
  st.getRange('A1:D1').setFontWeight('bold').setFontColor('#ffffff').setBackground(BLUE);
  st.getRange('B2:B3').setNumberFormat('₪#,##0').setBackground('#e8eefa');
  st.setColumnWidth(1, 220); st.setColumnWidth(4, 160);

  // visits
  let v = ss.getSheetByName(VISITS);
  if (!v) v = ss.insertSheet(VISITS, 0);
  v.setRightToLeft(true);
  if (v.getLastRow() === 0) v.appendRow(HEAD);
  v.setFrozenRows(1);
  v.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setFontColor('#ffffff').setBackground(BLUE).setWrap(true);
  v.getRange(1, 13, 1, 3).setBackground('#ff99cc').setFontColor('#161616'); // original-text columns
  v.setColumnWidths(1, HEAD.length, 130);
  v.setColumnWidth(4, 200); v.setColumnWidth(13, 200);

  const rows = v.getMaxRows() - 1;
  // operators: dropdown from the settings list (turn on "Allow multiple selections" in the dropdown panel if you like chips)
  v.getRange(2, COL_OPS, rows, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInRange(st.getRange('D2:D100'), true).setAllowInvalid(true).build());
  // conversation: checkbox that stores כן / לא
  v.getRange(2, COL_TALK, rows, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireCheckbox('כן', 'לא').build());
  v.getRange(2, COL_PRICE, rows, 1).setNumberFormat('₪#,##0');

  // move any visits that landed far down (row 1001…) up under the header
  tidy_(v);

  // remove the empty default sheet
  ss.getSheets().forEach(s => {
    if (s.getName() !== VISITS && s.getName() !== SETTINGS && s.getLastRow() === 0 && ss.getSheets().length > 2) ss.deleteSheet(s);
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss.getSheetByName(VISITS) || !ss.getSheetByName(SETTINGS)) setup();
    const v = ss.getSheetByName(VISITS);
    const st = ss.getSheetByName(SETTINGS);

    // new operator names → add to the list in הגדרות
    const opsHe = String(d.operatorsHe || '').split(',').map(x => x.trim()).filter(String);
    const known = st.getRange('D2:D100').getValues().flat().filter(String);
    opsHe.filter(n => known.indexOf(n) < 0).forEach(n => {
      st.getRange(2 + known.length, 4).setValue(n); known.push(n);
    });

    const row = [
      txt(d.date), txt(d.start), txt(d.end),
      toHebrew(d.group), toHebrew(d.contact),
      opsHe.join(', '),
      Number(d.visitors) || 0,
      d.conversation ? 'כן' : 'לא',
      '',
      txt(d.duration),
      txt(d.numbers || [d.firstNumber, d.lastNumber].filter(String).join('–')),
      LANG_HE[d.lang] || d.lang || '',
      d.group || '', d.contact || '', d.operators || ''
    ];
    // first empty row under the last date (the checkboxes in column H would push appendRow to row 1001)
    const r = nextRow_(v);
    v.getRange(r, 1, 1, row.length).setValues([row]);
    v.getRange(r, COL_PRICE).setFormula(priceFormula_(r));
    return ContentService.createTextOutput('ok');
  } catch (err) {
    console.error(err);
    return ContentService.createTextOutput('error: ' + err.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Check the link: open the /exec link in Safari.
 *   …/exec          → says which sheet it is connected to and how many visits it has
 *   …/exec?test=1   → also adds one test row (delete it afterwards)
 */
function doGet(e) {
  const out = t => ContentService.createTextOutput(t);
  let ss;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (err) {}
  if (!ss) return out('❌ This script is not inside a Google Sheet. Open the sheet → Extensions → Apps Script, and paste the code there.');
  try {
    if (e && e.parameter && e.parameter.test) {
      doPost({ postData: { contents: JSON.stringify({
        date: Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'dd/MM/yyyy'),
        start: '10:00', end: '11:00', group: 'בדיקה', contact: 'בדיקה',
        operators: 'Areen', operatorsHe: 'ערין', conversation: true, visitors: 2, lang: 'he', numbers: '211, 212', duration: '60:00'
      }) } });
    }
    const v = ss.getSheetByName(VISITS);
    return out('✅ Connected to "' + ss.getName() + '" · sheet "' + VISITS + '" · visits: ' + (v ? Math.max(0, v.getLastRow() - 1) : 0) +
      (e && e.parameter && e.parameter.test ? ' · test row added' : ''));
  } catch (err) {
    return out('❌ Error: ' + err.message);
  }
}

// price = visitors × ticket + conversation (only the total shows)
function priceFormula_(r) {
  return `=G${r}*'${SETTINGS}'!$B$2+IF(H${r}="כן",'${SETTINGS}'!$B$3,0)`;
}

// row after the last filled date in column A
function nextRow_(v) {
  const a = v.getRange(2, 1, Math.max(1, v.getMaxRows() - 1), 1).getDisplayValues();
  let i = a.length;
  while (i > 0 && a[i - 1][0] === '') i--;
  return i + 2;
}

// collect every visit row (column A filled) and write them one after another from row 2
function tidy_(v) {
  const n = v.getMaxRows() - 1;
  if (n < 1) return;
  const rng = v.getRange(2, 1, n, HEAD.length);
  const vals = rng.getValues(), disp = rng.getDisplayValues();
  const keep = [];
  vals.forEach((row, i) => {
    if (disp[i][0] === '') return;
    const out = row.slice();
    [0, 1, 2, 9, 10].forEach(c => { out[c] = disp[i][c] ? "'" + disp[i][c] : ''; }); // date, times, duration, numbers stay text
    out[COL_PRICE - 1] = '';
    keep.push(out);
  });
  rng.clearContent();
  if (!keep.length) return;
  v.getRange(2, 1, keep.length, HEAD.length).setValues(keep);
  keep.forEach((_, k) => v.getRange(k + 2, COL_PRICE).setFormula(priceFormula_(k + 2)));
}

// keep dates and times exactly as sent (no day/month swap)
function txt(x) { x = String(x || ''); return x ? "'" + x : ''; }

// Hebrew stays as is; Arabic or English is translated to Hebrew (the original is kept in its own column)
function toHebrew(text) {
  text = String(text || '').trim();
  if (!text || /[֐-׿]/.test(text)) return text;
  try { return LanguageApp.translate(text, '', 'he'); } catch (err) { return text; }
}
