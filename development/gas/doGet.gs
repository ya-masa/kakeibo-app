// @ts-nocheck
const kSh = SpreadsheetApp.getActive().getSheetByName("各種リスト");
const sSh = SpreadsheetApp.getActive().getSheetByName("siwake");
const gSh = SpreadsheetApp.getActive().getSheetByName("glaph");
const delSh = SpreadsheetApp.getActive().getSheetByName("del");
const monSh = SpreadsheetApp.getActive().getSheetByName("monthly");

/*-------------------------------------------------
    DoGetと関連関数

    １，getCategories　カテゴリデータ

    ２，getAllList

    ３，getList　　　検索画面用

    ４，getHomeList ホーム画面用

    ５，getDetail　　idから１件取得

    ６，getMonthly　定期的な収支の更新

    ７，getReconciliationAccounts　照合画面用：口座・カード一覧を取得

    ８，getReconciliationTargets　　照合画面用：指定科目CDの仕訳を取得

    ９，getEposReconciliationCandidates　エポスCSV明細と家計簿データの照合候補を取得する

    １０，getManualReconciliationTargets　　手照合画面用：指定口座の仕訳とペア側の仕訳を取得

    １１，getBalanceConfirmList　残高確定レコードの一覧を取得する
---------------------------------------------------*/


function doGet(e) {
  try{
    // 1,カテゴリデータ（List.vue のフィルター用）
    if (e.parameter.list=== "categories") {
      return ContentService
        .createTextOutput(JSON.stringify(getCategories()))
        .setMimeType(ContentService.MimeType.JSON);

    }
    // 資産管理：資産一覧
    else if (e.parameter.list === "assetList") {
      return ContentService
        .createTextOutput(JSON.stringify(getAssetManagementList_()))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 2,ALLLIST（Input.vue が使う）
    else if (e.parameter.list === "ALLLIST") {
      return ContentService
        .createTextOutput(JSON.stringify(getAllList()))
        .setMimeType(ContentService.MimeType.JSON);

    }

    // 3,一覧データ（List.vue が使う）
    else if (e.parameter.list === "sortlist") {
      const start=e.parameter.start;
      const end = e.parameter.end;
      const large =e.parameter.big;
      const small = e.parameter.small;
      const keyword = e.parameter.keyword;
      const unchecked = e.parameter.unchecked;
      return ContentService
        .createTextOutput(JSON.stringify(getList(start, end, large, small, keyword, unchecked)))  // ← 一覧データを返す
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 4,一覧データ（Home.vue が使う）
    else if (e.parameter.list === "homelist") {
      const start=e.parameter.start;
      const end = e.parameter.end;
      return ContentService
        .createTextOutput(JSON.stringify(getHomeList(start,end)))  // ← 一覧データを返す
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 5、idの一致する1件だけを返す　Editが使う
    else if (e.parameter.list === "detail") {
      return ContentService
        .createTextOutput(JSON.stringify(getDetail(e.parameter.id)))  // ← 一覧データを返す
        .setMimeType(ContentService.MimeType.JSON);
    }

    //　6、定期収支管理設定が使う
    else if (e.parameter.list === "Monthly") {
      return ContentService
        .createTextOutput(JSON.stringify(getMonthly(e.parameter.no)))  // ← 一覧データを返す
        .setMimeType(ContentService.MimeType.JSON);

    // 7、照合画面用：口座・カード一覧
    }else if (e.parameter.list === "reconciliationAccounts") {
        return ContentService
          .createTextOutput(
            JSON.stringify(getReconciliationAccounts())
          )
          .setMimeType(ContentService.MimeType.JSON);

    // 8、
    }else if (e.parameter.list === "reconciliationTargets") {
        return ContentService
          .createTextOutput(JSON.stringify(getReconciliationTargets(
              e.parameter.accountCode,
              e.parameter.status
            )))
          .setMimeType(ContentService.MimeType.JSON);
    // 9,
    }else if (e.parameter.list === "eposCandidates") {
      return ContentService
        .createTextOutput(JSON.stringify(
          getEposReconciliationCandidates(e.parameter.accountCode)
        ))
        .setMimeType(ContentService.MimeType.JSON);
    
    // 10,
    } else if (e.parameter.list === "manualReconciliationTargets") {
      return ContentService
        .createTextOutput(JSON.stringify(
          getManualReconciliationTargets(
            e.parameter.accountCode
          )
        ))
        .setMimeType(ContentService.MimeType.JSON);

    // 11,
    }else if (e.parameter.list === "balanceConfirmList") {
      return ContentService
        .createTextOutput(
          JSON.stringify(
            getBalanceConfirmList(e.parameter.accountCode || "")
          )
        )
        .setMimeType(ContentService.MimeType.JSON);
    
    }else{
    //  どれにも当てはまらない
    return ContentService
      .createTextOutput(JSON.stringify({ error: "No parameter" }))
      .setMimeType(ContentService.MimeType.JSON)
    }
  } catch (err) {
    // ★エラーが起きてもJSONで返すことでCORSエラーを防ぎ、中身を確認できるようにする
    return ContentService
      .createTextOutput(JSON.stringify({ error: "doGet Error", details: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}


// ------------------------------
// １，カテゴリ取得ロジック
// ------------------------------
function getCategories() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("各種リスト");
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  const labels = values.shift(); // 見出し行を除去

  const daikoumokuIndex = labels.indexOf("大項目");
  const shoukoumokuIndex = labels.indexOf("小項目");
  const hihyoujiIndex = labels.indexOf("非表示");

  let map = {};

  values.forEach(row => {
    const large = row[daikoumokuIndex];
    const small = row[shoukoumokuIndex];
    const hihyouji = row[hihyoujiIndex];

    if (!large) return;

    if(hihyouji==="TRUE") return;//非表示項目ならリストから省く

    if (!map[large]) {
      map[large] = [];
    }

    if (small && !map[large].includes(small)) {
      map[large].push(small);
    }
  });
  
  // 大項目一覧
  map["大項目"] = Object.keys(map);

  // ★★★ Vue が使える配列形式に変換 ★★★
  let result = [];
  for (let key in map) {
    result.push({
      large: key,
      small: map[key]
    });
  }

  return result;

}



// ------------------------------
//　2，選択カテゴリー表示用のデータを渡します
// ------------------------------
function getAllList() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("各種リスト");
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  const labels = values.shift();

  const codeIndex = labels.indexOf("科目CD");
  const groupIndex = labels.indexOf("グループ");
  const daikoumokuIndex = labels.indexOf("大項目");
  const shoukoumokuIndex = labels.indexOf("小項目");
  const hihyoujiIndex = labels.indexOf("非表示");

  // お店1〜10 の列をまとめて取得
  const shopIndexes = labels
    .map((label, i) => label.startsWith("お店") ? i : -1)
    .filter(i => i !== -1);

  const list = values.map(row => {
    const shops = shopIndexes
      .map(i => row[i])
      .filter(v => v !== "");

    return {
      code: row[codeIndex],
      group: row[groupIndex],
      daikoumoku: row[daikoumokuIndex],
      shoukoumoku: row[shoukoumokuIndex],
      hihyouji:row[hihyoujiIndex],
      shops
    };
  });

  return list;
}




//---------------------------------------
// 3,一覧表示用に絞り込み条件に合ったデータを渡す
//---------------------------------------
function getList(start, end, large, small, keyword, unchecked) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("siwake");
  const values = sheet.getDataRange().getValues();
  const labels = values.shift();

  const dateIndex = labels.indexOf("日付");
  const largeIndex = labels.indexOf("大項目");
  const smallIndex = labels.indexOf("小項目");
  const memoIndex = labels.indexOf("内容");
  const shopIndex = labels.indexOf("店");
  const idIndex = labels.indexOf("固有ID");
  const kamokuCDIndex =labels.indexOf("科目CD");
  
  // ★ 科目コード辞書（高速化の要）
  let kamokuMap = buildKamokuMap();
  const selectedCode = kamokuMap[`${large}-${small}`] || 700;

  const result = [];

  // ★ 下から上へループ（新しい順）
  for (let i = values.length - 1; i >= 0; i--) {
    const row = values[i];

    const rowCode = kamokuMap[`${row[largeIndex]}-${row[smallIndex]}`] || 700;

    // 科目コード判定　コードの割り振り　100番台口座　200番台負債　400番台収入　500番台支出
    //　口座や負債（カード）の指定がないときは支出と収入だけを返す
    if (!(rowCode >= 300 || selectedCode >= 300||rowCode==600||selectedCode==600)) {
      if (rowCode !== selectedCode) continue;
    }
    //ナンバーが00のものは省く
    if (row[labels.indexOf("No.")] ===0) { continue;}
    
    // 未確認データのみを表示する場合
    if (unchecked === "true" || unchecked === true||unchecked ==="TRUE") {
      const checkIndex = labels.indexOf("確認");
      if (checkIndex === -1) {
        throw new Error("「確認」列が見つかりません");
      }else if(unchecked && row[checkIndex]===true||row[checkIndex]==="true"||row[checkIndex] ==="TRUE"){ continue;}//確認チェックあり

    }

    // 日付判定用（日本時間で日付単位に比較）
    const d = new Date(row[dateIndex]);

    const rowDay = Utilities.formatDate(
      d,
      "Asia/Tokyo",
      "yyyy-MM-dd"
    );

    const startDay = start
      ? Utilities.formatDate(new Date(start), "Asia/Tokyo", "yyyy-MM-dd")
      : null;

    const endDay = end
      ? Utilities.formatDate(new Date(end), "Asia/Tokyo", "yyyy-MM-dd")
      : null;

    if (startDay && rowDay < startDay) continue;
    if (endDay && rowDay > endDay) continue;

    if (large && row[largeIndex] !== large) continue;//大項目不一致
    if (small && row[smallIndex] !== small) continue;//小項目不一致

    const text = `${row[shopIndex]} ${row[memoIndex]}`;//店・memoと不一致
    if (keyword && !text.includes(keyword)) continue;
    if(!large && !small && row[labels.indexOf("グループ")]!=="4_収入" && row[labels.indexOf("グループ")]!=="5_支出"){

      continue;//大項目小項目が空白の時は、収入・支出だけを返す

    }else if(row[labels.indexOf("グループ")]==="4_収入"||row[labels.indexOf("グループ")]==="5_支出"){

      kingaku=Number(-row[labels.indexOf("金額")]);//収入・支出の時は金額を反転

    }else{

      kingaku=Number(row[labels.indexOf("金額")]);//口座（資産負債）のときは反転しない

    }

    console.log({
      date: row[dateIndex],
      no: row[labels.indexOf("No.")],
      kamokuCD: row[kamokuCDIndex],
      id: row[idIndex],
      idType: typeof row[idIndex]
    });

    result.push({
      date: row[dateIndex],
      kamokuCD: row[kamokuCDIndex],
      group: row[labels.indexOf("グループ")],
      large: row[largeIndex],
      small: row[smallIndex],
      shop: row[shopIndex],
      naiyo: row[memoIndex],
      amount: kingaku,
      check: row[labels.indexOf("確認")],
      rowNo: i + 1,
      id:row[idIndex]
    });

    // ★ 300件見つかったら終了
    if (result.length >= 300) break;
  }

  return result;
}




//-------------------------------------------
//４，ホーム表示用に絞り込み条件に合ったデータを渡す
//-------------------------------------------
function getHomeList(start,end) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("siwake");
  const values = sheet.getDataRange().getValues();
  const labels = values.shift();
  const hihyoujiMap = createHihyoujiMap();

  const dateIndex = labels.indexOf("日付");
  const largeIndex = labels.indexOf("大項目");
  const smallIndex = labels.indexOf("小項目");
  const memoIndex = labels.indexOf("内容");
  const shopIndex = labels.indexOf("店");
  const kamokuCDIndex =labels.indexOf("科目CD");

  const startDate = start
    ? Utilities.formatDate(new Date(start), "Asia/Tokyo", "yyyy-MM-dd")
    : null;

  const endDate = end
    ? Utilities.formatDate(new Date(end), "Asia/Tokyo", "yyyy-MM-dd")
    : null;


  const result = [];

  // ★ 下から上へループ（新しい順）
  for (let i = values.length - 1; i >= 0; i--) {
    const row = values[i];
    
    //日付判定用
    const d = Utilities.formatDate(new Date(row[dateIndex]), "Asia/Tokyo", "yyyy-MM-dd");

    if (d < startDate) break;//開始日よりも小さくなったら以降は比較しないで抜ける
    if (d > endDate) continue;//終了日より大きい時は抜ける
    if(row[labels.indexOf("グループ")]==="4_収入"||row[labels.indexOf("グループ")]==="5_支出"){
      kingaku=Number(-row[labels.indexOf("金額")]);//収入・支出の時は金額を反転
    }else{
      kingaku=Number(row[labels.indexOf("金額")]);//口座（資産負債）のときは反転しない
    }

    //非表示（表示順）を一緒に渡す
    //let hihyouji=getHihyouji(row[kamokuCDIndex]);
    const code = row[kamokuCDIndex];
    const hihyouji = code == null || code === ""
          ? ""
          : (hihyoujiMap.get(String(code)) ?? "");
    

    console.log(row);
    result.push({
      date: row[dateIndex],
      kamokuCD: row[kamokuCDIndex],
      group: row[labels.indexOf("グループ")],
      large: row[largeIndex],
      small: row[smallIndex],
      shop: row[shopIndex],
      naiyo: row[memoIndex],
      amount: kingaku,
      check: row[labels.indexOf("確認")],
      rowNo: i + 1,
      id:row[labels.indexOf("固有ID")],
      checkResult: row[labels.indexOf("照合結果")],
      checkDateTime: row[labels.indexOf("確認日時")],
      hihyouji:hihyouji
    });

    // ★ 1000件見つかったら終了
    if (result.length > 1000) break;
  }

  console.log(result);
  return result;
}


/* -----------------------------------
   5，1件取得（detail）
----------------------------------- */
function getDetail(id) {
  //id=2026100101400;

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sSh = ss.getSheetByName("siwake");//シート

  let rows = findPairRowsById(id);

  if (rows.length !== 2) {
    throw new Error("ペアデータが2行見つかりません。id=" + id);
  }

  let chengeRow;
  let shiharaiRow;

  if (rows[0] < rows[1]) {
    chengeRow = rows[0];
    shiharaiRow = rows[1];
  } else {
    chengeRow = rows[1];
    shiharaiRow = rows[0];
  }

  // row と row2 を先に取得
  var row = sSh.getRange(chengeRow,1,1,16).getValues();
  var row2 = sSh.getRange(shiharaiRow,1,1,16).getValues();
  const groupNo=5;
  console.log();
  console.log(row);
  console.log(row2);
  // Vueで使うtypeを設定する
  let type = "";  
  if (row[0][groupNo]==="4_収入"||row2[0][groupNo]==="4_収入") {
    type = "income";//収入
  } else if (row[0][groupNo]==="5_支出"||row2[0][groupNo]==="5_支出") {
    type = "expense";//支出
  } else if((row[0][groupNo]==="1_資産" || row[0][groupNo]==="2_負債")&&(row2[0][groupNo]==="1_資産"|| row2[0][groupNo]==="2_負債")){
    type = "transfer";//振替
  } else {
    type = "transfer";//振替
  }
  var data;
      data = {
        rowNo: chengeRow,
        id:id,
        type: type,
        date: row[0][1],
        group1: row[0][groupNo],
        group2:row2[0][groupNo],
        kamoku1: row[0][4],
        kamoku2: row2[0][4] ,
        daiKomoku1: row[0][6],
        syoKomoku1: row[0][7],
        daiKomoku2: row2[0][6],
        syoKomoku2: row2[0][7],
        kingaku1: row[0][8],
        kingaku2: row2[0][8],
        aite: row[0][9],
        naiyo: row[0][10],
        memo: row[0][14],
        kakunin:row[0][13]
      };
  console.log(data);
  return data;
}



//-------------------------------------------
//    ６， 定期的な収支設定
//-------------------------------------------
function getMonthly(){

  const monSh = SpreadsheetApp.getActive().getSheetByName("monthly");
  const monData = monSh.getDataRange().getValues();
  const labels = monData.shift();
  const result = [];
  console.log(monData);
  // ★ 上から下へループ（新しい順）
  for (let i=0;i <= monData.length-1; i++) {
    const row = monData[i];
    console.log("row:"+row);
    result.push({
      no: row[labels.indexOf("ナンバー")],
      name: row[labels.indexOf("名前")],
      day: row[labels.indexOf("日")],
      kamokuCD1: row[labels.indexOf("科目CD1")],
      amount: row[labels.indexOf("金額")],
      kamokuCD2: row[labels.indexOf("科目CD2")],
      aite: row[labels.indexOf("店")],
      naiyo: row[labels.indexOf("内容")],
      hindo: row[labels.indexOf("頻度")],

      m01: row[labels.indexOf("1月")],
      m02: row[labels.indexOf("2月")],
      m03: row[labels.indexOf("3月")],
      m04: row[labels.indexOf("4月")],
      m05: row[labels.indexOf("5月")],
      m06: row[labels.indexOf("6月")],
      m07: row[labels.indexOf("7月")],
      m08: row[labels.indexOf("8月")],
      m09: row[labels.indexOf("9月")],
      m10: row[labels.indexOf("10月")],
      m11: row[labels.indexOf("11月")],
      m12: row[labels.indexOf("12月")]

    });
  }

  console.log(result);
  return result;
}




/**
 * ７，照合画面用：口座・カード一覧を取得
 *
 * 各種リストから資産・負債の科目を抽出する。
 * 科目CDは数値として返す。
 */
function getReconciliationAccounts() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("各種リスト");

  if (!sheet) {
    throw new Error("各種リストシートが見つかりません。");
  }

  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return [];
  }

  const headers = values[0];

  const codeIndex = headers.indexOf("科目CD");
  const groupIndex = headers.indexOf("グループ");
  const largeIndex = headers.indexOf("大項目");
  const smallIndex = headers.indexOf("小項目");
  const hiddenIndex = headers.indexOf("非表示");

  if (
    codeIndex === -1 ||
    groupIndex === -1 ||
    largeIndex === -1 ||
    smallIndex === -1
  ) {
    throw new Error("各種リストの必要な列が見つかりません。");
  }

  const result = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const group = String(row[groupIndex] || "");
    const code = Number(row[codeIndex]);

    // 科目CDが不正な行は除外
    if (!Number.isFinite(code)) {
      continue;
    }

    // 資産・負債のみを抽出
    if (group !== "1_資産" && group !== "2_負債") {
      continue;
    }

    // 非表示が TRUE の科目は除外
    // ※既存の表示ルールに合わせた処理
    if (
      hiddenIndex !== -1 &&
      String(row[hiddenIndex]).toUpperCase() === "TRUE"
    ) {
      continue;
    }

    result.push({
      code: code,
      group: group,
      large: row[largeIndex],
      small: row[smallIndex],
      name: row[smallIndex]
    });
  }

  return result;
}



/**
 * 　8，照合画面用：指定科目CDの仕訳を取得
 *
 * 金額はシートの値をそのまま返す。
 * 収入・支出の表示用の符号反転は行わない。
 */
function getReconciliationTargets(accountCode, status) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("siwake");

  if (!sheet) {
    throw new Error("siwakeシートが見つかりません。");
  }

  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return [];
  }

  const headers = values[0];

  const index = {
    date: headers.indexOf("日付"),
    code: headers.indexOf("科目CD"),
    group: headers.indexOf("グループ"),
    large: headers.indexOf("大項目"),
    small: headers.indexOf("小項目"),
    amount: headers.indexOf("金額"),
    shop: headers.indexOf("店"),
    content: headers.indexOf("内容"),
    id: headers.indexOf("固有ID"),
    result: headers.indexOf("照合結果"),
    checkedAt: headers.indexOf("確認日時")
  };

  for (const [key, value] of Object.entries(index)) {
    if (value === -1) {
      throw new Error("siwakeに必要な列がありません: " + key);
    }
  }

  const code = Number(accountCode);

  if (!Number.isFinite(code)) {
    throw new Error("科目CDが不正です。");
  }

  const result = [];

  for (let i = values.length - 1; i >= 1; i--) {
    const row = values[i];

    // 選択された口座・カードの科目CDだけを対象にする
    if (Number(row[index.code]) !== code) {
      continue;
    }

    const reconciliationStatus =
      String(row[index.result] || "未照合");

    // 状態指定があれば絞り込む
    if (
      status &&
      status !== "すべて" &&
      reconciliationStatus !== status
    ) {
      continue;
    }

    result.push({
      rowNo: i + 1,
      id: String(row[index.id] ?? ""),
      date: formatReconciliationDate(row[index.date]),
      accountCode: Number(row[index.code]),
      group: row[index.group],
      large: row[index.large],
      small: row[index.small],
      amount: Number(row[index.amount]) || 0,
      shop: row[index.shop] || "",
      content: row[index.content] || "",
      status: reconciliationStatus,
      checkedAt: formatReconciliationDateTime(
        row[index.checkedAt]
      )
    });
  }

  return result;
}


/**
 * 9,エポスCSV明細と家計簿データの照合候補を取得する
 * この段階ではデータを書き換えない
 */
function getEposReconciliationCandidates(accountCode) {
  accountCode = Number(accountCode);

  if (![201, 202].includes(accountCode)) {
    throw new Error("エポスカードの科目CDが不正です。");
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const csvSheet = ss.getSheetByName("照合明細");
  const ledgerSheet = ss.getSheetByName("siwake");

  if (!csvSheet || !ledgerSheet) {
    throw new Error("照合明細またはsiwakeシートがありません。");
  }

  const csvValues = csvSheet.getDataRange().getValues();
  const ledgerValues = ledgerSheet.getDataRange().getValues();

  if (csvValues.length < 2) return [];

  const ch = csvValues[0];
  const lh = ledgerValues[0];

  const ci = {
    id: ch.indexOf("明細ID"),
    code: ch.indexOf("口座科目CD"),
    type: ch.indexOf("種別"),
    date: ch.indexOf("利用日"),
    place: ch.indexOf("利用場所"),
    content: ch.indexOf("利用内容"),
    amount: ch.indexOf("利用金額"),
    paymentAmount: ch.indexOf("支払金額"),
    paymentType: ch.indexOf("支払区分"),
    status: ch.indexOf("照合結果")
  };

  const li = {
    date: lh.indexOf("日付"),
    code: lh.indexOf("科目CD"),
    amount: lh.indexOf("金額"),
    shop: lh.indexOf("店"),
    content: lh.indexOf("内容"),
    id: lh.indexOf("固有ID"),
    status: lh.indexOf("照合結果")
  };

  for (const [key, index] of Object.entries(ci)) {
    if (index < 0) {
      throw new Error("照合明細に必要な列がありません: " + key);
    }
  }

  for (const [key, index] of Object.entries(li)) {
    if (index < 0) {
      throw new Error("siwakeに必要な列がありません: " + key);
    }
  }

  const ledger = [];

  for (let i = 1; i < ledgerValues.length; i++) {
    const row = ledgerValues[i];

    if (Number(row[li.code]) !== accountCode) continue;

    const status = String(row[li.status] || "未照合");
    if (status === "照合済み" || status === "対象外") continue;

    ledger.push({
      rowNo: i + 1,
      id: String(row[li.id] || ""),
      date: normalizeReconciliationDate(row[li.date]),
      amount: Number(row[li.amount]) || 0,
      shop: String(row[li.shop] || ""),
      content: String(row[li.content] || ""),
      status
    });
  }

  const results = [];

  for (let i = 1; i < csvValues.length; i++) {
    const row = csvValues[i];

    if (Number(row[ci.code]) !== accountCode) continue;

    const csvStatus = String(row[ci.status] || "未照合");

    // すでに照合済み・対象外のCSVは候補に出さない
    if (csvStatus === "照合済み" || csvStatus === "対象外") continue;

    const csvDate = normalizeReconciliationDate(row[ci.date]);
    const csvAmount = Number(row[ci.paymentAmount] || row[ci.amount]) || 0;

    const candidates = [];

    for (const item of ledger) {
      if (Math.abs(item.amount) !== Math.abs(csvAmount)) continue;

      const days = dateDifferenceDays(csvDate, item.date);

      if (days === null || days > 3) continue;

      const exactDate = days === 0;

      candidates.push({
        rowNo: item.rowNo,
        id: item.id,
        date: item.date,
        amount: item.amount,
        shop: item.shop,
        content: item.content,
        status: item.status,
        dateDifference: days,
        exactDate
      });
    }

    candidates.sort((a, b) =>
      Number(b.exactDate) - Number(a.exactDate) ||
      a.dateDifference - b.dateDifference
    );

    let resultStatus = "未対応";

    if (candidates.length === 1 && candidates[0].exactDate) {
      resultStatus = "一致候補";
    } else if (candidates.length > 0) {
      resultStatus = "要確認";
    }

    results.push({
      csvRowNo: i + 1,
      statementId: String(row[ci.id]),
      accountCode,
      type: String(row[ci.type] || ""),
      date: csvDate,
      place: String(row[ci.place] || ""),
      content: String(row[ci.content] || ""),
      amount: Number(row[ci.amount]) || 0,
      paymentAmount: csvAmount,
      paymentType: String(row[ci.paymentType] || ""),
      status: resultStatus,
      candidates
    });
  }

  return results;
}



/**
 * 　　10，手照合画面用：指定口座の仕訳とペア側の仕訳を取得
 *
 * CSV照合用の getReconciliationTargets() には影響しない。
 * 金額はシートの値をそのまま返す。
 */
function getManualReconciliationTargets(accountCode) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("siwake");

  if (!sheet) {
    throw new Error("siwakeシートが見つかりません。");
  }

  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return [];
  }

  const headers = values[0];

  const index = {
    date: headers.indexOf("日付"),
    code: headers.indexOf("科目CD"),
    group: headers.indexOf("グループ"),
    large: headers.indexOf("大項目"),
    small: headers.indexOf("小項目"),
    amount: headers.indexOf("金額"),
    shop: headers.indexOf("店"),
    content: headers.indexOf("内容"),
    id: headers.indexOf("固有ID"),
    pairId: headers.indexOf("ペアID"),
    result: headers.indexOf("照合結果"),
    checkedAt: headers.indexOf("確認日時")
  };

  for (const [key, value] of Object.entries(index)) {
    if (value === -1) {
      throw new Error("siwakeに必要な列がありません: " + key);
    }
  }

  const code = Number(accountCode);

  if (!Number.isFinite(code)) {
    throw new Error("科目CDが不正です。");
  }

  // ペアIDから相手の仕訳を検索できるようにする
  const pairMap = new Map();

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const pairId = String(row[index.pairId] ?? "").trim();

    if (!pairId) continue;

    if (!pairMap.has(pairId)) {
      pairMap.set(pairId, []);
    }

    pairMap.get(pairId).push({
      rowNo: i + 1,
      row
    });
  }

  const result = [];

  // 新しい仕訳から返す
  for (let i = values.length - 1; i >= 1; i--) {
    const row = values[i];

    if (Number(row[index.code]) !== code) {
      continue;
    }

    const pairId = String(row[index.pairId] ?? "").trim();
    const ownId = String(row[index.id] ?? "").trim();
    const pairRows = pairMap.get(pairId) || [];

    // 自分自身を除いて、同じペアIDの相手を探す
    const counterparts = pairRows.filter(item =>
      item.rowNo !== i + 1 &&
      String(item.row[index.id] ?? "").trim() !== ownId
    );

    const counterpart = counterparts.length === 1
      ? counterparts[0]
      : null;

    const other = counterpart ? counterpart.row : null;

    result.push({
      rowNo: i + 1,
      id: ownId,
      pairId,
      date: formatReconciliationDate(row[index.date]),
      accountCode: Number(row[index.code]),
      group: row[index.group],
      large: row[index.large],
      small: row[index.small],
      amount: Number(row[index.amount]) || 0,
      shop: row[index.shop] || "",
      content: row[index.content] || "",
      status: String(row[index.result] || "未照合"),
      checkedAt: formatReconciliationDateTime(
        row[index.checkedAt]
      ),

      // ペア側の情報
      counterpart: other ? {
        rowNo: counterpart.rowNo,
        id: String(other[index.id] ?? ""),
        accountCode: Number(other[index.code]),
        group: other[index.group],
        large: other[index.large],
        small: other[index.small],
        amount: Number(other[index.amount]) || 0,
        status: String(other[index.result] || "未照合"),
        checkedAt: formatReconciliationDateTime(
          other[index.checkedAt]
        )
      } : null,

      // 通常は必ず相手が1行ある想定。
      // 見つからない・複数ある場合は画面で確認できるようにする。
      pairError: !pairId
        ? "ペアIDがありません"
        : counterparts.length === 0
          ? "ペアの相手が見つかりません"
          : counterparts.length > 1
            ? "ペアの相手が複数あります"
            : ""
    });
  }

  return result;
}


/**
 * 11，残高確定レコードの一覧を取得する。
 * accountCode が指定された場合は、その口座に絞り込む。
 *
 * 確定残高レコードは、Q列のペアIDが一致する2行で構成する。
 */
function getBalanceConfirmList(accountCode) {
  const data = sSh.getDataRange().getValues();
  const targetCode = accountCode === "" ||
    accountCode === null ||
    accountCode === undefined
      ? null
      : Number(accountCode);

  const pairs = new Map();

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const pairId = String(row[16] || "").trim(); // Q列

    if (!pairId) continue;

    if (!pairs.has(pairId)) {
      pairs.set(pairId, []);
    }

    pairs.get(pairId).push({
      sheetRow: i + 1,
      values: row
    });
  }

  const result = [];

  for (const [pairId, rows] of pairs.entries()) {
    if (rows.length !== 2) continue;

    const accountRow = rows.find(row => {
      const code = Number(row.values[4]);
      return code >= 100 && code <= 299;
    });

    const categoryRow = rows.find(row => {
      const code = Number(row.values[4]);
      return code === 499 || code === 599;
    });

    if (!accountRow || !categoryRow) continue;

    const account = accountRow.values;
    const category = categoryRow.values;
    const accountCodeValue = Number(account[4]);

    // 予約行は対象外
    if ([0, 98, 99].includes(Number(account[2]))) continue;

    // 両方のO列に同じ確定残高が入っていること
    const accountBalance = account[14];
    const categoryBalance = category[14];

    if (
      accountBalance === "" ||
      accountBalance === null ||
      accountBalance === undefined ||
      !Number.isFinite(Number(accountBalance)) ||
      categoryBalance === "" ||
      categoryBalance === null ||
      categoryBalance === undefined ||
      !Number.isFinite(Number(categoryBalance)) ||
      Number(accountBalance) !== Number(categoryBalance)
    ) {
      continue;
    }

    if (
      targetCode !== null &&
      accountCodeValue !== targetCode
    ) {
      continue;
    }

    const date = account[1];

    result.push({
      pairId: pairId,
      accountCode: accountCodeValue,
      accountName: String(account[7] || ""),
      date: date instanceof Date
        ? Utilities.formatDate(
            date,
            Session.getScriptTimeZone(),
            "yyyy-MM-dd"
          )
        : String(date || ""),
      no: Number(account[2]),
      confirmedBalance: Number(accountBalance),
      memo: String(account[10] || ""),
      accountRow: accountRow.sheetRow
    });
  }

  result.sort((a, b) => {
    if (a.date !== b.date) {
      return b.date.localeCompare(a.date);
    }
    return b.no - a.no;
  });

  return result;
}