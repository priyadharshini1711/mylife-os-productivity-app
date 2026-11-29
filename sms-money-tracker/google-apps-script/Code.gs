/**
 * SMS Money Tracker - receives transactions from the Android app and writes them to this sheet.
 *
 * Setup: Extensions > Apps Script in your Google Sheet, paste this file, change SECRET,
 * then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 */

// Pick any long random phrase and type the same one into the app. Keeps strangers from writing to your sheet.
const SECRET = 'CHANGE-ME-to-a-long-random-phrase';

const SHEET_NAME = 'Transactions';
const HEADERS = [
  'ID', 'Date', 'Sender', 'Type', 'Amount', 'Mode', 'Account',
  'Counterparty', 'Reference', 'Balance', 'Raw Message', 'Synced At'
];

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (SECRET.indexOf('CHANGE-ME') === 0) return json_({ ok: false, error: 'Set SECRET in the Apps Script first, then redeploy.' });
    if (data.secret !== SECRET) return json_({ ok: false, error: 'Secret does not match the one in the Apps Script.' });
    if (data.ping) return json_({ ok: true, message: 'pong' });

    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const sheet = getSheet_();
      const lastRow = sheet.getLastRow();
      const existing = new Set(
        lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, 1).getValues().map(r => String(r[0])) : []
      );
      const now = new Date();
      const incoming = data.rows || [];
      const rows = [];
      incoming.forEach(r => {
        if (!r.id || existing.has(r.id)) return; // already in the sheet
        existing.add(r.id);
        rows.push([
          r.id,
          new Date(Number(r.receivedAt)),
          r.sender || '',
          r.type || '',
          r.amount == null ? '' : Number(r.amount),
          r.mode || '',
          r.account || '',
          r.counterparty || '',
          r.reference || '',
          r.balance == null ? '' : Number(r.balance),
          r.raw || '',
          now
        ]);
      });
      if (rows.length) {
        sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADERS.length).setValues(rows);
      }
      return json_({ ok: true, added: rows.length, skipped: incoming.length - rows.length });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/** Open the /exec URL in a browser to check the deployment is live. */
function doGet() {
  return json_({ ok: true, message: 'SMS Money Tracker endpoint is running.' });
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    // Keep IDs, account digits and reference numbers as text (no lost zeros / scientific notation).
    ['A:A', 'G:G', 'I:I'].forEach(a => sheet.getRange(a).setNumberFormat('@'));
    sheet.getRange('B:B').setNumberFormat('dd-mmm-yyyy hh:mm');
    sheet.getRange('L:L').setNumberFormat('dd-mmm-yyyy hh:mm');
    sheet.getRange('E:E').setNumberFormat('#,##0.00');
    sheet.getRange('J:J').setNumberFormat('#,##0.00');
    sheet.setColumnWidth(11, 400);
  }
  return sheet;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
