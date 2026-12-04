const RECONCILIATION_SHEET = "照合明細";

const RECONCILIATION_HEADERS = [
  "明細ID",
  "口座科目CD",
  "CSVファイル名",
  "種別",
  "利用日",
  "利用場所",
  "利用内容",
  "利用金額",
  "支払金額",
  "支払区分",
  "重複キー",
  "取込日時",
  "照合結果",
  "家計簿固有ID",
  "候補行番号"
];

// 照合明細シートを準備
function prepareReconciliationSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(RECONCILIATION_SHEET);

  if (!sheet) {
    sheet = ss.insertSheet(RECONCILIATION_SHEET);
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(
      1, 1, 1, RECONCILIATION_HEADERS.length
    ).setValues([RECONCILIATION_HEADERS]);
  }

  return sheet;
}

// CSV明細の重複判定キー
function makeEposDuplicateKey(accountCode, row) {
  const values = [
    accountCode,
    row.date,
    row.place,
    row.amount,
    row.paymentAmount,
    row.paymentType
  ];

  const raw = values.map(v => String(v ?? "")).join("|");

  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    raw,
    Utilities.Charset.UTF_8
  );

  return Utilities.base64EncodeWebSafe(digest);
}

// 日付を yyyy-MM-dd に統一
function normalizeEposDate(value) {
  const s = String(value ?? "").trim();
  const match = s.match(
    /^(\d{4})年(\d{1,2})月(\d{1,2})日$/
  );

  if (match) {
    return [
      match[1],
      String(match[2]).padStart(2, "0"),
      String(match[3]).padStart(2, "0")
    ].join("-");
  }

  return s.replace(/\//g, "-");
}



/**
 * 日付を yyyy-MM-dd に統一
 */
function normalizeReconciliationDate(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone(),
      "yyyy-MM-dd"
    );
  }

  const s = String(value ?? "").trim();

  let match = s.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/);
  if (match) {
    return `${match[1]}-${String(match[2]).padStart(2, "0")}-${String(match[3]).padStart(2, "0")}`;
  }

  match = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (match) {
    return `${match[1]}-${String(match[2]).padStart(2, "0")}-${String(match[3]).padStart(2, "0")}`;
  }

  return "";
}

/**
 * 2つの日付の差を日数で返す
 */
function dateDifferenceDays(dateA, dateB) {
  if (!dateA || !dateB) return null;

  const a = Date.parse(dateA + "T00:00:00Z");
  const b = Date.parse(dateB + "T00:00:00Z");

  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  return Math.abs(Math.round((a - b) / 86400000));
}



/**
 * 照合履歴を1件記録する
 *
 * @param {Object} data 履歴データ
 * @return {Object} 記録結果
 */
function appendReconciliationHistory(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("照合履歴");

  if (!sheet) {
    throw new Error(
      "照合履歴シートがありません。先にシートを準備してください。"
    );
  }

  const headers = [
    "履歴ID",
    "操作日時",
    "操作",
    "口座科目CD",
    "明細ID",
    "家計簿固有ID",
    "利用日",
    "利用先",
    "金額"
  ];

  // ヘッダーを確認
  const existingHeaders = sheet
    .getRange(1, 1, 1, headers.length)
    .getDisplayValues()[0];

  const validHeaders = headers.every(
    (header, index) => existingHeaders[index] === header
  );

  if (!validHeaders) {
    throw new Error("照合履歴シートのヘッダーが正しくありません。");
  }

  // 必須項目を確認
  if (
    !data ||
    !data.operation ||
    !data.accountCode ||
    !data.statementId ||
    !data.ledgerId
  ) {
    throw new Error("照合履歴に必要なデータが不足しています。");
  }

  const now = new Date();

  const historyId =
    Utilities.formatDate(
      now,
      Session.getScriptTimeZone(),
      "yyyyMMddHHmmssSSS"
    ) +
    "-" +
    Utilities.getUuid();

  const row = [
    historyId,
    now,
    data.operation,
    Number(data.accountCode),
    String(data.statementId),
    String(data.ledgerId),
    data.date || "",
    data.place || "",
    data.amount ?? ""
  ];

  sheet.appendRow(row);

  return {
    success: true,
    historyId: historyId
  };
}

function formatReconciliationDate(value) {
  if (!value) return "";

  const date = value instanceof Date
    ? value
    : new Date(value);

  if (isNaN(date.getTime())) {
    return String(value);
  }

  return Utilities.formatDate(
    date,
    Session.getScriptTimeZone(),
    "yyyy-MM-dd"
  );
}

function formatReconciliationDateTime(value) {
  if (!value) return "";

  const date = value instanceof Date
    ? value
    : new Date(value);

  if (isNaN(date.getTime())) {
    return String(value);
  }

  return Utilities.formatDate(
    date,
    Session.getScriptTimeZone(),
    "yyyy-MM-dd HH:mm:ss"
  );
}







/**
 * 登録・更新用の入力値を検証する。
 */
function validateBalanceConfirmPayload_(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("入力データがありません。");
  }

  const accountCode = Number(payload.accountCode);
  const confirmedBalance = Number(payload.confirmedBalance);
  const date = String(payload.date || "").trim();

  if (
    !Number.isInteger(accountCode) ||
    accountCode < 100 ||
    accountCode > 299
  ) {
    throw new Error("口座を選択してください。");
  }

  if (
    payload.confirmedBalance === "" ||
    payload.confirmedBalance === null ||
    payload.confirmedBalance === undefined ||
    !Number.isFinite(confirmedBalance)
  ) {
    throw new Error("確定残高を正しく入力してください。");
  }

  // 0円は有効な確定残高
  parseBalanceConfirmDate_(date);

  return {
    accountCode: accountCode,
    date: date,
    confirmedBalance: confirmedBalance,
    memo: String(payload.memo || "")
  };
}


/**
 * YYYY-MM-DDをDateに変換し、日付の妥当性を検証する。
 */
function parseBalanceConfirmDate_(dateString) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(
    String(dateString || "")
  );

  if (!match) {
    throw new Error("日付はYYYY-MM-DD形式で指定してください。");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new Error("存在しない日付です。");
  }

  date.setHours(0, 0, 0, 0);
  return date;
}


/**
 * 確定残高用の1行を作成する。
 * シートのA:T、20列に対応。
 */
function createBalanceConfirmRow_(options) {
  const row = options.row;
  const date = options.date;

  return [
    `=YEAR(B${row})`,                              // A 年
    date,                                          // B 日付
    options.no,                                    // C No.
    `=EOMONTH(B${row},0)`,                         // D 月末
    options.code,                                  // E 科目CD
    getGroup(options.code),                        // F グループ
    getDaiKamokuName(options.code),                // G 大科目
    getSyoKamokuName(options.code),                // H 小科目
    options.amount,                                // I 金額
    "",                                            // J 相手先
    options.memo,                                  // K メモ
    options.timestamp,                             // L 更新日時
    options.inputter,                              // M 入力者
    false,                                         // N 確認チェック
    options.confirmedBalance,                      // O 確定残高
    `=TEXT(B${row},"YYYYMMDD")&TEXT(C${row},"00")&TEXT(E${row},"000")`, // P 固有ID
    `=MID(P${row},1,10)`,                          // Q ペアID
    "",                                            // R 予備
    "",                                            // S 照合結果
    ""                                             // T 確認日時
  ];
}


/**
 * Q列のペアIDから確定残高の2行を特定する。
 */
function findBalanceConfirmPairRows_(pairId) {
  const data = sSh.getDataRange().getValues();
  const rows = [];

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][16] || "").trim() === pairId) {
      rows.push({
        sheetRow: i + 1,
        values: data[i]
      });
    }
  }

  if (rows.length !== 2) {
    throw new Error(
      `確定残高の行数が不正です。ペアID: ${pairId}、行数: ${rows.length}`
    );
  }

  return rows;
}