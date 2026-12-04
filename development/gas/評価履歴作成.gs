/**
 * 松井証券 Web評価額の取り込み
 * 保存先：評価額履歴
 *
 * 履歴列：
 * 取得日、所有者、証券会社、口座区分、資産クラス、
 * 銘柄名、基準価額、平均取得単価、個別元本、
 * 評価額、保有数量、評価損益、損益率（％）、分配金コース
 */
function importMatsuiValuations() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();

  const sources = [
    { name: '雅ちゃん松井証券評価額貼付', owner: '雅ちゃん' },
    { name: '和くん松井証券評価額貼付', owner: '和くん' }
  ];

  const headers = [
    '取得日', '所有者', '証券会社', '口座区分', '資産クラス',
    '銘柄名', '基準価額', '平均取得単価', '個別元本',
    '評価額', '保有数量', '評価損益', '損益率（％）', '分配金コース'
  ];

  try {
    const missing = sources.filter(s => !ss.getSheetByName(s.name));

    if (missing.length) {
      throw new Error(
        '貼付シートが見つかりません：' +
        missing.map(s => s.name).join('、')
      );
    }

    const timeZone = ss.getSpreadsheetTimeZone();
    const today = new Date();
    const todayKey = Utilities.formatDate(today, timeZone, 'yyyy-MM-dd');
    const acquiredDate = new Date(
      Number(todayKey.slice(0, 4)),
      Number(todayKey.slice(5, 7)) - 1,
      Number(todayKey.slice(8, 10))
    );

    const history = MatsuiGetOrCreateHistorySheet_(
      ss, '評価額履歴', headers
    );

    const lastRow = history.getLastRow();
    const existing = lastRow >= 2
      ? history.getRange(2, 1, lastRow - 1, headers.length).getValues()
      : [];

    const rowByKey = new Map();

    existing.forEach((row, index) => {
      if (row.some(v => v !== '' && v != null)) {
        rowByKey.set(MatsuiWebHistoryKey_(row, timeZone), index);
      }
    });

    const working = existing.map(row => row.slice());
    const errors = [];
    let imported = 0;
    let updated = 0;

    sources.forEach(source => {
      const sheet = ss.getSheetByName(source.name);
      const lastSourceRow = sheet.getLastRow();

      if (lastSourceRow < 2) return;

      const data = sheet
        .getRange(2, 1, lastSourceRow - 1, 8)
        .getDisplayValues();

      data.forEach((r, index) => {
        if (!r[2].trim()) return;

        try {
          const base = r[3].split(/\r\n|\n|\r/).map(v => v.trim());
          const valuation = r[4].split(/\r\n|\n|\r/).map(v => v.trim());
          const profit = r[5].split(/\r\n|\n|\r/).map(v => v.trim());

          if (base.length < 3 || valuation.length < 2 || profit.length < 2) {
            throw new Error('4～6列目のセル内データが不足しています');
          }

          if (!r[1].trim() || !r[6].trim()) {
            throw new Error('資産クラスまたは口座区分が空欄です');
          }

          const record = [
            acquiredDate,
            source.owner,
            '松井証券',
            r[6].trim(),
            r[1].trim(),
            r[2].trim(),
            MatsuiParseNumber_(base[0]),
            MatsuiParseNumber_(base[1]),
            MatsuiParseNumber_(base[2]),
            MatsuiParseNumber_(valuation[0]),
            MatsuiParseNumber_(valuation[1]),
            MatsuiParseNumber_(profit[0]),
            MatsuiParseNumber_(profit[1]),
            r[7].trim()
          ];

          if (!record[5]) {
            throw new Error('銘柄名が空欄です');
          }

          const key = MatsuiWebHistoryKey_(record, timeZone);

          if (rowByKey.has(key)) {
            working[rowByKey.get(key)] = record;
            updated++;
          } else {
            rowByKey.set(key, working.length);
            working.push(record);
            imported++;
          }
        } catch (e) {
          errors.push(
            source.name + ' ' + (index + 2) + '行目：' + e.message
          );
        }
      });
    });

    // エラーがあれば、履歴への書き込みも貼付シートの消去もしない
    if (errors.length) {
      ui.alert(
        '取り込みを中止しました。履歴は更新していません。\n\n' +
        'エラー：' + errors.length + '件\n\n' +
        errors.join('\n')
      );
      return;
    }

    MatsuiWriteHistoryRows_(history, working, headers.length);

    // 全処理が正常終了した場合だけ貼付シートをクリア
    sources.forEach(source => {
      ss.getSheetByName(source.name).clear();
    });

    ui.alert(
      'Web評価額の取り込みが完了しました。\n\n' +
      '新規登録：' + imported + '件\n' +
      '既存データ更新：' + updated + '件\n' +
      '保存先：評価額履歴'
    );

  } catch (e) {
    ui.alert('取り込みを中止しました。\n\n' + e.message);
  }
}


/**
 * 松井証券 取引残高報告書PDFの取り込み
 * 保存先：PDF評価額履歴
 *
 * PDFの評価日をそのまま保存する。
 * Web履歴との照合は行わない。
 */
function importMatsuiReportToValuationHistory() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const pasteSheet = ss.getSheetByName('松井証券取引残高報告書貼付');

  if (!pasteSheet) {
    ui.alert('「松井証券取引残高報告書貼付」が見つかりません。');
    return;
  }

  const headers = [
    '取得日', '評価日', '所有者', '証券会社', '口座区分',
    '資産クラス', '銘柄名', '基準価額', '評価額',
    '保有数量', '分配金コース'
  ];

  try {
    const timeZone = ss.getSpreadsheetTimeZone();

    const lines = pasteSheet.getDataRange().getDisplayValues()
      .map(row => String(row[0] || '').normalize('NFKC').trim())
      .filter(line => line !== '');

    if (!lines.length) {
      throw new Error('貼り付けシートにデータがありません。');
    }

    const allText = lines.join('\n');
    const compactAll = allText.replace(/\s+/g, '');

    let owner = '';
    if (/山本雅子様/.test(compactAll)) {
      owner = '雅ちゃん';
    } else if (/山本和也様/.test(compactAll)) {
      owner = '和くん';
    } else {
      throw new Error('報告書の宛名から所有者を判定できませんでした。');
    }

    const sectionStart = lines.findIndex(
      line => line.includes('お預り証券残高')
    );

    if (sectionStart < 0) {
      throw new Error('「お預り証券残高」が見つかりません。');
    }

    const sectionText = lines.slice(sectionStart).join('\n');
    const dateMatch = sectionText.match(
      /(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日/
    );

    if (!dateMatch) {
      throw new Error('評価日を読み取れませんでした。');
    }

    const valuationDate = new Date(
      Number(dateMatch[1]),
      Number(dateMatch[2]) - 1,
      Number(dateMatch[3])
    );

    const reportDateKey = Utilities.formatDate(
      valuationDate, timeZone, 'yyyy-MM-dd'
    );

    const totalIndex = lines.findIndex(
      (line, index) =>
        index > sectionStart && line.includes('評価額合計')
    );

    if (totalIndex < 0) {
      throw new Error('報告書の「評価額合計」が見つかりません。');
    }

    const totalText = lines
      .slice(totalIndex, Math.min(totalIndex + 6, lines.length))
      .join(' ');

    const totalMatch = totalText.match(
      /評価額合計[\s\S]{0,100}?円[\s\S]{0,100}?([\d,]+)/
    );

    if (!totalMatch) {
      throw new Error('報告書の評価額合計を読み取れませんでした。');
    }

    const reportTotal = Number(totalMatch[1].replace(/,/g, ''));

    const isProductStart = line => {
      const s = line.normalize('NFKC').replace(/\s+/g, '');
      return (
        s.includes('ひふみプラス') ||
        s.includes('eMAXISSlim') ||
        s.includes('iFree新興国債券') ||
        s.includes('iシェアーズゴールド')
      );
    };

    const holdingLines = lines.slice(sectionStart, totalIndex);
    const starts = [];

    holdingLines.forEach((line, index) => {
      if (isProductStart(line)) starts.push(index);
    });

    if (!starts.length) {
      throw new Error('銘柄の開始位置を判定できませんでした。');
    }

    const acquiredDate = new Date();
    const holdings = [];

    for (let i = 0; i < starts.length; i++) {
      const start = starts[i];
      const end = i + 1 < starts.length
        ? starts[i + 1]
        : holdingLines.length;

      const blockLines = holdingLines.slice(start, end);
      const blockText = blockLines.join(' ');
      const compact = blockText
        .normalize('NFKC')
        .replace(/\s+/g, '');

      const quantityMatch = compact.match(/([\d,]+)口/);
      const yenMatches = [
        ...blockText.matchAll(/([\d,]+)\s*円/g)
      ].map(match => Number(match[1].replace(/,/g, '')));

      if (!quantityMatch && yenMatches.length === 0) continue;

      if (!quantityMatch || yenMatches.length < 2) {
        throw new Error(
          '数量・基準価額・評価額を読み取れない銘柄があります。\n' +
          blockText
        );
      }

      const quantity = Number(quantityMatch[1].replace(/,/g, ''));
      const unitPrice = yenMatches[0];
      const valuation = yenMatches[1];

      const product = MatsuiReportClassifyProduct_(compact);

      if (!product) {
        throw new Error(
          '銘柄名または資産クラスを判定できません。\n' + blockText
        );
      }

      let accountType = '';
      if (/特定口座/.test(compact)) {
        accountType = '特定口座';
      } else if (/N成長/.test(compact)) {
        accountType = 'NISA成長';
      } else if (/N積立/.test(compact)) {
        accountType = 'NISA積立';
      } else {
        throw new Error('口座区分を判定できません。\n' + blockText);
      }

      const distributionCourse = /分配金再投資コース/.test(compact)
        ? '分配金再投資コース'
        : '';

      holdings.push([
        acquiredDate,
        valuationDate,
        owner,
        '松井証券',
        accountType,
        product.assetClass,
        product.name,
        unitPrice,
        valuation,
        quantity,
        distributionCourse
      ]);
    }

    if (!holdings.length) {
      throw new Error('取り込める銘柄がありませんでした。');
    }

    const parsedTotal = holdings.reduce(
      (sum, row) => sum + Number(row[8] || 0),
      0
    );

    if (parsedTotal !== reportTotal) {
      throw new Error(
        '評価額合計が一致しません。\n' +
        '報告書：' + reportTotal.toLocaleString('ja-JP') + '円\n' +
        '読み取り：' + parsedTotal.toLocaleString('ja-JP') + '円\n\n' +
        '履歴は更新していません。'
      );
    }

    // 合計検証後にPDF専用の履歴を取得
    const history = MatsuiGetOrCreateHistorySheet_(
      ss, 'PDF評価額履歴', headers
    );

    const lastRow = history.getLastRow();
    const existing = lastRow >= 2
      ? history.getRange(2, 1, lastRow - 1, headers.length).getValues()
      : [];

    const working = existing.map(row => row.slice());
    const rowByKey = new Map();

    working.forEach((row, index) => {
      if (row.some(v => v !== '' && v != null)) {
        rowByKey.set(MatsuiPdfHistoryKey_(row, timeZone), index);
      }
    });

    let imported = 0;
    let updated = 0;

    holdings.forEach(record => {
      const key = MatsuiPdfHistoryKey_(record, timeZone);

      if (rowByKey.has(key)) {
        working[rowByKey.get(key)] = record;
        updated++;
      } else {
        rowByKey.set(key, working.length);
        working.push(record);
        imported++;
      }
    });

    MatsuiWriteHistoryRows_(history, working, headers.length);

    // 保存が完了した場合だけ貼付シートをクリア
    pasteSheet.clear();

    ui.alert(
      'PDF評価額の取り込みが完了しました。\n\n' +
      '所有者：' + owner + '\n' +
      '評価日：' + reportDateKey.replace(/-/g, '/') + '\n' +
      '銘柄数：' + holdings.length + '\n' +
      '新規登録：' + imported + '件\n' +
      '既存データ更新：' + updated + '件\n' +
      '評価額合計：' + parsedTotal.toLocaleString('ja-JP') + '円\n' +
      '保存先：PDF評価額履歴'
    );

  } catch (error) {
    ui.alert(
      'PDFの取り込みを中止しました。\n\n' +
      error.message +
      '\n\n貼り付けシートは消去していません。'
    );
  }
}


/**
 * 履歴シートの作成とヘッダー設定
 * 既存のデータ行は消去しない。
 */
function MatsuiGetOrCreateHistorySheet_(ss, sheetName, headers) {
  let sheet = ss.getSheetByName(sheetName);

  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.setFrozenRows(1);

  return sheet;
}


/**
 * 履歴データを書き込む
 */
function MatsuiWriteHistoryRows_(sheet, rows, columnCount) {
  if (!rows.length) return;

  sheet.getRange(2, 1, rows.length, columnCount).setValues(rows);
  sheet.getRange(2, 1, rows.length, 1).setNumberFormat('yyyy/mm/dd');

  // PDF履歴では評価日も日付形式にする
  if (sheet.getName() === 'PDF評価額履歴') {
    sheet.getRange(2, 2, rows.length, 1).setNumberFormat('yyyy/mm/dd');
  }
}


/**
 * Web履歴の重複判定キー
 * 取得日・所有者・証券会社・口座区分・銘柄名
 */
function MatsuiWebHistoryKey_(row, timeZone) {
  return [
    MatsuiDateKey_(row[0], timeZone),
    row[1],
    row[2],
    row[3],
    MatsuiCanonicalProductName_(row[5])
  ].join('|');
}


/**
 * PDF履歴の重複判定キー
 * 評価日・所有者・証券会社・口座区分・銘柄名
 */
function MatsuiPdfHistoryKey_(row, timeZone) {
  return [
    MatsuiDateKey_(row[1], timeZone),
    row[2],
    row[3],
    row[4],
    MatsuiCanonicalProductName_(row[6])
  ].join('|');
}


function MatsuiDateKey_(value, timeZone) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, timeZone, 'yyyy-MM-dd');
  }

  return String(value || '').trim();
}


/**
 * 銘柄名の表記ゆれを共通名称にまとめる
 */
function MatsuiCanonicalProductName_(value) {
  const compact = String(value || '')
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/[()（）]/g, '');

  const product = MatsuiReportClassifyProduct_(compact);
  return product ? product.name : compact;
}


/**
 * 表示文字列を数値に変換
 */
function MatsuiParseNumber_(value) {
  const s = String(value == null ? '' : value)
    .replace(/[¥￥円,%％\s,]/g, '')
    .trim();

  if (!s) return '';

  const n = Number(s);
  if (!Number.isFinite(n)) {
    throw new Error('数値に変換できません：' + value);
  }

  return n;
}


/**
 * 松井証券の銘柄名を共通名称と資産クラスに分類
 */
function MatsuiReportClassifyProduct_(compact) {
  const s = String(compact || '')
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/[()（）]/g, '');

  const rules = [
    {
      test: x => x.includes('ひふみプラス'),
      name: 'ひふみプラス',
      assetClass: '国内株式'
    },
    {
      test: x =>
        x.includes('eMAXISSlim') &&
        (x.includes('国内株式TOPIX') || x.includes('国内株式T')),
      name: 'eMAXIS Slim 国内株式TOPIX',
      assetClass: '国内株式'
    },
    {
      test: x =>
        x.includes('eMAXISSlim') &&
        (x.includes('先進株除日') || x.includes('先進国株式')),
      name: 'eMAXIS Slim 先進国株式',
      assetClass: '先進国株式'
    },
    {
      test: x =>
        x.includes('eMAXISSlim') && x.includes('全世界株式'),
      name: 'eMAXIS Slim 全世界株式',
      assetClass: '先進国株式'
    },
    {
      test: x =>
        x.includes('eMAXISSlim') && x.includes('新興国株式'),
      name: 'eMAXIS Slim 新興国株式',
      assetClass: '新興国株式'
    },
    {
      test: x =>
        x.includes('eMAXISSlim') && x.includes('国内債券'),
      name: 'eMAXIS Slim 国内債券',
      assetClass: '国内債券'
    },
    {
      test: x =>
        x.includes('eMAXISSlim') &&
        (x.includes('先進債除日') || x.includes('先進国債券')),
      name: 'eMAXIS Slim 先進国債券',
      assetClass: '先進国債券'
    },
    {
      test: x => x.includes('iFree新興国債券'),
      name: 'iFree 新興国債券インデックス',
      assetClass: '新興国債券'
    },
    {
      test: x =>
        x.includes('eMAXISSlim') && x.includes('国内リート'),
      name: 'eMAXIS Slim 国内リート',
      assetClass: '国内リート'
    },
    {
      test: x =>
        x.includes('eMAXISSlim') &&
        (x.includes('先進リ除日') || x.includes('先進国リート')),
      name: 'eMAXIS Slim 先進国リート',
      assetClass: '海外リート'
    },
    {
      test: x => x.includes('iシェアーズゴールド'),
      name: 'iシェアーズ ゴールドファンド',
      assetClass: 'コモディティ'
    }
  ];

  return rules.find(rule => rule.test(s)) || null;
}


