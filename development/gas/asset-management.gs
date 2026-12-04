/**
 * 資産管理機能（初期実装）
 * 既存の家計簿シートは変更せず、資産管理専用シートのみを利用する。
 */
const ASSET_SHEETS_V1 = {
  '資産マスタ': ['資産ID','資産名','資産クラス','詳細分類','所有者','資金由来','金融機関','口座区分','通貨','取得日','管理開始日','管理状態','登録元','備考','登録日時','更新日時'],
  '資産取引台帳': ['取引ID','資産ID','取引日','受渡日','取引種別','金額','数量','単価','手数料','税金','通貨','為替レート','円換算額','関連資産ID','家計簿連携ID','取込元','取込元レコードID','登録日時'],
  '資産評価履歴': ['評価ID','資産ID','評価日','評価額（円）','外貨評価額','通貨','為替レート','保有数量','単価','取得原価','評価損益','評価元','評価元レコードID','記録区分','登録日時'],
  '資産将来予定': ['予定ID','資産ID','予定種別','予定日','金額','通貨','入出金区分','確実性区分','繰返区分','状態','条件・注記','登録日時','更新日時'],
  '為替履歴': ['為替ID','取得日','通貨','円換算レート','取得元','登録日時'],
  '資産連携履歴': ['連携ID','資産ID','連携元システム','連携元シート','連携元レコードID','連携種別','連携状態','連携日時','備考']
};

function setupAssetManagementSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const created = [];
  Object.keys(ASSET_SHEETS_V1).forEach(name => {
    let sheet = ss.getSheetByName(name);
    if (sheet) return;
    sheet = ss.insertSheet(name);
    const headers = ASSET_SHEETS_V1[name];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    created.push(name);
  });
  return { created, message: '既存シートは変更していません。' };
}

function getAssetManagementList_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const master = ss.getSheetByName('資産マスタ');
  const history = ss.getSheetByName('資産評価履歴');
  if (!master || !history) return { error: '資産管理シートが未作成です。先に初期設定を実行してください。' };

  const masterRows = master.getLastRow() > 1 ? master.getRange(2, 1, master.getLastRow() - 1, 16).getValues() : [];
  const historyRows = history.getLastRow() > 1 ? history.getRange(2, 1, history.getLastRow() - 1, 15).getValues() : [];
  const latest = {};
  historyRows.forEach(row => {
    const id = String(row[1] || '');
    const date = row[2] instanceof Date ? row[2] : new Date(row[2]);
    if (!id || isNaN(date.getTime())) return;
    if (!latest[id] || date > latest[id].date) {
      latest[id] = { date, value: Number(row[3] || 0) };
    }
  });

  return masterRows.filter(row => row[0]).map(row => {
    const id = String(row[0]);
    const val = latest[id];
    return {
      assetId: id, assetName: String(row[1] || ''), assetClass: String(row[2] || ''),
      detailClass: String(row[3] || ''), owner: String(row[4] || ''), source: String(row[5] || ''),
      institution: String(row[6] || ''), accountType: String(row[7] || ''), currency: String(row[8] || 'JPY'),
      acquisitionDate: assetDateString_(row[9]), managementStartDate: assetDateString_(row[10]),
      status: String(row[11] || '保有中'), note: String(row[13] || ''),
      latestValue: val ? val.value : null,
      valuationDate: val ? assetDateString_(val.date) : ''
    };
  });
}

function saveAssetMaster_(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('資産マスタ');
  if (!sheet) throw new Error('資産管理シートが未作成です。先に初期設定を実行してください。');
  const name = String(data.assetName || '').trim();
  if (!name) throw new Error('資産名は必須です。');
  if (!String(data.assetId || '').trim() && data.initialValue !== '' && data.initialValue !== undefined) {
    const initialCheck = Number(data.initialValue);
    if (!isFinite(initialCheck) || initialCheck < 0) throw new Error('初期評価額は0以上の数値で入力してください。');
  }

  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    const now = new Date();
    const id = String(data.assetId || '').trim() || Utilities.getUuid();
    const last = sheet.getLastRow();
    const values = last > 1 ? sheet.getRange(2, 1, last - 1, 16).getValues() : [];
    const index = values.findIndex(row => String(row[0]) === id);
    const createdAt = index >= 0 ? values[index][14] : now;
    const row = [id, name, data.assetClass || 'その他', data.detailClass || '', data.owner || '雅ちゃん',
      data.source || '', data.institution || '', data.accountType || '', data.currency || 'JPY',
      assetParseDate_(data.acquisitionDate), assetParseDate_(data.managementStartDate),
      data.status || '保有中', '資産管理画面', data.note || '', createdAt, now];
    if (index >= 0) sheet.getRange(index + 2, 1, 1, 16).setValues([row]);
    else sheet.appendRow(row);

    if (index < 0 && data.initialValue !== '' && data.initialValue !== undefined) {
      const initial = Number(data.initialValue);
      addAssetValuation_({ assetId: id, valuationDate: data.managementStartDate || data.acquisitionDate || now,
        valueJpy: initial, currency: data.currency || 'JPY', source: '初期登録', recordType: '随時' });
    }
    return { assetId: id, updated: index >= 0 };
  } finally { lock.releaseLock(); }
}

function addAssetValuation_(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const master = ss.getSheetByName('資産マスタ');
  const history = ss.getSheetByName('資産評価履歴');
  if (!master || !history) throw new Error('資産管理シートが未作成です。');
  const assetId = String(data.assetId || '').trim();
  if (!assetId) throw new Error('資産IDは必須です。');
  const masterIds = master.getLastRow() > 1 ? master.getRange(2, 1, master.getLastRow() - 1, 1).getValues().flat().map(String) : [];
  if (!masterIds.includes(assetId)) throw new Error('指定された資産が見つかりません。');
  const amount = Number(data.valueJpy);
  if (data.valueJpy === '' || !isFinite(amount) || amount < 0) throw new Error('評価額は0以上の数値で入力してください。');
  const date = assetParseDate_(data.valuationDate) || new Date();
  const cost = data.costBasis === '' || data.costBasis === undefined ? '' : Number(data.costBasis);
  const id = Utilities.getUuid();
  history.appendRow([id, assetId, date, amount, data.foreignValue || '', data.currency || 'JPY',
    data.fxRate || '', data.quantity || '', data.unitPrice || '', cost,
    cost === '' ? '' : amount - cost, data.source || '手入力', data.sourceRecordId || '',
    data.recordType || '随時', new Date()]);
  return { valuationId: id, assetId, valueJpy: amount };
}

function assetParseDate_(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) throw new Error('日付の形式が正しくありません。');
  return date;
}
function assetDateString_(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  return isNaN(date.getTime()) ? String(value) : Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

/** 月末時点の最新評価額を月末スナップショットとして保存する。 */
function createAssetMonthEndSnapshot(targetDate) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const history = ss.getSheetByName('資産評価履歴');
  if (!history) throw new Error('資産評価履歴シートがありません。');
  const base = targetDate ? assetParseDate_(targetDate) : new Date();
  const monthEnd = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  const last = history.getLastRow();
  if (last < 2) return 0;
  const rows = history.getRange(2, 1, last - 1, 15).getValues();
  const latest = new Map();
  rows.forEach(row => {
    const date = row[2] instanceof Date ? row[2] : new Date(row[2]);
    if (!row[1] || isNaN(date.getTime()) || date > monthEnd) return;
    const old = latest.get(String(row[1]));
    if (!old || date > old.date) latest.set(String(row[1]), { date, row });
  });
  const tz = Session.getScriptTimeZone();
  const monthKey = Utilities.formatDate(monthEnd, tz, 'yyyy-MM-dd');
  const existing = new Set(rows.filter(row => row[13] === '月末').map(row => {
    const d = row[2] instanceof Date ? row[2] : new Date(row[2]);
    return String(row[1]) + '|' + Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  }));
  const additions = [];
  latest.forEach(({ row }) => {
    if (existing.has(String(row[1]) + '|' + monthKey)) return;
    additions.push([Utilities.getUuid(), row[1], monthEnd, row[3], row[4], row[5], row[6], row[7], row[8], row[9], row[10], row[11], row[12], '月末', new Date()]);
  });
  if (additions.length) history.getRange(history.getLastRow() + 1, 1, additions.length, 15).setValues(additions);
  return additions.length;
}
