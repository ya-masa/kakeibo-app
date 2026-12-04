function myfunction(){
  monthlyStartBalance(2021,6);
  //console.log(findRowById(2026100301524));
}

//-------------------
// 固定費を自動入力
// 毎日深夜に実行
//-------------------
function monthlyAction() {

  // 科目コードマップを作成
  const kamokuMap = buildKamokuCDMap();

  // 固定費一覧を取得
  const monDat = monSh.getDataRange().getValues();
  const headers = monDat.shift();

  // 見出し名から列番号を取得
  const col = {};
  headers.forEach((header, index) => {
    col[String(header).trim()] = index;
  });

  // 必要な見出しを確認
  const requiredHeaders = [
    '日', '科目CD1', '金額', '科目CD2',
    '店', '内容', '頻度'
  ];


  for (const header of requiredHeaders) {
    if (col[header] === undefined) {
      throw new Error('固定費一覧に「' + header + '」列がありません');
    }
  }



  const today = new Date();
  const thisMonth = today.getMonth() + 1;
  const todayDate = today.getDate();
  const monthCol = col[thisMonth + '月'];

  if (monthCol === undefined) {
    throw new Error(thisMonth + '月の列がありません');
  }

  const timeStamp = new Date();
  const fDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  // 締め日：当月末日
  const closingDate = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0
  );

  // 固定費一覧を順番に確認
  for (let i = 0; i < monDat.length; i++) {

    const row = monDat[i];

    // 日付と今月の〇を確認
    if (
      Number(row[col['日']]) !== todayDate ||
      row[monthCol] !== '〇'
    ) {
      continue;
    }

    // 科目CD・金額などを取得
    const kamokuCode1 = row[col['科目CD1']];
    const kingaku1 = Number(row[col['金額']]);
    const kamokuCode2 = row[col['科目CD2']];
    const aite = row[col['店']];
    const naiyo = row[col['内容']];

    // 必須データの確認
    if (
      kamokuCode1 === '' ||
      kamokuCode2 === '' ||
      row[col['金額']] === '' ||
      !Number.isFinite(kingaku1)
    ) {
      console.log(
        '固定費一覧の' + (i + 2) + '行目は登録をスキップしました'
      );
      continue;
    }
  
    // 科目コードマップから取得
    const info1 = kamokuMap[String(kamokuCode1).trim()];
    const info2 = kamokuMap[String(kamokuCode2).trim()];

    if (!info1 || !info2) {
      console.log('科目コードが見つかりません：' +
        kamokuCode1 + ' / ' + kamokuCode2);
      continue;
    }
    const daiKamoku1 = info1.daiKamoku;
    const syoKamoku1 = info1.syoKamoku;
    const group1 = info1.group;

    const daiKamoku2 = info2.daiKamoku;
    const syoKamoku2 = info2.syoKamoku;
    const group2 = info2.group;

    // 登録する行番号
    const lastRow = sSh.getLastRow();
    const sShRow = lastRow + 1;
    const siharaiRow = lastRow + 2;

    // 2行追加
    sSh.insertRowsAfter(lastRow, 2);

    // Noを取得
    const dateNo = nMaxIfs(fDate);

    // 2行分のデータを作成
    const makeRecord = (
      rowNo,
      kamokuCode,
      daiKamoku,
      syoKamoku,
      group,
      kingaku
    ) => {

      const record = Array(16).fill('');

      // A：年
      record[0] = fDate.getFullYear();

      // B：日付
      record[1] = fDate;

      // C：No
      record[2] = dateNo;

      // D：締め日
      record[3] = closingDate;

      // E：科目コード
      record[4] = kamokuCode;

      // F：グループ
      record[5] = group;

      // G：大項目
      record[6] = daiKamoku;

      // H：小項目
      record[7] = syoKamoku;

      // I：金額
      record[8] = kingaku;

      // J：支払い先
      record[9] = aite;

      // K：内容
      record[10] = naiyo;

      // L：タイムスタンプ
      record[11] = timeStamp;

      // M：入力者
      record[12] = 'Newシステム';

      // N：確認チェック
      record[13] = false;

      // O：未使用

      // P：並べ替えID
      // シートに数式を設定する
      return record;
    };

    // 支出側
    const record1 = makeRecord(
      sShRow,
      kamokuCode1,
      daiKamoku1,
      syoKamoku1,
      group1,
      kingaku1
    );

    // 口座側
    const record2 = makeRecord(
      siharaiRow,
      kamokuCode2,
      daiKamoku2,
      syoKamoku2,
      group2,
      -kingaku1
    );

    // A～O列を一括登録
    sSh.getRange(sShRow, 1, 1, 15)
      .setValues([record1.slice(0, 15)]);

    sSh.getRange(siharaiRow, 1, 1, 15)
      .setValues([record2.slice(0, 15)]);

    // P列：固有ID
    sSh.getRange(sShRow, 16).setFormula(
      '=TEXT(B' + sShRow +
      ',"YYYYMMDD")&TEXT(C' + sShRow +
      ',"00")&TEXT(E' + sShRow + ',"000")'
    );

    sSh.getRange(siharaiRow, 16).setFormula(
      '=TEXT(B' + siharaiRow +
      ',"YYYYMMDD")&TEXT(C' + siharaiRow +
      ',"00")&TEXT(E' + siharaiRow + ',"000")'
    );
    //Q列：ペアID
    sSh.getRange(sShRow, 17).setFormula(
      '=TEXT(B' + sShRow +
      ',"YYYYMMDD")&TEXT(C' + sShRow +
      ',"00")'
    );
    sSh.getRange(siharaiRow, 17).setFormula(
      '=TEXT(B' + siharaiRow +
      ',"YYYYMMDD")&TEXT(C' + siharaiRow +
      ',"00")'
    );
    console.log(
      '固定費登録：' + row[col['頻度']] +
      ' / ' + aite + ' / ' + kingaku1
    );
  }

  // 仕分けシートを並べ替え
  const lastRow = sSh.getLastRow();

  if (lastRow > 1) {
    sSh.getRange(
      2, 1,
      lastRow - 1,
      sSh.getLastColumn()
    ).sort([
      { column: 16, ascending: true }
    ]);
  }
}




//-------------------
//月初処理
//-------------------
function monthlyStartAction(){

  //スプレッドシートを並べ替え
  kSh.getRange(1, 1, kSh.getLastRow(), kSh.getLastColumn()).activate();
  kSh.getActiveRange().offset(1, 0, kSh.getActiveRange().getNumRows() - 1).sort([{column:1, ascending: true}]);
  let kDat=kSh.getDataRange().getValues();
  let maxCell;

  for (i=0;i<=kDat.length-1;i++){
    if(kDat[i][0]===300){
      maxCell=i;
      break;
    }
  }
  
  //行挿入
  let inputCell = sSh.getLastRow()+1;
  sSh.insertRowsAfter(inputCell-1,maxCell+2);

  //最終行を取得
  let sShLastRow = sSh.getLastRow();

  //科目をコピー＆ペースト
  kSh.getRange(2, 1, maxCell, 4)
    .copyTo(
      sSh.getRange(inputCell, 5, maxCell, 4),
      SpreadsheetApp.CopyPasteType.PASTE_VALUES,
      false
    );
  //科目に色付け
  sSh.getRange(inputCell,5,maxCell,8).activate();
  sSh.getActiveRangeList().setBackground('#fff2cc'); 

  const timeStamp = new Date();// 入力日時
  const fDate = new Date();// 日付
  //const fDate =new Date(2024,3,1);
  const kDate = new Date(fDate.getFullYear(),fDate.getMonth(),fDate.getDate()-1);

  console.log(kDate);

  //ID入力
  sSh.getRange(inputCell, 1, maxCell+2, 1).setFormula('=YEAR(B'+ inputCell +')');

  // 日付
  sSh.getRange(inputCell, 2, maxCell, 1).setValue(fDate);
  sSh.getRange(sShLastRow-1, 2, 1, 1).setValue(kDate);
  sSh.getRange(sShLastRow, 2, 1, 1).setValue(kDate);
  
  // No.
  sSh.getRange(inputCell, 3, maxCell, 1).setValue(00);
  sSh.getRange(sShLastRow-1, 3, 1, 1).setValue(98);
  sSh.getRange(sShLastRow, 3, 1, 1).setValue(99);

  // 締め日
  sSh.getRange(inputCell, 4, maxCell, 1).setValue(new Date(fDate.getFullYear(), fDate.getMonth() + 1, 0));
  sSh.getRange(sShLastRow-1, 4, 1, 1).setValue(new Date(kDate.getFullYear(), kDate.getMonth() + 1, 0));
  sSh.getRange(sShLastRow, 4, 1, 1).setValue(new Date(kDate.getFullYear(), kDate.getMonth() + 1, 0));

  // 固有ID：P列
  sSh.getRange(inputCell, 16, maxCell + 2, 1)
    .setFormulaR1C1(
      '=TEXT(RC2,"yyyymmdd")&TEXT(RC3,"00")&TEXT(RC5,"000")'
    );

  // ペアID：Q列
  sSh.getRange(inputCell, 17, maxCell + 2, 1)
    .setFormulaR1C1(
      '=TEXT(RC2,"yyyymmdd")&TEXT(RC3,"00")'
    );

  //タイムスタンプ 
  sSh.getRange(inputCell, 12, maxCell, 1).setValue(timeStamp);
  sSh.getRange(sShLastRow-1, 12, 1, 1).setValue(timeStamp);
  sSh.getRange(sShLastRow, 12, 1, 1).setValue(timeStamp);

  //店
  sSh.getRange(inputCell, 10, maxCell, 1).setValue(fDate.getMonth()+1 + '月初期値');
  sSh.getRange(sShLastRow-1, 10, 1, 1).setValue(kDate.getMonth()+1 + '月末値');
  sSh.getRange(sShLastRow, 10, 1, 1).setValue(kDate.getMonth()+1 + '月末値');
  
  
  //入力者
  sSh.getRange(inputCell, 13, maxCell, 1).setValue('月初自動入力');
  sSh.getRange(sShLastRow-1, 13, 1, 1).setValue('月末自動入力');
  sSh.getRange(sShLastRow, 13, 1, 1).setValue('月末自動入力');

  //スプレッドシートを並べ替え
  sSh.getRange(1, 1, sSh.getLastRow(), sSh.getLastColumn()).activate();
  sSh.getActiveRange().offset(1, 0, sSh.getActiveRange().getNumRows() - 1).sort([{column:16, ascending: true}]);

  //月初残高を入力
  monthlyStartBalance();
}




//-------------------
 // 月初00の残高を再計算（高速化版）
 //
 // ・口座ごとに残高をMapで管理
 // ・家計簿データは1回走査
 // ・変更した行だけ書き込み
 // ・固有ID順が前提
 //-------------------
function monthlyStartBalance(startYear, startMonth) {

  const startedAt = Date.now();
  const timeStamp = new Date();

  // -------------------
  // 計算開始年月
  // startMonth は1～12
  // -------------------
  if (startYear === undefined || startMonth === undefined) {
    const today = new Date();
    startYear = today.getFullYear();
    startMonth = today.getMonth() + 1;
  }

  startYear = Number(startYear);
  startMonth = Number(startMonth);

  if (
    !Number.isInteger(startYear) ||
    !Number.isInteger(startMonth) ||
    startMonth < 1 ||
    startMonth > 12
  ) {
    throw new Error('計算開始年月が正しくありません');
  }

  const calcMonthSerial =
    startYear * 12 + startMonth - 1;

  function getMonthSerial(date) {
    return date.getFullYear() * 12 + date.getMonth();
  }

  function isTargetMonth(date) {
    return (
      date instanceof Date &&
      getMonthSerial(date) >= calcMonthSerial
    );
  }

  // -------------------
  // データ取得
  // A～T列を一括取得
  // -------------------
  const lastRow = sSh.getLastRow();

  if (lastRow <= 1) return;

  const data = sSh
    .getRange(1, 1, lastRow, 20)
    .getValues();

  // -------------------
  // 口座一覧取得
  // 各種リスト A列
  // 100～299のみ
  // -------------------
  const kSh = SpreadsheetApp
    .getActive()
    .getSheetByName('各種リスト');

  if (!kSh) {
    throw new Error('各種リストシートがありません');
  }

  const kLastRow = kSh.getLastRow();

  const accountCodes = new Set();

  if (kLastRow > 0) {

    const codeData = kSh
      .getRange(1, 1, kLastRow, 1)
      .getValues();

    for (const row of codeData) {

      const code = Number(row[0]);

      if (
        Number.isInteger(code) &&
        code >= 100 &&
        code < 300
      ) {
        accountCodes.add(code);
      }
    }
  }

  // -------------------
  // 口座残高
  // 全口座0スタート
  // -------------------
  const balances = new Map();
  const started = new Set();

  for (const code of accountCodes) {
    balances.set(code, 0);
  }

  // -------------------
  // 月別純資産
  // -------------------
  const monthNetAssets = new Map();
  const netAssetRows = new Map();

  // -------------------
  // 前月の月初00の照合状態
  // -------------------
  const zeroStatusMap = new Map();

  function statusKey(code, monthSerial) {
    return code + ':' + monthSerial;
  }

  // -------------------
  // 変更行だけを記録
  // -------------------
  const changed = {
    category: new Set(),
    amount: new Set(),
    timestamp: new Set(),
    check: new Set()
  };

  // -------------------
  // 値の変換
  // -------------------
  function toNumber(value) {

    if (
      value === '' ||
      value === null ||
      value === undefined
    ) {
      return 0;
    }

    const result = Number(value);

    return Number.isFinite(result) ? result : 0;
  }

  function hasConfirmedBalance(value) {

    if (
      value === '' ||
      value === null ||
      value === undefined
    ) {
      return false;
    }

    return Number.isFinite(Number(value));
  }

  // -------------------
  // 値が変わる場合だけ更新
  // -------------------
  function setCell(rowIndex, colIndex, value, changedSet) {

    const oldValue = data[rowIndex][colIndex];

    let same = oldValue === value;

    if (
      oldValue instanceof Date &&
      value instanceof Date
    ) {
      same = oldValue.getTime() === value.getTime();
    }

    if (same) return;

    data[rowIndex][colIndex] = value;
    changedSet.add(rowIndex);
  }

  // -------------------
  // ペアIDから499・599の行を探す
  //
  // 固有ID順では同じペアの2行は隣接する
  // -------------------
  function findCategoryPairIndex(index, pairId) {

    if (
      pairId === '' ||
      pairId === null ||
      pairId === undefined
    ) {
      return -1;
    }

    const key = String(pairId);

    const candidates = [index - 1, index + 1];

    for (const candidate of candidates) {

      if (candidate < 1 || candidate >= lastRow) {
        continue;
      }

      const row = data[candidate];

      if (String(row[16] ?? '') !== key) {
        continue;
      }

      const code = Number(row[4]);

      if (code === 499 || code === 599) {
        return candidate;
      }
    }

    return -1;
  }
  
  // -------------------
  // 499・599の科目情報を先に取得
  // 各種リストの読み込みは1回だけ
  // -------------------
  const adjustmentKamokuInfo = getKamokuInfoPair(499, 599);

  // ==================================================
  // メイン処理
  // 家計簿データを1回だけ走査
  // ==================================================
  for (let i = 1; i < lastRow; i++) {

    const row = data[i];

    const date = row[1];

    if (!(date instanceof Date)) continue;

    const monthSerial = getMonthSerial(date);

    const no = Number(row[2]);
    const code = Number(row[4]);

    // -------------------
    // 純資産300の月初00
    // -------------------
    if (code === 300 && no === 0) {

      if (
        isTargetMonth(date) &&
        !netAssetRows.has(monthSerial)
      ) {
        netAssetRows.set(monthSerial, i);
      }

      continue;
    }

    // -------------------
    // 口座以外はスキップ
    // -------------------
    if (!accountCodes.has(code)) continue;

    // 98・99は計算対象外
    if (no === 98 || no === 99) continue;

    let balance = balances.get(code) || 0;

    // ==================================================
    // 初期値がない口座
    // ==================================================
    if (!started.has(code)) {

      // 最初の00が来るまで何もしない
      if (no !== 0) continue;

      // 初期残高を設定
      balance = toNumber(row[8]);

      balances.set(code, balance);
      started.add(code);

      // 初期00の更新日時
      if (isTargetMonth(date)) {

        setCell(
          i,
          11,
          timeStamp,
          changed.timestamp
        );

        setCell(
          i,
          12,
          '00入力スクリプト',
          changed.timestamp
        );
      }

      // 月別純資産に加算
      if (isTargetMonth(date)) {

        monthNetAssets.set(
          monthSerial,
          (monthNetAssets.get(monthSerial) || 0) + balance
        );
      }

      // 照合状態を保存
      zeroStatusMap.set(
        statusKey(code, monthSerial),
        row[18]
      );

      continue;
    }

    // ==================================================
    // 2回目以降の月初00
    // ==================================================
    if (no === 0) {

      if (isTargetMonth(date)) {

        // 現在残高を書き出す
        setCell(
          i,
          8,
          balance,
          changed.amount
        );

        setCell(
          i,
          11,
          timeStamp,
          changed.timestamp
        );

        setCell(
          i,
          12,
          '00入力スクリプト',
          changed.timestamp
        );

        // -------------------
        // 前月の照合状態
        // -------------------
        const previousStatus = zeroStatusMap.get(
          statusKey(code, monthSerial - 1)
        ) ?? null;

        const currentYear = date.getFullYear();
        const currentMonth = date.getMonth();

        const currentCheckedDate = getLastCheckedDate_(
          data,
          code,
          currentYear,
          currentMonth
        );

        let lastCheckedDate = currentCheckedDate;

        if (!lastCheckedDate) {

          if (previousStatus instanceof Date) {

            lastCheckedDate = previousStatus;

          } else if (
            previousStatus === '確認履歴なし'
          ) {

            lastCheckedDate = '確認履歴なし';

          } else {

            lastCheckedDate = getLastCheckedDateBefore_(
              data,
              code,
              currentYear,
              currentMonth
            );

            if (!lastCheckedDate) {
              lastCheckedDate = '確認履歴なし';
            }
          }
        }

        setCell(
          i,
          18,
          lastCheckedDate,
          changed.check
        );

        setCell(
          i,
          19,
          timeStamp,
          changed.check
        );
      }

      // 月別純資産に加算
      if (isTargetMonth(date)) {

        monthNetAssets.set(
          monthSerial,
          (monthNetAssets.get(monthSerial) || 0) + balance
        );
      }

      // 現在月の照合状態を保存
      zeroStatusMap.set(
        statusKey(code, monthSerial),
        row[18]
      );

      continue;
    }

    // ==================================================
    // 確定残高
    // ==================================================
    const confirmedBalance = row[14];

    if (hasConfirmedBalance(confirmedBalance)) {

      const categoryIndex = findCategoryPairIndex(
        i,
        row[16]
      );

      // 499・599の相手側がある場合だけ処理
      if (categoryIndex !== -1) {

        const confirmed = Number(confirmedBalance);

        // 確定残高との差額
        const adjustmentAmount = confirmed - balance;

        if (isTargetMonth(date)) {

          // 口座側の金額
          setCell(
            i,
            8,
            adjustmentAmount,
            changed.amount
          );

          // 費目側の金額（逆符号）
          setCell(
            categoryIndex,
            8,
            -adjustmentAmount,
            changed.amount
          );

          // 499・599の切り替え
          const categoryCode =
            adjustmentAmount < 0 ? 599 : 499;

          if (
            Number(data[categoryIndex][4]) !== categoryCode
          ) {

            const categoryInfo =
              categoryCode === 499
                ? adjustmentKamokuInfo.kamoku1
                : adjustmentKamokuInfo.kamoku2;
                
            data[categoryIndex][4] = categoryCode;
            data[categoryIndex][5] = categoryInfo.group;
            data[categoryIndex][6] = categoryInfo.dai;
            data[categoryIndex][7] = categoryInfo.syo;

            changed.category.add(categoryIndex);
          }
        }

        // 確定残高に置き換える
        balance = confirmed;

        balances.set(code, balance);

        continue;
      }
    }

    // ==================================================
    // 通常取引
    // ==================================================
    balance += toNumber(row[8]);

    balances.set(code, balance);
  }

  // ==================================================
  // 純資産300の月初00を更新
  // 月別集計済みなので全件検索はしない
  // ==================================================
  for (const [monthSerial, rowIndex] of netAssetRows) {

    const totalNetAsset =
      monthNetAssets.get(monthSerial) || 0;

    const netAssetAmount = -totalNetAsset;

    setCell(
      rowIndex,
      8,
      netAssetAmount,
      changed.amount
    );

    setCell(
      rowIndex,
      11,
      timeStamp,
      changed.timestamp
    );

    setCell(
      rowIndex,
      12,
      '00入力スクリプト',
      changed.timestamp
    );
  }

  // ==================================================
  // 変更行だけをまとめて書き込む
  //
  // 近い行はまとめて書き込む
  // 離れた行は別の範囲として書き込む
  // ==================================================
  function writeChangedRows(rowSet, startCol, width) {

    if (rowSet.size === 0) return;

    const indexes = Array.from(rowSet).sort(
      (a, b) => a - b
    );

    // 3行以内の隙間はまとめる
    const MAX_GAP = 3;

    let start = indexes[0];
    let end = indexes[0];

    function writeBlock(startIndex, endIndex) {

      const output = [];

      for (
        let i = startIndex;
        i <= endIndex;
        i++
      ) {
        output.push(
          data[i].slice(
            startCol - 1,
            startCol - 1 + width
          )
        );
      }

      sSh.getRange(
        startIndex + 1,
        startCol,
        output.length,
        width
      ).setValues(output);
    }

    for (let i = 1; i < indexes.length; i++) {

      const current = indexes[i];

      if (current <= end + MAX_GAP + 1) {

        end = current;

      } else {

        writeBlock(start, end);

        start = current;
        end = current;
      }
    }

    writeBlock(start, end);
  }

  // 科目コード・名称
  writeChangedRows(changed.category, 5, 4);

  // 金額
  writeChangedRows(changed.amount, 9, 1);

  // タイムスタンプ・入力者
  writeChangedRows(changed.timestamp, 12, 2);

  // 照合結果・確認日時
  writeChangedRows(changed.check, 19, 2);

  console.log(
    '月初残高計算完了：' +
    startYear + '年' +
    startMonth + '月から最終月まで'
  );

  console.log(
    '処理時間：' +
    (Date.now() - startedAt) +
    'ms'
  );
}




//-------------------
// 口座の最終チェック対象日を取得
//-------------------
function getLastCheckedDate_(data, accountCode, year, monthIndex) {
  let latestDate = null;

  for (let i = 1; i < data.length; i++) {
    const row = data[i];

    const date = row[1];           // B：日付
    const no = Number(row[2]);    // C：No.
    const code = Number(row[4]);  // E：科目CD
    const result = row[18];       // S：照合結果
    const checkedAt = row[19];    // T：確認日時

    if (!(date instanceof Date)) continue;
    if (code !== accountCode) continue;

    // 指定年月の取引だけ
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== monthIndex
    ) continue;

    // 月初・月末の自動行を除外
    if (no === 0 || no === 98 || no === 99) continue;

    // 照合結果と確認日時が両方ある行だけ
    if (result === '' || result === null) continue;
    if (!(checkedAt instanceof Date)) continue;

    // 照合した取引の日付の最大値
    if (latestDate === null || date > latestDate) {
      latestDate = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
      );
    }
  }

  return latestDate;
}




//-------------------
// 指定年月より前の最終チェック対象日を取得
//-------------------
function getLastCheckedDateBefore_(data, accountCode, year, monthIndex) {
  const limitDate = new Date(year, monthIndex, 1);
  let latestDate = null;

  for (let i = 1; i < data.length; i++) {
    const row = data[i];

    const date = row[1];          // B：日付
    const no = Number(row[2]);   // C：No.
    const code = Number(row[4]); // E：科目CD
    const result = row[18];      // S：照合結果
    const checkedAt = row[19];   // T：確認日時

    if (!(date instanceof Date)) continue;
    if (code !== accountCode) continue;
    if (date >= limitDate) continue;

    if (no === 0 || no === 98 || no === 99) continue;
    if (result === '' || result === null) continue;
    if (!(checkedAt instanceof Date)) continue;

    if (latestDate === null || date > latestDate) {
      latestDate = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
      );
    }
  }

  return latestDate;
}






//旧データ置換用
//勘定科目から大項目・小項目を書き出す
function inputKamoku() {
  const book = SpreadsheetApp.getActiveSpreadsheet();

  // 各種リストを辞書化
  const sheet = book.getSheetByName("各種リスト");
  const kValues = sheet.getDataRange().getValues();
  const labels = kValues.shift();

  const kamokuIndex = labels.indexOf("勘定科目");
  const largeIndex = labels.indexOf("大項目");
  const smallIndex = labels.indexOf("小項目");

  const map = {};
  kValues.forEach(row => {
    map[row[kamokuIndex]] = {
      large: row[largeIndex],
      small: row[smallIndex]
    };
  });

  // 仕訳シートを読み込み
  const ss = book.getSheetByName("siwake");
  const sValues = ss.getDataRange().getValues();
  const sLabels = sValues.shift();

  const sKamokuIndex = sLabels.indexOf("勘定科目");
  const sLargeIndex = sLabels.indexOf("大項目");
  const sSmallIndex = sLabels.indexOf("小項目");
  console.log("svalues.length:"+sValues.length);
  // 全行を一括で書き換え
  for (let i = 0; i < sValues.length; i++) {
    const kamoku = sValues[i][sKamokuIndex];
    if (map[kamoku]) {
      sValues[i][sLargeIndex] = map[kamoku].large;
      sValues[i][sSmallIndex] = map[kamoku].small;
    }
  }

  // 一括書き込み（高速）
  sSh.getRange(2, 1, sValues.length, sValues[0].length).setValues(sValues);
}