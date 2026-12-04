/**
 * 松井証券CSVを雅ちゃん・和くんの両方から取引台帳へ取り込む。
 * 既存19列の取引台帳レイアウトは変更しない。
 * 所有者は「取込元」列に記録する貼付シート名で識別する。
 */
function importMatsuiNisaCsvToLedger() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ledgerName = '取引台帳';
  const sourceNames = ['雅ちゃん松井証券CSV貼付', '和くん松井証券CSV貼付'];
  const csvHeaders = [
    '取引成立日', '受渡日', '取引区分', '決済区分',
    '銘柄名', '口座区分', '分配金コース', '取引数量',
    '約定単価', '取引金額', '手数料', '税込分配金',
    '所得税', '地方税', '受渡金額', '現金残高'
  ];
  const ledgerHeaders = ['取引ID', ...csvHeaders, '取込元', '登録日時'];
  const ledger = ss.getSheetByName(ledgerName);
  if (!ledger) throw new Error('取引台帳シートが見つかりません：' + ledgerName);

  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    if (ledger.getLastRow() === 0) {
      ledger.getRange(1, 1, 1, ledgerHeaders.length).setValues([ledgerHeaders]);
      ledger.setFrozenRows(1);
    } else {
      const actual = ledger.getRange(1, 1, 1, ledgerHeaders.length).getDisplayValues()[0];
      if (JSON.stringify(actual) !== JSON.stringify(ledgerHeaders)) {
        throw new Error('取引台帳の見出しが想定と異なります。既存列を変更せず、見出しを確認してください。');
      }
    }

    function normalize(value, index) {
      if (value instanceof Date && !isNaN(value.getTime())) {
        return Utilities.formatDate(value, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
      }
      if (value === '' || value === null) return '';
      const s = String(value).trim();
      if ((index === 0 || index === 1) && /^\d{8}$/.test(s)) return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);
      if (/^-?\d+(?:\.\d+)?$/.test(s)) return String(Number(s));
      return s;
    }
    function keyFor(ownerSheet, row) {
      return JSON.stringify([ownerSheet, ...row.map((v,i) => normalize(v,i))]);
    }
    function makeId(key, occurrence) {
      const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, key + '#' + occurrence, Utilities.Charset.UTF_8);
      return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/g, '');
    }

    // 既存データを「所有者シート名＋取引内容」で数える。同じ取引でも夫婦間で重複排除しない。
    const existingCounts = new Map();
    const last = ledger.getLastRow();
    if (last >= 2) {
      ledger.getRange(2, 1, last - 1, ledgerHeaders.length).getValues().forEach(r => {
        const row = r.slice(1, 17);
        const ownerSource = r[17] || '';
        if (!row.some(v => v !== '' && v !== null)) return;
        const k = keyFor(ownerSource, row);
        existingCounts.set(k, (existingCounts.get(k) || 0) + 1);
      });
    }

    let totalCsv = 0, totalAdded = 0, totalDuplicate = 0;
    const importedSheets = [];
    const errors = [];
    sourceNames.forEach(sourceName => {
      const source = ss.getSheetByName(sourceName);
      if (!source) { errors.push(sourceName + '：シートがありません'); return; }
      if (source.getLastRow() < 2) return; // 未貼付のシートはスキップ
      const headers = source.getRange(1,1,1,csvHeaders.length).getDisplayValues()[0].map(v => String(v).trim());
      if (JSON.stringify(headers) !== JSON.stringify(csvHeaders)) {
        errors.push(sourceName + '：CSV見出しが想定と異なるため未処理');
        return;
      }
      const rows = source.getRange(2,1,source.getLastRow()-1,csvHeaders.length).getValues()
        .filter(r => r.some(v => v !== '' && v !== null));
      if (!rows.length) return;
      const incomingCounts = new Map();
      const add = [];
      const now = new Date();
      rows.forEach(row => {
        const k = keyFor(sourceName, row);
        const occurrence = (incomingCounts.get(k) || 0) + 1;
        incomingCounts.set(k, occurrence);
        const existing = existingCounts.get(k) || 0;
        if (occurrence <= existing) { totalDuplicate++; return; }
        add.push([makeId(k, occurrence), ...row, sourceName, now]);
      });
      if (add.length) {
        ledger.getRange(ledger.getLastRow()+1,1,add.length,ledgerHeaders.length).setValues(add);
        totalAdded += add.length;
      }
      totalCsv += rows.length;
      totalDuplicate += 0;
      // 正常に見出し・データを読み取れた貼付シートだけをクリア
      source.clearContents();
      importedSheets.push(sourceName);
    });
    if (errors.length) throw new Error('一部のCSVは取り込まれていません。\n' + errors.join('\n') + '\n正常処理済み：' + importedSheets.join('、'));
    if (!totalCsv) throw new Error('取り込み対象のCSVデータがありません。雅ちゃん・和くんの貼付シートを確認してください。');
    SpreadsheetApp.getUi().alert('松井証券CSV取込完了\n\n対象取引：' + totalCsv + '件\n新規登録：' + totalAdded + '件\n重複スキップ：' + totalDuplicate + '件\n取込元：' + importedSheets.join('、'));
  } finally {
    lock.releaseLock();
  }
}
