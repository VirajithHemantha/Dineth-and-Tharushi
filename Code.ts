/**
 * Dineth & Tharushi — Wedding RSVP & Wishes backend (Google Apps Script)
 *
 * Spreadsheet:
 *   https://docs.google.com/spreadsheets/d/1F61N0F5BEjj51s0T68bRoUaQXCs-MB8Iu9SqYkZ1C2Q/edit
 *
 * HOW TO DEPLOY
 *   1. Open the spreadsheet → Extensions → Apps Script.
 *   2. Delete everything in Code.gs and paste this whole file.
 *   3. Run `setup` once from the toolbar (grant permissions). This creates the
 *      "RSVP" and "Wishes" sheets with formatted headers.
 *   4. Deploy → New deployment → type "Web app"
 *        Execute as: Me
 *        Who has access: Anyone
 *   5. Copy the Web app URL (ends in /exec) into SCRIPT_URL in src/wedding.ts.
 *   After editing this script later, use Deploy → Manage deployments → Edit →
 *   Version: "New version" so the same /exec URL picks up the changes.
 *
 * The website sends GET requests like:
 *   ?formName=rsvp&name=...&guests=2&dietary=...&invitedAs=Mr.%20Sanjaya
 *   ?formName=wish&name=...&message=...&invitedAs=Mr.%20Sanjaya
 * (POST with form-encoded or JSON body is also accepted.)
 */

var SPREADSHEET_ID = "1F61N0F5BEjj51s0T68bRoUaQXCs-MB8Iu9SqYkZ1C2Q";
var TIMEZONE = "Asia/Colombo";

/**
 * Sheet definitions. Each column maps a header to a value builder.
 * Add/reorder columns here — headers are (re)written automatically.
 */
var SHEETS = {
  rsvp: {
    name: "RSVP",
    color: "#1e40af",
    widths: [170, 200, 200, 100, 80, 260],
    columns: [
      { header: "Timestamp", value: function (p, now) { return now; } },
      { header: "Name", value: function (p) { return clean(p.name || p.Name, 120); } },
      { header: "Invited As", value: function (p) { return clean(p.invitedAs, 120); } },
      { header: "Attending", value: function (p) { return toInt(p.guests || p.Guests) > 0 ? "Yes" : "No"; } },
      { header: "Guests", value: function (p) { return toInt(p.guests || p.Guests); } },
      { header: "Dietary Notes", value: function (p) { return clean(p.dietary || p["Dietary Notes"], 500); } },
    ],
    required: ["name"],
  },
  wish: {
    name: "Wishes",
    color: "#be185d",
    widths: [170, 200, 200, 480],
    columns: [
      { header: "Timestamp", value: function (p, now) { return now; } },
      { header: "Name", value: function (p) { return clean(p.name || p.Name, 120); } },
      { header: "Invited As", value: function (p) { return clean(p.invitedAs, 120); } },
      { header: "Message", value: function (p) { return clean(p.message || p.Message, 2000); } },
    ],
    required: ["name", "message"],
  },
};

/* ------------------------------------------------------------------ */
/* Entry points                                                        */
/* ------------------------------------------------------------------ */

function doGet(e) {
  return handleRequest(e);
}

function doPost(e) {
  return handleRequest(e);
}

/** Run once manually from the Apps Script editor to create both sheets. */
function setup() {
  var ss = getSpreadsheet();
  Object.keys(SHEETS).forEach(function (key) {
    ensureSheet(ss, SHEETS[key]);
  });
  ss.setSpreadsheetTimeZone(TIMEZONE);
  Logger.log("Sheets ready: " + Object.keys(SHEETS).map(function (k) { return SHEETS[k].name; }).join(", "));
}

/* ------------------------------------------------------------------ */
/* Request handling                                                    */
/* ------------------------------------------------------------------ */

function handleRequest(e) {
  var params = readParams(e);
  var formName = String(params.formName || "").toLowerCase();

  // Health check: open the /exec URL in a browser with no params.
  if (!formName) {
    return json({ result: "ok", message: "Wedding RSVP & Wishes endpoint is running." });
  }

  var def = SHEETS[formName];
  if (!def) {
    return json({ result: "error", error: "Invalid formName. Use 'rsvp' or 'wish'." });
  }

  for (var i = 0; i < def.required.length; i++) {
    var field = def.required[i];
    var v = params[field] || params[capitalize(field)];
    if (!v || !String(v).trim()) {
      return json({ result: "error", error: "Missing required field: " + field });
    }
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return json({ result: "error", error: "Server busy, please try again." });
  }

  try {
    var sheet = ensureSheet(getSpreadsheet(), def);
    var now = new Date();
    var row = def.columns.map(function (col) { return col.value(params, now); });
    sheet.appendRow(row);
    var last = sheet.getLastRow();
    sheet.getRange(last, 1).setNumberFormat("yyyy-mm-dd hh:mm:ss");
    return json({ result: "success", sheet: def.name, row: last });
  } catch (err) {
    return json({ result: "error", error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

/** Merge query-string params with a POST body (form-encoded or JSON). */
function readParams(e) {
  var params = {};
  if (e && e.parameter) {
    Object.keys(e.parameter).forEach(function (k) { params[k] = e.parameter[k]; });
  }
  if (e && e.postData && e.postData.contents && /json/i.test(e.postData.type || "")) {
    try {
      var body = JSON.parse(e.postData.contents);
      Object.keys(body).forEach(function (k) { params[k] = body[k]; });
    } catch (ignore) {}
  }
  return params;
}

/* ------------------------------------------------------------------ */
/* Sheet helpers                                                       */
/* ------------------------------------------------------------------ */

function getSpreadsheet() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

/** Get the sheet, creating it and writing formatted headers if needed. */
function ensureSheet(ss, def) {
  var sheet = ss.getSheetByName(def.name);
  if (!sheet) {
    sheet = ss.insertSheet(def.name);
  }

  var headers = def.columns.map(function (c) { return c.header; });
  var headerRange = sheet.getRange(1, 1, 1, headers.length);
  var current = headerRange.getValues()[0];
  var matches = headers.every(function (h, i) { return current[i] === h; });

  if (!matches) {
    headerRange
      .setValues([headers])
      .setFontWeight("bold")
      .setFontColor("#ffffff")
      .setBackground(def.color)
      .setHorizontalAlignment("center")
      .setVerticalAlignment("middle");
    sheet.setFrozenRows(1);
    sheet.setRowHeight(1, 32);
    def.widths.forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); });

    // Wrap long text columns (last column) for readability
    sheet.getRange(1, headers.length, sheet.getMaxRows(), 1).setWrap(true);

    // Remove unused default columns to keep the sheet tidy
    var extra = sheet.getMaxColumns() - headers.length;
    if (extra > 0 && sheet.getLastColumn() <= headers.length) {
      sheet.deleteColumns(headers.length + 1, extra);
    }
  }
  return sheet;
}

/* ------------------------------------------------------------------ */
/* Utilities                                                           */
/* ------------------------------------------------------------------ */

/** Trim, cap length and neutralise spreadsheet formula injection. */
function clean(value, maxLen) {
  var s = String(value == null ? "" : value).replace(/[ \t]+/g, " ").trim();
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function toInt(value) {
  var n = parseInt(value, 10);
  return isNaN(n) || n < 0 ? 0 : Math.min(n, 50);
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
