
/**
 * 松井証券（自分のNISA）のCSVを取引台帳へ取り込む
 *
 * ・既存の取引台帳は消さない
 * ・同じ取引の重複登録を防ぐ
 * ・取引台帳が空なら見出しを自動作成する
 */
function importMatsuiNisaCsvToLedger() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const sourceName = '雅ちゃん松井証券CSV貼付';
  const ledgerName = '取引台帳';

  const source = ss.getSheetByName(sourceName);
  const ledger = ss.getSheetByName(ledgerName);

  if (!source) {
    throw new Error('CSV貼付用シートが見つかりません：' + sourceName);
  }
  if (!ledger) {
    throw new Error('取引台帳シートが見つかりません：' + ledgerName);
  }

  // CSVの見出し16項目
  const csvHeaders = [
    '取引成立日', '受渡日', '取引区分', '決済区分',
    '銘柄名', '口座区分', '分配金コース', '取引数量',
    '約定単価', '取引金額', '手数料', '税込分配金',
    '所得税', '地方税', '受渡金額', '現金残高'
  ];

  // 取引台帳の見出し
  const ledgerHeaders = [
    '取引ID',
    ...csvHeaders,
    '取込元',
    '登録日時'
  ];

  // CSV貼付用シートの見出しを確認
  if (source.getLastRow() < 2) {
    throw new Error('CSV貼付用シートに取引データがありません。');
  }

  const sourceHeaders = source
    .getRange(1, 1, 1, csvHeaders.length)
    .getDisplayValues()[0]
    .map(v => v.trim());

  if (JSON.stringify(sourceHeaders) !== JSON.stringify(csvHeaders)) {
    throw new Error(
      'CSVの見出しが想定と異なります。1行目を確認してください。'
    );
  }

  // 取引台帳が空なら見出しを作成
  if (ledger.getLastRow() === 0) {
    ledger.getRange(1, 1, 1, ledgerHeaders.length)
      .setValues([ledgerHeaders]);
    ledger.setFrozenRows(1);
  } else {
    const currentHeaders = ledger
      .getRange(1, 1, 1, ledgerHeaders.length)
      .getDisplayValues()[0];

    if (
      JSON.stringify(currentHeaders) !==
      JSON.stringify(ledgerHeaders)
    ) {
      throw new Error(
        '取引台帳の見出しが想定と異なります。'
      );
    }
  }

  // CSVの取引データを取得
  const sourceData = source
    .getRange(2, 1, source.getLastRow() - 1, csvHeaders.length)
    .getValues()
    .filter(row => row.some(v => v !== '' && v !== null));

  if (sourceData.length === 0) {
    throw new Error('取り込める取引データがありません。');
  }

  // 日付・数値などの表記ゆれを整えて照合用キーを作る
  function normalizeValue(value, index) {
    if (value instanceof Date && !isNaN(value.getTime())) {
      return Utilities.formatDate(
        value,
        ss.getSpreadsheetTimeZone(),
        'yyyy-MM-dd'
      );
    }

    if (value === '' || value === null) return '';

    let text = String(value).trim();

    // 取引成立日・受渡日は YYYYMMDD 形式にも対応
    if (
      (index === 0 || index === 1) &&
      /^\d{8}$/.test(text)
    ) {
      return text.slice(0, 4) + '-' +
        text.slice(4, 6) + '-' + text.slice(6, 8);
    }

    // 数値の 2000 と文字列の "2000" を同じ値として扱う
    if (/^-?\d+(?:\.\d+)?$/.test(text)) {
      return String(Number(text));
    }

    return text;
  }

  function makeKey(row) {
    return JSON.stringify(
      row.map((value, index) => normalizeValue(value, index))
    );
  }

  function makeId(key, occurrence) {
    const digest = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      key + '#' + occurrence,
      Utilities.Charset.UTF_8
    );

    return Utilities.base64EncodeWebSafe(digest)
      .replace(/=+$/g, '');
  }

  // 既存の取引台帳を読み込む
  const existingCounts = new Map();
  const lastRow = ledger.getLastRow();

  if (lastRow >= 2) {
    const existingData = ledger
      .getRange(2, 2, lastRow - 1, csvHeaders.length)
      .getValues();

    existingData.forEach(row => {
      if (!row.some(v => v !== '' && v !== null)) return;

      const key = makeKey(row);
      existingCounts.set(
        key,
        (existingCounts.get(key) || 0) + 1
      );
    });
  }

  // 重複を確認し、未登録の取引だけを作る
  const incomingCounts = new Map();
  const rowsToAdd = [];
  let duplicateCount = 0;

  const registeredAt = new Date();

  sourceData.forEach(row => {
    const key = makeKey(row);
    const occurrence = (incomingCounts.get(key) || 0) + 1;
    incomingCounts.set(key, occurrence);

    const alreadyRegistered = existingCounts.get(key) || 0;

    // 同一内容の取引が複数ある場合も、件数単位で照合
    if (occurrence <= alreadyRegistered) {
      duplicateCount++;
      return;
    }

    rowsToAdd.push([
      makeId(key, occurrence),
      ...row,
      sourceName,
      registeredAt
    ]);
  });

  // まとめて追加
  if (rowsToAdd.length > 0) {
    const startRow = ledger.getLastRow() + 1;

    ledger.getRange(
      startRow,
      1,
      rowsToAdd.length,
      ledgerHeaders.length
    ).setValues(rowsToAdd);
  }
  
  // 取込完了後、CSV貼付用シートを全クリア
  source.clearContents();

  // 結果を表示
  SpreadsheetApp.getUi().alert(
    'CSV取込完了\n\n' +
    'CSVの取引件数：' + sourceData.length + '件\n' +
    '新規登録：' + rowsToAdd.length + '件\n' +
    '重複スキップ：' + duplicateCount + '件'
  );
}


