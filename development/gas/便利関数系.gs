// 固有IDからsiwakeシートの行番号を取得
function findRowById(id) {

  const sSh = SpreadsheetApp.getActive().getSheetByName("siwake");
  const data = sSh.getDataRange().getValues();

  // 1行目から「固有ID」の列を探す
  const labels = data[0];
  const idIndex = labels.indexOf("固有ID");

  if (idIndex === -1) {
    throw new Error("siwakeシートに「固有ID」列がありません");
  }

  // 固有IDを文字列として比較
  const targetId = String(id);

  for (let i = 1; i < data.length; i++) {

    if (String(data[i][idIndex]) === targetId) {
      return i + 1;   // シートの行番号
    }
  }

  // 見つからなかった場合
  return null;
}

//-------------------
// 科目コードマップを作成
//-------------------
function buildKamokuCDMap() {

  const sheet = SpreadsheetApp.getActiveSpreadsheet()
    .getSheetByName("各種リスト");

  const values = sheet.getDataRange().getValues();
  const headers = values.shift();

  const col = {};
  headers.forEach((header, index) => {
    col[String(header).trim()] = index;
  });

  const map = {};

  values.forEach(row => {

    const code = String(row[col['科目CD']]).trim();

    if (!code) return;

    map[code] = {
      daiKamoku: row[col['大項目']],
      syoKamoku: row[col['小項目']],
      group: row[col['グループ']]
    };

  });

  return map;
}


//科目コードの辞書を作る
function buildKamokuMap() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("各種リスト"); // ← 辞書シート名
  const values = sheet.getDataRange().getValues();

  const labels = values.shift(); // 1行目（ヘッダー）
  const largeIndex = labels.indexOf("大項目");
  const smallIndex = labels.indexOf("小項目");
  const codeIndex = labels.indexOf("科目CD");

  const map = {};

  values.forEach(row => {
    const large = row[largeIndex];
    const small = row[smallIndex];
    const code = String(row[codeIndex]);

    if (!large || !small) return; // 空行はスキップ

    map[`${large}-${small}`] = code;
  });

  return map;
}





// ------------------------------
//全データをJSON形式に変換する
// ------------------------------
function getAllRecords(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  const labels = values.shift();

  const records = [];
  for (const value of values) {
    if (value.join("") === "") continue; // ← 空行スキップ

    const record = {};
    labels.forEach((label, index) => {
      const cell = value[index];

      // 日付なら文字列に変換
      if (cell instanceof Date) {
        record[label] = Utilities.formatDate(cell, "Asia/Tokyo", "yyyy-MM-dd");
      } else {
        record[label] = cell;
      }
    });
    records.push(record);
  }

  return records;
}











//大項目・小項目から科目CDを返す
function getKamokuCode(large , small){
  // シートを読む
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("各種リスト");
  const values = sheet.getDataRange().getValues();
  const labels = values.shift();

  // 絞り込む列を取得
  const kamokuCDIndex = labels.indexOf("科目CD");
  const largeIndex = labels.indexOf("大項目");
  const smallIndex = labels.indexOf("小項目");

  //　
  values.forEach((row, index) => {
    if(row[largeIndex]===large && row[smallIndex]===small){
      return row[kamokuCDIndex];
    }
  });
    //該当がなかった時
    return 700;
  }




/**
 * 科目CDからグループ・大項目・小項目を取得
 * 2科目分をまとめて取得する
 *
 * 各種リスト：
 * A列：科目CD
 * B列：グループ
 * C列：大項目
 * D列：小項目
 */
//-------------------
// 2科目の情報をまとめて取得
// kamoku2 が null でも動作する
//-------------------
function getKamokuInfoPair(kamokuCode1, kamokuCode2) {

  const kSh = SpreadsheetApp
    .getActive()
    .getSheetByName('各種リスト');

  if (!kSh) {
    throw new Error('各種リストシートがありません');
  }

  const lastRow = kSh.getLastRow();

  const emptyInfo = {
    group: '',
    dai: '',
    syo: ''
  };

  const result = {
    kamoku1: { ...emptyInfo },
    kamoku2: { ...emptyInfo }
  };

  if (lastRow === 0) return result;

  const data = kSh
    .getRange(1, 1, lastRow, 4)
    .getValues();

  const targets = [
    { code: kamokuCode1, key: 'kamoku1' },
    { code: kamokuCode2, key: 'kamoku2' }
  ];

  for (const target of targets) {

    if (
      target.code === null ||
      target.code === undefined ||
      target.code === ''
    ) {
      continue;
    }

    const code = Number(target.code);

    const row = data.find(
      r => Number(r[0]) === code
    );

    if (row) {
      result[target.key] = {
        group: row[1],
        dai: row[2],
        syo: row[3]
      };
    }
  }

  return result;
}


//科目cdから非表示を返す
function getHihyouji(kamokuCode){
  
  const kSh = SpreadsheetApp.getActive().getSheetByName("各種リスト");
  kData = kSh.getDataRange().getValues();
  kMaxRow = kData.length;
  kMaxCol = kData[0].length;
  if(!kamokuCode){  
    return "";
  }else{
    for (let kRow=0;kRow<kMaxRow;kRow++){
      if(kData[kRow][0] == kamokuCode){
        return kData[kRow][4];
      }
    }
  }
}

// 各種リストを1回読み込み、科目CDから非表示を取得する関数を作る
function createHihyoujiMap() {
  const kSh = SpreadsheetApp.getActive().getSheetByName("各種リスト");
  const kData = kSh.getDataRange().getValues();

  const map = new Map();

  for (let i = 0; i < kData.length; i++) {
    map.set(String(kData[i][0]), kData[i][4]);
  }

  return map;
}


// 固有IDから、その取引の対象行を取得
function findPairRowsById(id) {

  const sSh = SpreadsheetApp.getActive().getSheetByName("siwake");
  const data = sSh.getDataRange().getValues();

  const labels = data[0];

  const idIndex = labels.indexOf("固有ID");
  const pairIdIndex = labels.indexOf("ペアID");

  if (idIndex === -1) {
    throw new Error("siwakeシートに「固有ID」列がありません");
  }

  if (pairIdIndex === -1) {
    throw new Error("siwakeシートに「ペアID」列がありません");
  }

  const targetId = String(id);

  let targetRow = -1;
  let pairId = "";

  // 固有IDから対象行を探す
  for (let i = 1; i < data.length; i++) {

    if (String(data[i][idIndex]) === targetId) {
      targetRow = i + 1;
      pairId = String(data[i][pairIdIndex]).trim();
      break;
    }
  }

  if (targetRow === -1) {
    return [];
  }

  // ペアIDが空なら対象行だけ返す
  if (!pairId) {
    return [targetRow];
  }

  // 同じペアIDの行を取得
  const pairRows = [];

  for (let i = 1; i < data.length; i++) {

    if (String(data[i][pairIdIndex]).trim() === pairId) {
      pairRows.push(i + 1);
    }
  }

  return pairRows;
}


//前後の行を調べてペアの行番号を返す
function findPairRow(sShRow) {
  const lastRow = sSh.getLastRow();
  // P列の値取得
  const baseP = String(sSh.getRange(sShRow, 16).getValue());

  // 日付＋通し番号部分
  const pairKey = baseP.substring(0, 10);

  // P列を一括取得
  const pValues = sSh.getRange(1, 16, lastRow, 1).getValues();

  for (let i = 0; i < pValues.length; i++) {

    const row = i + 1;

    // 自分自身は除外
    if (row === sShRow) continue;

    const p = String(pValues[i][0]);

    if (p.substring(0, 10) === pairKey) {
      return row;
    }
  }

  return null;
}





/**
 * 使用した科目とお店の表示順を更新
 *
 * 各種リスト：
 * A列：科目CD
 * E列：表示順（数字）または非表示（TRUE）
 *
 * 100～299：1～99
 * 400～499：3001～3999
 * 500～599：2001～2999
 *
 * 各種リストの読み込みは1回
 * 書き込みは変更箇所のみ
 */
function updateUsageOrder(kamokuCode1, kamokuCode2, shopName) {

  const sheet = SpreadsheetApp.getActiveSpreadsheet()
    .getSheetByName("各種リスト");

  if (!sheet) {
    throw new Error("各種リストシートが見つかりません");
  }

  // 各種リストを1回だけ取得
  const values = sheet.getDataRange().getValues();

  if (values.length < 2) return;

  const headers = values[0];
  const codeIndex = headers.indexOf("科目CD");
  const orderIndex = 4;
  const shopStartIndex = headers.indexOf("お店1");

  if (codeIndex === -1) {
    throw new Error("各種リストに科目CD列がありません");
  }

  if (shopStartIndex === -1) {
    throw new Error("各種リストにお店1列がありません");
  }

  // 表示順が変更された行だけ記録
  const changedOrderRows = new Set();

  // お店が変更された行
  let changedShopRow = -1;

  // ----------------------------------
  // 科目の表示順を更新
  // ----------------------------------
  function updateKamoku(codeValue) {

    if (codeValue === "" || codeValue == null) return;

    const code = Number(codeValue);

    let minOrder;
    let maxOrder;

    if (code >= 100 && code <= 299) {
      minOrder = 1;
      maxOrder = 99;

    } else if (code >= 400 && code <= 499) {
      minOrder = 3001;
      maxOrder = 3999;

    } else if (code >= 500 && code <= 599) {
      minOrder = 2001;
      maxOrder = 2999;

    } else {
      return;
    }

    // 対象科目を検索
    const targetIndex = values.findIndex((row, index) =>
      index > 0 && Number(row[codeIndex]) === code
    );

    if (targetIndex === -1) return;

    const targetValue = values[targetIndex][orderIndex];

    // 非表示は対象外
    if (targetValue === true) return;

    // ----------------------------------
    // 表示順が空欄なら最後尾に追加
    // ----------------------------------
    if (targetValue === "" || targetValue === null) {

      let lastOrder = minOrder - 1;

      for (let i = 1; i < values.length; i++) {

        const value = values[i][orderIndex];

        if (
          typeof value === "number" &&
          Number.isFinite(value) &&
          value >= minOrder &&
          value <= maxOrder
        ) {
          lastOrder = Math.max(lastOrder, value);
        }
      }

      if (lastOrder >= maxOrder) {
        throw new Error(
          "表示順の上限に達しています。科目CD：" + code
        );
      }

      values[targetIndex][orderIndex] = lastOrder + 1;
      changedOrderRows.add(targetIndex);

      return;
    }

    // ----------------------------------
    // 現在の表示順を確認
    // ----------------------------------
    const targetOrder = Number(targetValue);

    if (
      !Number.isFinite(targetOrder) ||
      targetOrder < minOrder ||
      targetOrder > maxOrder
    ) {
      return;
    }

    // 最上位なら何もしない
    if (targetOrder === minOrder) return;

    // ----------------------------------
    // 直前の順位を検索
    // ----------------------------------
    let previousIndex = -1;
    let previousOrder = -Infinity;

    for (let i = 1; i < values.length; i++) {

      if (i === targetIndex) continue;

      const value = values[i][orderIndex];

      if (value === "" || value === null || value === true) {
        continue;
      }

      const order = Number(value);

      if (
        Number.isFinite(order) &&
        order > minOrder &&
        order < targetOrder &&
        order > previousOrder
      ) {
        previousOrder = order;
        previousIndex = i;
      }
    }

    if (previousIndex === -1) return;

    // 表示順を交換
    values[targetIndex][orderIndex] = previousOrder;
    values[previousIndex][orderIndex] = targetOrder;

    changedOrderRows.add(targetIndex);
    changedOrderRows.add(previousIndex);
  }

  // 科目1 → 科目2の順番を維持
  updateKamoku(kamokuCode1);
  updateKamoku(kamokuCode2);

  // ----------------------------------
  // お店の表示順を更新
  // ----------------------------------
  function updateShop(codeValue, shopValue) {

    if (
      shopValue == null ||
      String(shopValue).trim() === ""
    ) {
      return;
    }

    const code = Number(codeValue);
    const name = String(shopValue).trim();

    const targetIndex = values.findIndex((row, index) =>
      index > 0 && Number(row[codeIndex]) === code
    );

    if (targetIndex === -1) return;

    // お店1～10を取得して空白を詰める
    let shops = values[targetIndex]
      .slice(shopStartIndex, shopStartIndex + 10)
      .filter(value =>
        value != null && String(value).trim() !== ""
      )
      .map(value => String(value).trim());

    const existingIndex = shops.indexOf(name);

    if (existingIndex >= 0) {

      // すでに左端なら何もしない
      if (existingIndex === 0) return;

      // 1つ左のお店と交換
      [shops[existingIndex - 1], shops[existingIndex]] =
        [shops[existingIndex], shops[existingIndex - 1]];

    } else {

      // 新しいお店を最後尾に追加
      shops.push(name);
    }

    // 最大10件
    shops = shops.slice(0, 10);

    while (shops.length < 10) {
      shops.push("");
    }

    // メモリ上のデータを更新
    for (let i = 0; i < 10; i++) {
      values[targetIndex][shopStartIndex + i] = shops[i];
    }

    changedShopRow = targetIndex;
  }

  // 科目2のお店を更新
  updateShop(kamokuCode2, shopName);

  // ----------------------------------
  // 表示順：変更されたセルだけ書き込み
  // ----------------------------------
  if (changedOrderRows.size > 0) {

    const rows = Array.from(changedOrderRows)
      .sort((a, b) => a - b);

    let start = rows[0];
    let end = rows[0];

    for (let i = 1; i <= rows.length; i++) {

      const current = rows[i];

      // 連続していれば範囲を延長
      if (current === end + 1) {
        end = current;
        continue;
      }

      // 連続した範囲だけまとめて書き込み
      const writeValues = [];

      for (let r = start; r <= end; r++) {
        writeValues.push([values[r][orderIndex]]);
      }

      sheet.getRange(
        start + 1,
        orderIndex + 1,
        writeValues.length,
        1
      ).setValues(writeValues);

      if (i < rows.length) {
        start = current;
        end = current;
      }
    }
  }

  // ----------------------------------
  // お店：変更された行だけ書き込み
  // ----------------------------------
  if (changedShopRow !== -1) {

    const shops = values[changedShopRow].slice(
      shopStartIndex,
      shopStartIndex + 10
    );

    sheet.getRange(
      changedShopRow + 1,
      shopStartIndex + 1,
      1,
      10
    ).setValues([shops]);
  }
}







//-------------------
// 指定日の次の通し番号を返す
//
// 同じ日のデータは2行で1ペアとする
//
// 固有ID順（日付＋No.＋科目CD）に
// 並んでいることを利用して二分探索する
//-------------------
function nMaxIfs(nFindDate) {
 //nFindDate="2026-11-01";
  const lastRow = sSh.getLastRow();

  if (lastRow < 2) return 1;

  // 検索対象の日付を YYYYMMDD の数値に変換
  const targetDate = new Date(nFindDate);

  if (isNaN(targetDate.getTime())) return 1;

  const targetKey =
    targetDate.getFullYear() * 10000 +
    (targetDate.getMonth() + 1) * 100 +
    targetDate.getDate();

  // B列の日付を取得（ヘッダー行を除く）
  const dates = sSh
    .getRange(2, 2, lastRow - 1, 1)
    .getValues();

  // 日付を YYYYMMDD の数値に変換
  function getDateKey(value) {

    if (!(value instanceof Date)) {
      return Number.POSITIVE_INFINITY;
    }

    return (
      value.getFullYear() * 10000 +
      (value.getMonth() + 1) * 100 +
      value.getDate()
    );
  }

  // -------------------
  // 対象日付の開始位置を探す
  // -------------------
  let low = 0;
  let high = dates.length;

  while (low < high) {

    const mid = Math.floor((low + high) / 2);
    const key = getDateKey(dates[mid][0]);

    if (key < targetKey) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  const startIndex = low;

  // -------------------
  // 対象日付の終了位置を探す
  // -------------------
  low = startIndex;
  high = dates.length;

  while (low < high) {

    const mid = Math.floor((low + high) / 2);
    const key = getDateKey(dates[mid][0]);

    if (key <= targetKey) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  const endIndex = low;

  // 対象日の行数
  const count = endIndex - startIndex;
  //console.log(Math.floor(count / 2) + 1);
  // 2行で1ペアなので、ペア数 + 1
  return Math.floor(count / 2) + 1;
}




  //列と行の入れ替え関数(保存版)
  const transpose = a=> a[0].map((_, c) => a.map(r => r[c]));

  //グラフを更新
  function setGlaph(souSyunyu,souSisyutsu){
      gSh.getRange('A3').setValue(souSyunyu);
      gSh.getRange('B3').setValue(souSisyutsu);     
  }

  function resetGlaph(){
    var range = gSh.getRange("A2:B3").getValues();
    var chart = gSh.getCharts()[0];
    var newchart =  chart
      .modify()
      .setChartType(Charts.ChartType.COLUMN)
      .build();
    gSh.updateChart(newchart);
  }



  /* 日付比較関数 
      2つの日付を比較し、trueまたはfalseを返す　　*/
  function isSameDate(date1, date2) {
    const dt1 = new Date(date1); // Dateオブジェクトに変換
    const dt2 = new Date(date2); // Dateオブジェクトに変換
    console.log(dt1.getDate()+"&"+dt2.getDate());
    console.log(dt1.getMonth()+"&"+dt2.getMonth());
    console.log(dt1.getFullYear()+"&"+dt2.getFullYear());
      if(dt1.getDate() === dt2.getDate() &&
      dt1.getMonth() === dt2.getMonth() &&
      dt1.getFullYear() === dt2.getFullYear()){  return (true);
    }else{ return false;
    }
  }

  /* 日付比較関数2 
      日付の配列から、合致した日付が配列の何番目かを返す　　*/
  function isSameDate2(date1, array) {
    const dt1 = new Date(date1); // Dateオブジェクトに変換
    let dt2=Date();
    let rtD =0;

    for(let n=1;n<array[0].length;n++){
      dt2 = new Date(array[0][n]);
      if(dt1.getDate() === dt2.getDate() &&
        dt1.getMonth() === dt2.getMonth() &&
        dt1.getFullYear() === dt2.getFullYear()){
          rtD=n+3;
          break;
      }
    }
    return (rtD)
  }


//PDFを更新してLINEにおくる
function pdfReportOutput() {
  updateReportSheet(); // レポート更新
  const pdfFile = exportReportAsPdf(); // PDF生成
  const pdfUrl = publishPdfAndGetUrl(pdfFile); // 公開URL取得
  sendPdfToIndividuals(pdfUrl); // 個人に送信
}

//
function publishPdfAndGetUrl(file) {
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

//ラインにファイルを送信
function sendPdfToIndividuals(pdfUrl) {
    const token = "hW3TyQe0PGk4Wxq/Ye+CMVLgBh7I7X2sJwvgZOSHtWSYXC0cF5WpXAhTmjrJ9kR0pnsMFzWL1f7gD0KUkJ6pV6qVCXzHAj+e1qXrKZgJwjcHMi8XJg16YiPdCW+t11YFVShA1T5gpwS/loU2/wtvZQdB04t89/1O/w1cDnyilFU="; // ← ここにアクセストークン
    const userIds = [
      "U301928215c55bd5e45de7c0684eb6ec8", // ← あなた
      //"USER_ID_2"  // ← 旦那さん
    ];

    const url = "https://api.line.me/v2/bot/message/push";

    userIds.forEach(userId => {
      const payload = {
        to: userId,
        messages: [
          {
            type: "file",
            originalContentUrl: pdfUrl,
            fileName: "月次レポート.pdf"
          }
        ]
      };

      UrlFetchApp.fetch(url, {
        method: "post",
        contentType: "application/json",
        headers: { "Authorization": "Bearer " + token },
        payload: JSON.stringify(payload)
      });
    });
  }




  //メルアドから名前のコードを返す
function getUserCode() {
let userCode;
let mailAddress = Session.getActiveUser().getUserLoginId();
  if(mailAddress=='smile.iwa.65@gmail.com'){
    userCode="m";
  }else{
    userCode='k';  
  }
return userCode;
}

//メルアドをゲット
function getUserAddress(){
let userName;
let mailAddress = Session.getActiveUser().getUserLoginId();
  return mailAddress;
}


//メルアドから名前のテキストを返す
function getUserName(){
let userName;
let mailAddress = Session.getActiveUser().getUserLoginId();
  if(mailAddress=='smile.iwa.65@gmail.com'){
    userName="まさこ";
  }else {
    userName='和くん';
  }
  return userName;
}





//実行URLを返すよ
function getDeployURL(){
  return ScriptApp.getService().getUrl();
}