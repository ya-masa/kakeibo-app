const MATSUI_HISTORY_HEADERS_ = [
  '取得日',
  '評価日',
  '所有者',
  '証券会社',
  '口座区分',
  '資産クラス',
  '銘柄名',
  '基準価額',
  '平均取得単価',
  '個別元本',
  '評価額',
  '保有数量',
  '評価損益',
  '損益率（％）',
  '分配金コース',
  '照会チェック',
  '照会結果'
];

const MATSUI_OLD_HEADERS_ = [
  '取得日',
  '所有者',
  '証券会社',
  '口座区分',
  '資産クラス',
  '銘柄名',
  '基準価額',
  '平均取得単価',
  '個別元本',
  '評価額',
  '保有数量',
  '評価損益',
  '損益率（％）',
  '分配金コース'
];


/**
 * 評価額履歴を17列構成にする。
 * 旧14列なら既存データを保持して列を挿入する。
 * 既に17列なら何もしない。
 */
function ensureMatsuiHistorySchema_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('評価額履歴');

  if (!sheet) {
    sheet = ss.insertSheet('評価額履歴');
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, 17)
      .setValues([MATSUI_HISTORY_HEADERS_]);
    return sheet;
  }

  const width = Math.max(sheet.getLastColumn(), 17);
  const actual = sheet.getRange(1, 1, 1, width)
    .getDisplayValues()[0];

  const isNew = MATSUI_HISTORY_HEADERS_.every(
    (v, i) => actual[i] === v
  );

  if (isNew) return sheet;

  const isOld = MATSUI_OLD_HEADERS_.every(
    (v, i) => actual[i] === v
  );

  if (!isOld) {
    throw new Error(
      '評価額履歴の見出しが旧14列・新17列のどちらとも一致しません。' +
      '列を手作業で変更せず、1行目と既存データを確認してください。'
    );
  }

  // B列に評価日を挿入
  sheet.insertColumnBefore(2);

  // O列の後ろに照会チェック・照会結果を挿入
  sheet.insertColumnsAfter(15, 2);

  sheet.getRange(1, 1, 1, 17)
    .setValues([MATSUI_HISTORY_HEADERS_]);

  return sheet;
}


/**
 * 銘柄名の表記揺れを正規化する。
 */
function MatsuiNormalizeProductName_(value) {
  const compact = String(value || '')
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/[()（）]/g, '');

  const product = MatsuiReportClassifyProduct_(compact);
  return product ? product.name : compact;
}


/**
 * 数値を照合用の数値に変換する。
 */
function MatsuiComparableNumber_(value) {
  if (value === '' || value == null) return null;

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  const text = String(value)
    .normalize('NFKC')
    .replace(/,/g, '')
    .replace(/[￥¥円％%]/g, '')
    .replace(/\s/g, '')
    .trim();

  if (!text || /^[-－—]$/.test(text)) return null;

  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}


function MatsuiNumbersEqual_(a, b) {
  const x = MatsuiComparableNumber_(a);
  const y = MatsuiComparableNumber_(b);

  return x !== null && y !== null && x === y;
}


/**
 * 取得日が新しい履歴行を選ぶ。
 * rowsの要素は { index, row }。
 */
function MatsuiNewestHistoryEntry_(rows) {
  if (!rows.length) return null;

  return rows.reduce((best, item) => {
    const currentDate = MatsuiReportDateKey_(item.row[0]);
    const bestDate = MatsuiReportDateKey_(best.row[0]);

    return currentDate >= bestDate ? item : best;
  });
}

/**
 * 照合履歴シートを準備する
 *
 * ・シートがなければ新規作成
 * ・空のシートならヘッダーを設定
 * ・既存の履歴データは削除しない
 * ・想定外のヘッダーがある場合はエラーにする
 */
function prepareReconciliationHistorySheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetName = "照合履歴";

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

  let sheet = ss.getSheetByName(sheetName);

  // シートがなければ新規作成
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }

  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();

  // 完全に空のシートならヘッダーを設定
  if (lastRow === 0 || lastColumn === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, headers.length);

    return {
      success: true,
      message: "照合履歴シートを準備しました。"
    };
  }

  // 既存のヘッダーを確認
  const existingHeaders = sheet
    .getRange(1, 1, 1, headers.length)
    .getDisplayValues()[0];

  const isValidHeader = headers.every(
    (header, index) => existingHeaders[index] === header
  );

  if (!isValidHeader) {
    throw new Error(
      "照合履歴シートのヘッダーが想定と異なります。" +
      "既存データを保護するため、ヘッダーは変更していません。"
    );
  }

  // ヘッダーが正しければ既存データを維持
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, headers.length);

  return {
    success: true,
    message: "照合履歴シートを確認しました。既存データは変更していません。"
  };
}
