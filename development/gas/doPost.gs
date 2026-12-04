/*------------------------------------------
      doPost(e)と関連関数

  1,updateCheck
  2,add
  3,rewrite
  4,delete
  5,kamoku
  6,shops
  7,MonthlyUpdate
  8,MonthlyAdd
  9,importEposCsv
  10,confirmEposReconciliation　エポスカードのCSV明細と家計簿の仕訳を照合確定する
  11,cancelEposReconciliation
  12,confirmManualReconciliation
  13,registerBalanceConfirm
  14,updateBalanceConfirm
  15,deleteBalanceConfirm
--------------------------------------------*/
function doPost(e) {
  try {
    const data = e.parameter;  // ← これが正解！
    switch (data.mode) {

      //　1,id一致のペアの確認をTrueにする
      case "updateCheck":
        updateCheckStatus(data.id);
          return ContentService
            .createTextOutput(JSON.stringify({ status: "ok", message: "追加しました" }))
            .setMimeType(ContentService.MimeType.JSON)
      
      //　2，取引新規追加
      case "add":
        return ContentService
          .createTextOutput(JSON.stringify({
            status: "ok",
            message: "追加しました",
            result: actionAdd(data)
          }))
          .setMimeType(ContentService.MimeType.JSON)

      // 3,取引の修正
      case "rewrite":
        return ContentService
          .createTextOutput(JSON.stringify({
            status: "ok",
            message: "更新しました",
            result: actionRewrite(data)
          }))
          .setMimeType(ContentService.MimeType.JSON)

      //  4,取引の削除
      case "delete":
        return ContentService
          .createTextOutput(JSON.stringify({
            status: "ok",
            message: "削除しました",
            result: actionDel(data)
          }))
          .setMimeType(ContentService.MimeType.JSON)

      //  5,科目の変更（小項目設定画面が使う）
      case "kamoku":
        return ContentService
          .createTextOutput(JSON.stringify({
            status: "ok",
            message: "更新しました",
            result: setKamoku(data)
          }))
          .setMimeType(ContentService.MimeType.JSON)

      //  6,よく使うお店の登録
      case "shops":
        return ContentService
          .createTextOutput(JSON.stringify({
            status: "ok",
            message: "更新しました",
            result: setShops(data)
          }))
          .setMimeType(ContentService.MimeType.JSON)

      //  7,定期的な収支の自動入力を更新
      case "MonthlyUpdate":
        return ContentService
          .createTextOutput(JSON.stringify({
            status: "ok",
            message: "更新しました",
            result: setMonthly(data)
          }))
          .setMimeType(ContentService.MimeType.JSON)

      //  8,定期的な収支の自動入力を追加
      case "MonthlyAdd":
        return ContentService
          .createTextOutput(JSON.stringify({
            status: "ok",
            message: "追加しました",
            result: setMonthlyAdd(data)
          }))
          .setMimeType(ContentService.MimeType.JSON)

      //  9,
      case "importEposCsv": {
        const payload = JSON.parse(data.payload || "{}");
        const result = importEposCsv(payload);

        return ContentService
          .createTextOutput(JSON.stringify(result))
          .setMimeType(ContentService.MimeType.JSON);
      }

      //  10,
      case "confirmEposReconciliation": {
        const payload = JSON.parse(data.payload || "{}");
        const result = confirmEposReconciliation(payload);

        return ContentService
          .createTextOutput(JSON.stringify(result))
          .setMimeType(ContentService.MimeType.JSON);
      }

      //  11,
      case "cancelEposReconciliation": {
        const payload = JSON.parse(data.payload || "{}");
        const result = cancelEposReconciliation(payload);

        return ContentService
          .createTextOutput(JSON.stringify(result))
          .setMimeType(ContentService.MimeType.JSON);
      }

      //  12,
      case "confirmManualReconciliation": {
        const payload = JSON.parse(data.payload || "{}");
        const result = confirmManualReconciliation(payload);

        return ContentService
          .createTextOutput(JSON.stringify(result))
          .setMimeType(ContentService.MimeType.JSON);
      }      

      //  13,確定残高を追加する
      case "balanceConfirmAdd": {
        const payload = JSON.parse(data.payload);
        const result = registerBalanceConfirm(payload);

        return ContentService
          .createTextOutput(JSON.stringify({
            success: true,
            message: "確定残高を登録しました。",
            data: result
          }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      //  14,確定残高を更新する
      case "balanceConfirmUpdate": {
        const payload = JSON.parse(data.payload);
        const result = updateBalanceConfirm(payload);

        return ContentService
          .createTextOutput(JSON.stringify({
            success: true,
            message: "確定残高を更新しました。",
            data: result
          }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      //  15,確定残高を削除する
      case "balanceConfirmDelete": {
        const payload = JSON.parse(data.payload);
        const result = deleteBalanceConfirm(payload);

        return ContentService
          .createTextOutput(JSON.stringify({
            success: true,
            message: "確定残高を削除しました。",
            data: result
          }))
          .setMimeType(ContentService.MimeType.JSON);
      }


      // 資産マスタの登録・更新
      case "assetSave": {
        const result = saveAssetMaster_(data);
        return ContentService
          .createTextOutput(JSON.stringify({ status: "ok", message: "資産情報を保存しました。", data: result }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      // 資産評価額の記録
      case "assetValuationAdd": {
        const result = addAssetValuation_(data);
        return ContentService
          .createTextOutput(JSON.stringify({ status: "ok", message: "評価額を記録しました。", data: result }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      default:
        return ContentService
          .createTextOutput(JSON.stringify({ status: "error", message: "不明なモードです" }))
          .setMimeType(ContentService.MimeType.JSON)
    }

  } catch (err) {
  return ContentService
    .createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
    .setMimeType(ContentService.MimeType.JSON)
  }
}




//----------------------------------------------
// 1,固有IDを受け取り、該当行とペア行の支払い確認を更新
//----------------------------------------------
// 支払い確認済みに更新
// 引数：固有ID（1件）
function updateCheckStatus(id) {
  //id=2026102602511;
  const sSh = SpreadsheetApp.getActive().getSheetByName("siwake");

  if (!sSh) {
    throw new Error("siwakeシートが見つかりません");
  }

  // 固有IDから対象行を取得
  const row = findPairRowsById(id);

  if (row.length === 0) {
    throw new Error("固有IDが見つかりません：" + id);
  }

  // ヘッダーから列番号を取得
  const labels = sSh
    .getRange(1, 1, 1, sSh.getLastColumn())
    .getValues()[0];

  const checkCol = labels.indexOf("確認") + 1;
  const timestampCol = labels.indexOf("タイムスタンプ") + 1;
  const updaterCol = labels.indexOf("入力者") + 1;

  if (!checkCol || !timestampCol || !updaterCol) {
    throw new Error("確認・タイムスタンプ・更新者の列が見つかりません");
  }

  const now = new Date();

  // 対象行を更新
  row.forEach(r => {

    sSh.getRange(r, checkCol).setValue(true);
    sSh.getRange(r, timestampCol).setValue(now);
    sSh.getRange(r, updaterCol).setValue("Newシステム");

  });

  return {
    success: true,
    message: row.length + "件更新しました",
    rows: row
  };
}

//----------------------------------------------
/*　2,データ追加 */
//----------------------------------------------
function actionAdd(e){
  //const e=getDetail(11419);
  //const sShRow = Number(e.rowNo);
  const type=e.type;

  // ２行追加
  const last = sSh.getLastRow();
  sSh.insertRowsAfter(last, 2);

  const sShRow=last+1;
  const siharaiRow = last+2
  
  const timeStamp = new Date();// 入力日時
  const fDete = new Date(e.date);// 日付
  const fNo = nMaxIfs(fDete);

  // 科目情報をまとめて取得
  const kamokuInfo = getKamokuInfoPair(
    e.kamoku1,
    e.kamoku2
  );
  const fGroup1 = kamokuInfo.kamoku1.group;
  const fGroup2 = kamokuInfo.kamoku2.group;

  const fDaiHimoku1 = kamokuInfo.kamoku1.dai;
  const fSyoHimoku1 = kamokuInfo.kamoku1.syo;

  const fDaiHimoku2 = kamokuInfo.kamoku2.dai;
  const fSyoHimoku2 = kamokuInfo.kamoku2.syo;

  let fKakunin
  if(e.kakunin){//確認チェック
    fKakunin=true
  }else{
    fKakunin=false
  }; 
  // 使用した科目の表示順を更新
  // 使用したお店の表示順を更新
  updateUsageOrder(e.kamoku1,e.kamoku2,e.aite)

  // 更新データ
  const row = [
    '=YEAR(B'+ sShRow +')',
    fDete,
    fNo,
    new Date(fDete.getFullYear(), fDete.getMonth() + 1, 0),
    e.kamoku1,
    fGroup1,
    fDaiHimoku1,
    fSyoHimoku1,
    e.kingaku1,
    e.aite,
    e.naiyo,
    timeStamp,
    'Newアプリ',
    fKakunin,
    '',
    '=TEXT(B' + sShRow + ',"YYYYMMDD")&TEXT(C' + sShRow + ',"00")&TEXT(E' + sShRow + ',"000")',
    '=TEXT(B' + sShRow + ',"YYYYMMDD")&TEXT(C' + sShRow + ',"00")',
    ''
  ];

  sSh.getRange(sShRow, 1, 1, row.length).setValues([row]);


  // 更新データ
  const row2 = [
    '=YEAR(B'+ siharaiRow +')',
    fDete,
    fNo,
    new Date(fDete.getFullYear(), fDete.getMonth() + 1, 0),
    e.kamoku2,
    fGroup2,
    fDaiHimoku2,
    fSyoHimoku2,
    e.kingaku2,
    e.aite,
    e.naiyo,
    timeStamp,
    'Newアプリ',
    fKakunin,
    '',
    '=TEXT(B' + siharaiRow + ',"YYYYMMDD")&TEXT(C' + siharaiRow + ',"00")&TEXT(E' + siharaiRow + ',"000")',
    '=TEXT(B' + siharaiRow + ',"YYYYMMDD")&TEXT(C' + siharaiRow + ',"00")',
    ''
  ];

    sSh.getRange(siharaiRow, 1, 1, row2.length).setValues([row2]);

    SpreadsheetApp.flush();

    // ここから並べ替え

    const sortLastRow = sSh.getLastRow();
    const sortLastCol = sSh.getLastColumn();

    sSh.getRange(2, 1, sortLastRow - 1, sortLastCol)
      .sort([{ column: 16, ascending: true }]);

    
    monthlyStartBalance(fDete.getFullYear(), fDete.getMonth()+1);

    return {
      status: "ok"
    };
}



//----------------------------------------------
/*　3,データ更新 */
//----------------------------------------------
function actionRewrite(e){
  /*e={
      aite: "柴原眼科",
      daiKomoku1:"医療",
      daiKomoku2:"現金",
      date:"2026-09-11T15:00:00.000Z",
      group1:"5_支出",
      group2:"1_資産",
      kakunin:true,
      kamoku1:551,
      kamoku2:100,
      kingaku1:600,
      kingaku2:-600,
      memo:"",
      naiyo:" test",
      rowNo: "12499",
      syoKomoku1:"病院代_雅",
      syoKomoku2:"現金",
      type:"expense"
  };*/
  // 固有IDからペアの2行を取得
  let rows = findPairRowsById(e.id);

  if (rows.length !== 2) {
    throw new Error("ペアデータが2行見つかりません。id=" + e.id);
  }

  let sShRow;
  let siharaiRow;

  // シート上で上にある行を1行目、下を2行目にする
  if (rows[0] < rows[1]) {
    sShRow = rows[0];
    siharaiRow = rows[1];
  } else {
    sShRow = rows[1];
    siharaiRow = rows[0];
  }


  const row1=(sSh.getRange(sShRow, 1, 1, 18).getValues().join(",")).split(",");
  Logger.log("row1="+row1);
  const row2=(sSh.getRange(siharaiRow, 1, 1, 18).getValues().join(",")).split(",");
  Logger.log("row2="+row2);
  let wRow1=(row1.join(",")).split(",");
  let wRow2=(row2.join(",")).split(",");
  
  Logger.log("wRow1="+wRow1);
  Logger.log("wRow2="+wRow2);

  const timeStamp = new Date();// 入力日時
  const fDete = new Date(e.date);// 日付

  // 仕分けシートに入力
  // 日付・締め日
    if(isSameDate(wRow1[1],fDete)){
      
      wRow1[0]='=YEAR(B'+ sShRow +')';
      wRow1[1]=new Date(row1[1]);
      wRow1[3]=new Date(row1[3]);
      wRow2[0]='=YEAR(B'+ siharaiRow +')';
      wRow2[1]=new Date(row2[1]);
      wRow2[3]=new Date(row2[3]);

    }else{
      wRow1[0]='=YEAR(B'+ sShRow +')';
      wRow1[1]=new Date(fDete);
      wRow1[3]=new Date(fDete.getFullYear(), fDete.getMonth() + 1, 0);
      wRow2[0]='=YEAR(B'+ siharaiRow +')';
      wRow2[1]=new Date(fDete);
      wRow2[3]=new Date(fDete.getFullYear(), fDete.getMonth() + 1, 0);
    }
    
  Logger.log("wRow1(date)="+wRow1);
  Logger.log("wRow2(date)="+wRow2);

  // 科目情報をまとめて取得
  const kamokuInfo = getKamokuInfoPair(
    e.kamoku1,
    e.kamoku2
  );

  //科目CD1・グループ・大項目・小項目
    if(e.kamoku1!==row1[4]){
      wRow1[4]=e.kamoku1;
      wRow1[5]=kamokuInfo.kamoku1.group;
      wRow1[6]=kamokuInfo.kamoku1.dai;
      wRow1[7]=kamokuInfo.kamoku1.syo;
    }else{
      wRow1[4]=row1[4];
      wRow1[5]=row1[5];
      wRow1[6]=row1[6];
      wRow1[7]=row1[7];
    }
    

  //科目CD2・グループ・大項目・小項目
    if(e.kamoku2!==row2[4]){
      wRow2[4]=e.kamoku2;
      wRow2[5]=kamokuInfo.kamoku2.group;
      wRow2[6]=kamokuInfo.kamoku2.dai;
      wRow2[7]=kamokuInfo.kamoku2.syo;
    }else{
      wRow2[4]=row2[4];
      wRow2[5]=row2[5];
      wRow2[6]=row2[6];
      wRow2[7]=row2[7];
    }

  Logger.log("wRow1(kamokuCD)="+wRow1);
  Logger.log("wRow2(kamokuCD)="+wRow2);

  //金額1・金額2
    wRow1[8]=Number(e.kingaku1);
    wRow2[8]=Number(e.kingaku2);
  
  Logger.log("wRow1(kingaku)="+wRow1);
  Logger.log("wRow2(kingaku)="+wRow2);

  // 支払い先（お店）
  if(e.aite1!==row1[9]){
    wRow1[9]=e.aite;
    wRow2[9]=e.aite;
  }else{
    wRow1[9]=row1[9];
    wRow2[9]=row2[9];
  }

  Logger.log("wRow1(shop)="+wRow1[9]);
  Logger.log("wRow2(shop)="+wRow2[9]);

  // 内容
  if(e.naiyo!==row1[10]){
    wRow1[10]=e.naiyo;
    wRow2[10]=e.naiyo;
  }else{
    wRow1[9]=row1[9];
    wRow2[9]=row2[9];
  }

  Logger.log("wRow1(naiyo)="+wRow1);
  Logger.log("wRow2(naiyo)="+wRow2);
  //チェック
  if (e.kakunin=='true'){
    wRow1[13]=true;
    wRow2[13]=true;
  }else {
    wRow1[13]=false;
    wRow2[13]=false;
  }

  Logger.log("wRow1(kakunin)="+wRow1);
  Logger.log("wRow2(kakunin)="+wRow2);
  //タイムスタンプ 
  wRow1[11]=timeStamp;
  wRow2[11]=timeStamp;

  Logger.log("wRow1(timestamp)="+wRow1);
  Logger.log("wRow2(timestamp)="+wRow2);

  //入力者
  wRow1[12]='Newアプリ';
  wRow2[12]='Newアプリ';

  //固有ID
  wRow1[15]='=TEXT(B' + sShRow + ',"YYYYMMDD")&TEXT(C' + sShRow + ',"00")&TEXT(E' + sShRow + ',"000")'
  wRow2[15]='=TEXT(B' + siharaiRow + ',"YYYYMMDD")&TEXT(C' + siharaiRow + ',"00")&TEXT(E' + siharaiRow + ',"000")'

  //ペアID
  wRow1[16]='=LEFT(P' + sShRow + ',10)'
  wRow2[16]='=LEFT(P' + siharaiRow + ',10)'

  Logger.log("wRow1="+wRow1);
  Logger.log("wRow2="+wRow2);

  //書き出し
  Logger.log("wRow1="+wRow1);
  Logger.log("wRow2="+wRow2);
  sSh.getRange(sShRow, 1, 1, wRow1.length).setValues([wRow1]);
  sSh.getRange(siharaiRow, 1, 1, wRow2.length).setValues([wRow2]);

  //スプレッドシートを並べ替え
  sSh.getRange('A1').activate();
  sSh.getRange(1, 1, sSh.getLastRow(), sSh.getLastColumn()).activate();
  sSh.getActiveRange().offset(1, 0, sSh.getActiveRange().getNumRows() - 1).sort([{column:16, ascending: true}]);

  // 使用した科目とお店の表示順を更新
  updateUsageOrder(e.kamoku1,e.kamoku2,e.aite);

  monthlyStartBalance(fDete.getFullYear(),fDete.getMonth());

  return wRow1,wRow2;
}



//----------------------------------------------
/*　4,データ削除 */
//----------------------------------------------
function actionDel(e){
  const id=e.id;
  const sData = sSh.getDataRange().getValues();
  //const e=getDetail(11437);
  //const delRow1 ="11421";
  const timeStamp = new Date();// 入力日時

  // 固有IDからペアの2行を取得
  let rows = findPairRowsById(id);

  if (rows.length !== 2) {
    throw new Error("ペアデータが2行見つかりません。id=" + e.id);
  }

  let delRow1;
  let delRow2;

  // シート上で上にある行を1行目、下を2行目にする
  if (rows[0] < rows[1]) {
    delRow1 = rows[0];
    delRow2 = rows[1];
  } else {
    delRow1 = rows[1];
    delRow2 = rows[0];
  } 

  let fDete=new Date(sSh.getRange('B'+delRow1).getValue());
  
  //削除シートの入力行番号
  var inputRow1 = Number(delSh.getDataRange().getLastRow()+1);
  var inputRow2 = Number(inputRow1)+1;

  // ２行追加
  delSh.insertRowsAfter(delSh.getLastRow(), 2);

  // 削除前のデータを削除シートへ保存
  sSh.getRange('A'+delRow1+":R"+delRow2)
    .copyTo(delSh.getRange(inputRow1,3),{contentsOnly:true});

  //タイムスタンプ 
  delSh.getRange(inputRow1, 1, 1, 1).setValue(timeStamp);
  delSh.getRange(inputRow2, 1, 1, 1).setValue(timeStamp);

  //入力者
  delSh.getRange(inputRow1, 2, 1, 1).setValue('Newシステム');
  delSh.getRange(inputRow2, 2, 1, 1).setValue('Newシステム');

  //行削除
  sSh.deleteRows(delRow1, 2);

  //スプレッドシートを並べ替え
  sSh.getRange('A1').activate();
  sSh.getRange(1, 1, sSh.getLastRow(), sSh.getLastColumn()).activate();
  sSh.getActiveRange().offset(1, 0, sSh.getActiveRange().getNumRows() - 1).sort([{column:16, ascending: true}]);

  monthlyStartBalance(fDete.getFullYear(),fDete.getMonth());
  
  return "OK"
}




//----------------------------------------------
// 5,科目CDから大項目・小項目を書き出す
//----------------------------------------------
function setKamoku(params) {

  // ★ URLSearchParams → 配列に復元
  const length = Number(params.length);
  const data = [];

  for (let i = 0; i < length; i++) {
    data.push({
      code:        Number(params[`code_${i}`]),
      group:       params[`group_${i}`],
      daikomoku:   params[`daikomoku_${i}`],
      shoukoumoku:  params[`shoukoumoku_${i}`],
      hihyouji:    params[`hihyouji_${i}`]
    });
  }

  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName("各種リスト");

  // ★ 既存データ取得
  const kValues = sheet.getDataRange().getValues();
  const labels = kValues.shift();

  const kamokuIndex = labels.indexOf("科目CD");
  const groupIndex  = labels.indexOf("グループ");
  const largeIndex  = labels.indexOf("大項目");
  const smallIndex  = labels.indexOf("小項目");
  const orderIndex  = labels.indexOf("非表示");   // ← E列

  const lastCol = labels.length;

  // ★ 既存データを科目CDで辞書化
  const map = {};
  kValues.forEach(row => {
    map[row[kamokuIndex]] = row;
  });

  // ★ data を使って A〜E列を上書き（F〜列は map の既存値）
  const merged = data.map(item => {
    const code = item.code;
    const row = map[code] || new Array(lastCol).fill("");

    row[kamokuIndex] = item.code;
    row[groupIndex]  = item.group;
    row[largeIndex]  = item.daikomoku;
    row[smallIndex]  = item.shoukoumoku;
    row[orderIndex]  = item.hihyouji;

    return row;
  });

  // ★ E列（表示順）で並べ替え
  merged.sort((a, b) => {
    const A = Number(a[orderIndex]) || 99999;
    const B = Number(b[orderIndex]) || 99999;
    return A - B;
  });

  // ★ シートに反映（F〜列は既存のまま）
  sheet.getRange(2, 1, merged.length, lastCol).setValues(merged);

  // ★ 仕訳シート更新用の辞書（merged を使う）
  const map2 = {};
  merged.forEach(row => {
    map2[row[kamokuIndex]] = {
      large: row[largeIndex],
      small: row[smallIndex]
    };
  });

  // ★ 仕訳シート更新
  const ss = book.getSheetByName("siwake");
  const sValues = ss.getDataRange().getValues();
  const sLabels = sValues.shift();

  const sKamokuIndex = sLabels.indexOf("科目CD");
  const sLargeIndex  = sLabels.indexOf("大項目");
  const sSmallIndex  = sLabels.indexOf("小項目");

  for (let i = 0; i < sValues.length; i++) {
    const code = sValues[i][sKamokuIndex];
    if (map2[code]) {
      sValues[i][sLargeIndex] = map2[code].large;
      sValues[i][sSmallIndex] = map2[code].small;
    }
  }

  ss.getRange(2, 1, sValues.length, sValues[0].length).setValues(sValues);
}

//----------------------------------------------
//6,お店情報を更新
//----------------------------------------------
function setShops(params){

  // ★ shops を配列に復元（URLSearchParams → JSON文字列 → 配列）
  const shops = JSON.parse(params.shops || "[]");
  const code = Number(params.code); // 科目コード


  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName("各種リスト");

  const values = sheet.getDataRange().getValues();
  const header = values[0];

  // F列〜O列（10列分）の開始位置
  const shopStartCol = header.indexOf("お店1") + 1; // index → col番号

  // ★ 科目コード一致の行を探す
  let targetRow = -1;
  for (let i = 1; i < values.length; i++) {
    if (Number(values[i][0]) === code) {   // A列＝科目CD
      targetRow = i + 1;                  // シート行番号に変換
      break;
    }
  }
  if (targetRow === -1) {
    return ContentService.createTextOutput(
      JSON.stringify({ message: "科目コードが見つかりません" })
    );
  }

  // ★ shops を F列〜O列へ書き込み（不足分は空欄）
  const writeData = [];
  for (let i = 0; i < 10; i++) {
    writeData.push(shops[i] || "");
  }

  sheet.getRange(targetRow, shopStartCol, 1, 10).setValues([writeData]);

}



//-------------------------------------------
//    7,定期的な収支設定 更新
//-------------------------------------------
function setMonthly(e){
  const sh = SpreadsheetApp.getActive().getSheetByName("Monthly");
  const no = Number(e.no);

  if (!no) {
    return 'message: "No がありません"'
  }

  const lastRow = sh.getLastRow();

  // No の行を探す
  let targetRow = null;
  for (let r = 2; r <= lastRow; r++) {
    const value = Number(sh.getRange(r, 1).getValue());
    if (value === no) {
      targetRow = r;
      break;
    }
  }

  if (!targetRow) {
    return 'message: "該当する No がありません"'
  }

  // 更新データ
  const row = [
    no,
    e.name,
    e.day,
    e.kamoku1,
    e.kingaku,
    e.kamoku2,
    e.aite,
    e.naiyo,
    e.hindo,
    e.month1,
    e.month2,
    e.month3,
    e.month4,
    e.month5,
    e.month6,
    e.month7,
    e.month8,
    e.month9,
    e.month10,
    e.month11,
    e.month12
  ];

  sh.getRange(targetRow, 1, 1, row.length).setValues([row]);

  return "newNo:" + no
}




//-------------------------------------------
//    8,  定期的な収支設定　新規追加
//-------------------------------------------
function setMonthlyAdd(e){

    const sh = SpreadsheetApp.getActive().getSheetByName("Monthly")

    const lastRow = sh.getLastRow()
    const lastNo = Number(sh.getRange(lastRow, 1).getValue()) || 0
    const newNo = lastNo + 1

    const row = [
      newNo,
      e.name,
      e.day,
      e.kamoku1,
      e.kingaku,
      e.kamoku2,
      e.aite,
      e.naiyo,
      e.hindo,
      e.month1,
      e.month2,
      e.month3,
      e.month4,
      e.month5,
      e.month6,
      e.month7,
      e.month8,
      e.month9,
      e.month10,
      e.month11,
      e.month12
    ]

    sh.appendRow(row)

    return "newNo:" + newNo
}




//----------------------------------------------
// 9,CSV明細を保存する
//----------------------------------------------
function importEposCsv(data) {
  const accountCode = Number(data.accountCode);

  if (![201, 202].includes(accountCode)) {
    throw new Error("エポスカードの口座を選択してください。");
  }

  if (!Array.isArray(data.rows) || data.rows.length === 0) {
    throw new Error("CSV明細がありません。");
  }

  const sheet = prepareReconciliationSheet();
  const lastRow = sheet.getLastRow();

  const existingKeys = new Set();

  if (lastRow >= 2) {
    const keyColumn = RECONCILIATION_HEADERS.indexOf("重複キー") + 1;
    sheet.getRange(2, keyColumn, lastRow - 1, 1)
      .getValues()
      .forEach(row => existingKeys.add(String(row[0])));
  }

  const now = new Date();
  const newRows = [];
  let duplicateCount = 0;

  data.rows.forEach(row => {
    // 合計行や不完全な行は対象外
    if (!row.date || row.amount === "" || row.amount == null) {
      return;
    }

    const normalized = {
      ...row,
      date: normalizeEposDate(row.date)
    };

    const key = makeEposDuplicateKey(accountCode, normalized);

    if (existingKeys.has(key)) {
      duplicateCount++;
      return;
    }

    existingKeys.add(key);

    newRows.push([
      Utilities.getUuid(),
      accountCode,
      String(data.fileName || ""),
      String(normalized.type || ""),
      normalized.date,
      String(normalized.place || ""),
      String(normalized.content || ""),
      Number(normalized.amount),
      Number(normalized.paymentAmount ?? normalized.amount),
      String(normalized.paymentType || ""),
      key,
      now,
      "未照合",
      "",
      ""
    ]);
  });

  if (newRows.length > 0) {
    sheet.getRange(
      sheet.getLastRow() + 1,
      1,
      newRows.length,
      RECONCILIATION_HEADERS.length
    ).setValues(newRows);
  }

  return {
    success: true,
    importedCount: newRows.length,
    duplicateCount,
    message: `${newRows.length}件を取り込みました。重複スキップ：${duplicateCount}件`
  };
}


/**
 * 10,エポスカードのCSV明細と家計簿の仕訳を照合確定する。
 *
 * data:
 * {
 *   accountCode: 201,
 *   statementId: "CSV明細の明細ID",
 *   ledgerId: "家計簿の固有ID"
 * }
 *
 * 照合対象：
 * - 選択したカード側の仕訳1行
 * - 選択したCSV明細1行
 *
 * ペアIDで結びつく相手側の仕訳は変更しない。
 */
function confirmEposReconciliation(data) {
  const accountCode = Number(data.accountCode);
  const statementId = String(data.statementId || "").trim();
  const ledgerId = String(data.ledgerId || "").trim();

  if (![201, 202].includes(accountCode)) {
    throw new Error("エポスカードの科目CDが不正です。");
  }

  if (!statementId || !ledgerId) {
    throw new Error("CSV明細IDと家計簿固有IDが必要です。");
  }

  // 同時実行による二重確定を防止する
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const csvSheet = ss.getSheetByName("照合明細");
    const ledgerSheet = ss.getSheetByName("siwake");

    if (!csvSheet || !ledgerSheet) {
      throw new Error("照合明細またはsiwakeシートが見つかりません。");
    }

    const csvValues = csvSheet.getDataRange().getValues();
    const ledgerValues = ledgerSheet.getDataRange().getValues();

    if (csvValues.length < 2) {
      throw new Error("照合明細がありません。");
    }

    if (ledgerValues.length < 2) {
      throw new Error("家計簿に仕訳がありません。");
    }

    const csvHeaders = csvValues[0];
    const ledgerHeaders = ledgerValues[0];

    const ci = {
      id: csvHeaders.indexOf("明細ID"),
      code: csvHeaders.indexOf("口座科目CD"),
      date: csvHeaders.indexOf("利用日"),
      place: csvHeaders.indexOf("利用場所"),
      amount: csvHeaders.indexOf("利用金額"),
      paymentAmount: csvHeaders.indexOf("支払金額"),
      status: csvHeaders.indexOf("照合結果"),
      ledgerId: csvHeaders.indexOf("家計簿固有ID"),
      ledgerRow: csvHeaders.indexOf("候補行番号")
    };

    const li = {
      id: ledgerHeaders.indexOf("固有ID"),
      code: ledgerHeaders.indexOf("科目CD"),
      date: ledgerHeaders.indexOf("日付"),
      amount: ledgerHeaders.indexOf("金額"),
      result: ledgerHeaders.indexOf("照合結果"),
      checkedAt: ledgerHeaders.indexOf("確認日時")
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

    // CSV明細IDを検索
    const csvMatches = [];

    for (let i = 1; i < csvValues.length; i++) {
      if (String(csvValues[i][ci.id]) === statementId) {
        csvMatches.push({
          rowNo: i + 1,
          row: csvValues[i]
        });
      }
    }

    if (csvMatches.length !== 1) {
      throw new Error(
        csvMatches.length === 0
          ? "指定されたCSV明細が見つかりません。"
          : "CSV明細IDが重複しています。データを確認してください。"
      );
    }

    const csvMatch = csvMatches[0];
    const csvRow = csvMatch.row;

    if (Number(csvRow[ci.code]) !== accountCode) {
      throw new Error("CSV明細のカード科目CDが一致しません。");
    }

    const csvStatus = String(csvRow[ci.status] || "未照合");

    if (csvStatus === "照合済み") {
      throw new Error("このCSV明細はすでに照合済みです。");
    }

    if (csvStatus === "対象外") {
      throw new Error("対象外のCSV明細は照合できません。");
    }

    // 家計簿の固有IDを検索し、選択したカードの行だけを対象にする
    const ledgerMatches = [];

    for (let i = 1; i < ledgerValues.length; i++) {
      const row = ledgerValues[i];

      if (
        String(row[li.id] || "") === ledgerId &&
        Number(row[li.code]) === accountCode
      ) {
        ledgerMatches.push({
          rowNo: i + 1,
          row
        });
      }
    }

    if (ledgerMatches.length !== 1) {
      throw new Error(
        ledgerMatches.length === 0
          ? "指定されたカード側の仕訳が見つかりません。"
          : "カード側の固有IDが重複しています。データを確認してください。"
      );
    }

    const ledgerMatch = ledgerMatches[0];
    const ledgerRow = ledgerMatch.row;

    const ledgerStatus = String(ledgerRow[li.result] || "未照合");

    if (ledgerStatus === "照合済み") {
      throw new Error("この家計簿の取引はすでに照合済みです。");
    }

    if (ledgerStatus === "対象外") {
      throw new Error("対象外の家計簿取引は照合できません。");
    }

    // 日付が不正な場合は確定しない
    const csvDate = normalizeReconciliationDate(csvRow[ci.date]);
    const ledgerDate = normalizeReconciliationDate(ledgerRow[li.date]);

    if (!csvDate || !ledgerDate) {
      throw new Error("CSV明細または家計簿の日付を正しく読み取れません。");
    }

    // 支払金額が0の場合も正しく扱う
    const paymentValue = csvRow[ci.paymentAmount];
    const statementAmount =
      paymentValue !== "" && paymentValue != null
        ? Number(paymentValue)
        : Number(csvRow[ci.amount]);

    const ledgerAmount = Number(ledgerRow[li.amount]);

    if (
      !Number.isFinite(statementAmount) ||
      !Number.isFinite(ledgerAmount)
    ) {
      throw new Error("金額を正しく読み取れません。");
    }

    // 符号の違いは許容するが、金額自体は一致させる
    if (Math.abs(statementAmount) !== Math.abs(ledgerAmount)) {
      throw new Error("CSV明細と家計簿の金額が一致しません。");
    }

    // 日付差が3日を超える場合は確定しない
    const days = dateDifferenceDays(csvDate, ledgerDate);

    if (days === null || days > 3) {
      throw new Error("CSV明細と家計簿の日付が一致条件を満たしません。");
    }

    // 履歴に記録する利用日・利用先・金額を確定
    const historyDate = csvRow[ci.date];
    const historyPlace =
      ci.place >= 0 ? csvRow[ci.place] : "";

    const historyAmount = statementAmount;

    // 同じCSV明細が別の仕訳とすでに関連付けられていないか確認
    for (let i = 1; i < csvValues.length; i++) {
      if (i + 1 === csvMatch.rowNo) continue;

      const row = csvValues[i];

      if (
        Number(row[ci.code]) === accountCode &&
        String(row[ci.ledgerId] || "") === ledgerId &&
        String(row[ci.status] || "") === "照合済み"
      ) {
        throw new Error(
          "この家計簿の取引は別のCSV明細と照合済みです。"
        );
      }
    }

    // 同じ仕訳が別のCSV明細に使われていないか、保存先全体を確認
    for (let i = 1; i < csvValues.length; i++) {
      if (i + 1 === csvMatch.rowNo) continue;

      const row = csvValues[i];

      if (
        Number(row[ci.code]) === accountCode &&
        String(row[ci.ledgerId] || "") === ledgerId &&
        String(row[ci.status] || "") !== "対象外"
      ) {
        throw new Error(
          "この家計簿の取引は別のCSV明細に関連付けられています。"
        );
      }
    }

    const now = new Date();

    // カード側の仕訳1行だけを更新する
    ledgerSheet
      .getRange(ledgerMatch.rowNo, li.result + 1)
      .setValue("照合済み");

    ledgerSheet
      .getRange(ledgerMatch.rowNo, li.checkedAt + 1)
      .setValue(now);

    // CSV明細にも照合結果を保存する
    csvSheet
      .getRange(csvMatch.rowNo, ci.status + 1)
      .setValue("照合済み");

    csvSheet
      .getRange(csvMatch.rowNo, ci.ledgerId + 1)
      .setValue(ledgerId);

    csvSheet
      .getRange(csvMatch.rowNo, ci.ledgerRow + 1)
      .setValue(ledgerMatch.rowNo);

SpreadsheetApp.flush();

// 照合履歴を記録する
try {
  appendReconciliationHistory({
    operation: "照合確定",
    accountCode: accountCode,
    statementId: statementId,
    ledgerId: ledgerId,
    date: historyDate,
    place: historyPlace,
    amount: historyAmount
  });
} catch (err) {
  throw new Error(
    "照合状態の更新は実行されましたが、履歴の記録に失敗しました。" +
    "家計簿・CSV明細の状態を確認してください。詳細: " +
    err.message
  );
}

return {
  success: true,
  message: "照合を確定しました。履歴も記録しました。",
  accountCode,
  statementId,
  ledgerId,
  ledgerRowNo: ledgerMatch.rowNo,
  checkedAt: Utilities.formatDate(
    now,
    Session.getScriptTimeZone(),
    "yyyy-MM-dd HH:mm:ss"
  )
};

  } finally {
    lock.releaseLock();
  }
}




/**
 * 　11,エポスカードの照合を解除する。
 *
 * 通常の照合済み状態に加え、
 * 家計簿側だけ照合結果が空欄になっている不整合も解除できる。
 *
 * ただし、CSV明細と家計簿の関連付けが一意に確認できる場合に限る。
 *
 * data:
 * {
 *   accountCode: 201,
 *   ledgerId: "家計簿の固有ID"
 * }
 */
function cancelEposReconciliation(data) {
  const accountCode = Number(data.accountCode);
  const ledgerId = String(data.ledgerId || "").trim();

  if (![201, 202].includes(accountCode)) {
    throw new Error("エポスカードの科目CDが不正です。");
  }

  if (!ledgerId) {
    throw new Error("家計簿固有IDが必要です。");
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const csvSheet = ss.getSheetByName("照合明細");
    const ledgerSheet = ss.getSheetByName("siwake");

    if (!csvSheet || !ledgerSheet) {
      throw new Error(
        "照合明細またはsiwakeシートが見つかりません。"
      );
    }

    const csvValues = csvSheet.getDataRange().getValues();
    const ledgerValues = ledgerSheet.getDataRange().getValues();

    if (csvValues.length < 2 || ledgerValues.length < 2) {
      throw new Error("照合対象のデータがありません。");
    }

    const csvHeaders = csvValues[0];
    const ledgerHeaders = ledgerValues[0];

    const ci = {
      id: csvHeaders.indexOf("明細ID"),
      code: csvHeaders.indexOf("口座科目CD"),
      date: csvHeaders.indexOf("利用日"),
      place: csvHeaders.indexOf("利用場所"),
      amount: csvHeaders.indexOf("利用金額"),
      paymentAmount: csvHeaders.indexOf("支払金額"),
      status: csvHeaders.indexOf("照合結果"),
      ledgerId: csvHeaders.indexOf("家計簿固有ID"),
      ledgerRow: csvHeaders.indexOf("候補行番号")
    };

    const li = {
      id: ledgerHeaders.indexOf("固有ID"),
      code: ledgerHeaders.indexOf("科目CD"),
      result: ledgerHeaders.indexOf("照合結果"),
      checkedAt: ledgerHeaders.indexOf("確認日時")
    };

    for (const [key, index] of Object.entries(ci)) {
      if (index < 0) {
        throw new Error(
          "照合明細に必要な列がありません: " + key
        );
      }
    }

    for (const [key, index] of Object.entries(li)) {
      if (index < 0) {
        throw new Error(
          "siwakeに必要な列がありません: " + key
        );
      }
    }

    // ① 家計簿側の仕訳を特定
    const ledgerMatches = [];

    for (let i = 1; i < ledgerValues.length; i++) {
      const row = ledgerValues[i];

      if (
        String(row[li.id] || "").trim() === ledgerId &&
        Number(row[li.code]) === accountCode
      ) {
        ledgerMatches.push({
          rowNo: i + 1,
          row
        });
      }
    }

    if (ledgerMatches.length !== 1) {
      throw new Error(
        ledgerMatches.length === 0
          ? "指定されたカード側の仕訳が見つかりません。"
          : "カード側の固有IDが重複しています。安全のため解除を中止しました。"
      );
    }

    const ledgerMatch = ledgerMatches[0];
    const ledgerRow = ledgerMatch.row;
    const ledgerStatus = String(
      ledgerRow[li.result] || ""
    ).trim();

    // 「照合済み」または空欄のみ許可する
    if (ledgerStatus !== "照合済み" && ledgerStatus !== "") {
      throw new Error(
        "家計簿側の照合結果が想定外です: " + ledgerStatus
      );
    }

    // ② 家計簿固有IDに紐づくCSV明細を特定
    const csvMatches = [];

    for (let i = 1; i < csvValues.length; i++) {
      const row = csvValues[i];

      if (
        Number(row[ci.code]) === accountCode &&
        String(row[ci.ledgerId] || "").trim() === ledgerId &&
        String(row[ci.status] || "").trim() === "照合済み"
      ) {
        csvMatches.push({
          rowNo: i + 1,
          row
        });
      }
    }

    if (csvMatches.length !== 1) {
      throw new Error(
        csvMatches.length === 0
          ? "対応する照合済みCSV明細が見つかりません。データを確認してください。"
          : "複数のCSV明細が同じ仕訳に関連付いています。安全のため解除を中止しました。"
      );
    }

    const csvMatch = csvMatches[0];
    const csvRow = csvMatch.row;

    // ③ 候補行番号も確認する
    const savedRowNo = Number(csvRow[ci.ledgerRow]);

    if (
      Number.isFinite(savedRowNo) &&
      savedRowNo > 0 &&
      savedRowNo !== ledgerMatch.rowNo
    ) {
      throw new Error(
        "CSV明細の候補行番号と家計簿の行番号が一致しません。安全のため解除を中止しました。"
      );
    }

    // ④ 解除前のCSV明細情報を保持
    const paymentValue = csvRow[ci.paymentAmount];

    const historyAmount =
      paymentValue !== "" && paymentValue != null
        ? Number(paymentValue)
        : Number(csvRow[ci.amount]);

    const historyDate = csvRow[ci.date];
    const historyPlace =
      ci.place >= 0 ? csvRow[ci.place] : "";

    if (!Number.isFinite(historyAmount)) {
      throw new Error(
        "CSV明細の金額を読み取れません。解除を中止しました。"
      );
    }

    const statementId = String(csvRow[ci.id]);

    // ⑤ 家計簿側の照合結果・確認日時をクリア
    ledgerSheet
      .getRange(ledgerMatch.rowNo, li.result + 1)
      .clearContent();

    ledgerSheet
      .getRange(ledgerMatch.rowNo, li.checkedAt + 1)
      .clearContent();

    // CSV側を未照合に戻し、関連付けを解除
    csvSheet
      .getRange(csvMatch.rowNo, ci.status + 1)
      .setValue("未照合");

    csvSheet
      .getRange(csvMatch.rowNo, ci.ledgerId + 1)
      .clearContent();

    csvSheet
      .getRange(csvMatch.rowNo, ci.ledgerRow + 1)
      .clearContent();

    SpreadsheetApp.flush();

    // ⑥ 照合解除の履歴を記録
    try {
      appendReconciliationHistory({
        operation: "照合解除",
        accountCode: accountCode,
        statementId: statementId,
        ledgerId: ledgerId,
        date: historyDate,
        place: historyPlace,
        amount: historyAmount
      });
    } catch (err) {
      throw new Error(
        "照合解除の状態更新は実行されましたが、履歴の記録に失敗しました。" +
        "家計簿・CSV明細の状態を確認してください。詳細: " +
        err.message
      );
    }

    return {
      success: true,
      message: "照合を解除しました。履歴も記録しました。",
      accountCode: accountCode,
      statementId: statementId,
      ledgerId: ledgerId,
      ledgerRowNo: ledgerMatch.rowNo
    };

  } finally {
    lock.releaseLock();
  }
}




  /**
   * 12，手照合の一致確認を保存する
   *
   * payload:
   *   { id: "対象仕訳の固有ID" }
   *
   * 更新ルール:
   *   科目CD 400～599：自分とペアの2行を更新
   *   科目CD 100～299：自分の1行だけ更新
   *
   * 更新列:
   *   照合結果 = 照合済み
   *   確認日時 = 現在日時
   */
  function confirmManualReconciliation(payload) {
    const lock = LockService.getScriptLock();

    try {
      lock.waitLock(10000);

      const id = String(payload?.id ?? "").trim();

      if (!id) {
        throw new Error("固有IDが指定されていません");
      }

      if (typeof payload.checked !== "boolean") {
        throw new Error("照合状態が指定されていません");
      }

      const sh = SpreadsheetApp
        .getActiveSpreadsheet()
        .getSheetByName("siwake");

      if (!sh) {
        throw new Error("siwakeシートが見つかりません");
      }

      const values = sh.getDataRange().getValues();

      if (values.length < 2) {
        throw new Error("仕訳データがありません");
      }

      const headers = values[0];

      const index = {
        code: headers.indexOf("科目CD"),
        id: headers.indexOf("固有ID"),
        pairId: headers.indexOf("ペアID"),
        result: headers.indexOf("照合結果"),
        checkedAt: headers.indexOf("確認日時")
      };

      for (const [key, col] of Object.entries(index)) {
        if (col === -1) {
          throw new Error(`必要な列が見つかりません: ${key}`);
        }
      }

      // 固有IDで自分の行を検索
      const ownIndexes = [];

      for (let i = 1; i < values.length; i++) {
        if (String(values[i][index.id] ?? "").trim() === id) {
          ownIndexes.push(i);
        }
      }

      if (ownIndexes.length !== 1) {
        throw new Error(
          ownIndexes.length === 0
            ? "対象の固有IDが見つかりません"
            : "固有IDが重複しているため更新できません"
        );
      }

      const ownIndex = ownIndexes[0];
      const own = values[ownIndex];
      const pairId = String(own[index.pairId] ?? "").trim();
      const accountCode = Number(own[index.code]);

      if (!pairId) {
        throw new Error("ペアIDがないため更新できません");
      }

      // 同じペアIDを持つ相手を検索
      const counterpartIndexes = [];

      for (let i = 1; i < values.length; i++) {
        if (i === ownIndex) continue;

        if (
          String(values[i][index.pairId] ?? "").trim() === pairId
        ) {
          counterpartIndexes.push(i);
        }
      }

      if (counterpartIndexes.length !== 1) {
        throw new Error(
          counterpartIndexes.length === 0
            ? "ペアの相手が見つかりません"
            : "ペアの相手が複数あるため更新できません"
        );
      }

      // 更新対象を決定
      const updateIndexes = [ownIndex];

      if (accountCode >= 400 && accountCode <= 599) {
        updateIndexes.push(counterpartIndexes[0]);
      } else if (!(accountCode >= 100 && accountCode <= 299)) {
        throw new Error(`対象外の科目コードです: ${accountCode}`);
      }

      const status = payload.checked ? "照合済み" : "未照合";
      const checkedAt = payload.checked ? new Date() : "";

      for (const rowIndex of updateIndexes) {
        const sheetRow = rowIndex + 1;

        sh.getRange(sheetRow, index.result + 1)
          .setValue(status);

        sh.getRange(sheetRow, index.checkedAt + 1)
          .setValue(checkedAt);
      }

      SpreadsheetApp.flush();

      return {
        success: true,
        message: payload.checked
          ? "一致確認を登録しました"
          : "照合を解除しました",
        updatedCount: updateIndexes.length
      };

    } catch (err) {
      return {
        success: false,
        message: err.message || String(err)
      };

    } finally {
      if (lock.hasLock()) {
        lock.releaseLock();
      }
    }
  }






/**
 * 　13，残高確定を新規登録する。
 *
 * payload:
 * {
 *   accountCode: 100,
 *   date: "2026-10-20",
 *   confirmedBalance: 123456,
 *   memo: ""
 * }
 */
function registerBalanceConfirm(payload) {
  const input = validateBalanceConfirmPayload_(payload);

  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);

  try {
    const date = input.date;
    const accountCode = input.accountCode;

    // 同じ口座・同じ日付の確定残高があれば二重登録を防ぐ
    const existing = getBalanceConfirmList(accountCode);

    if (existing.some(item => item.date === input.date)) {
      throw new Error(
        "同じ口座・日付の確定残高が既に登録されています。既存レコードを更新してください。"
      );
    }

    const data = sSh.getDataRange().getValues();
    const targetDate = parseBalanceConfirmDate_(date);
    let maxNo = 0;

    // 同日の既存取引からNo.を取得する
    for (let i = 1; i < data.length; i++) {
      const rowDate = data[i][1];
      const rowNo = Number(data[i][2]);

      if (
        rowDate instanceof Date &&
        rowDate.getFullYear() === targetDate.getFullYear() &&
        rowDate.getMonth() === targetDate.getMonth() &&
        rowDate.getDate() === targetDate.getDate() &&
        Number.isFinite(rowNo)
      ) {
        if(rowNo<98){maxNo = Math.max(maxNo, rowNo);}
      }
    }

    const no = maxNo + 1;

    if (no >= 98) {
      throw new Error(
        "この日付ではNo.を確保できません。取引番号を確認してください。"
      );
    }

    const pairId = "BC-" + Utilities.getUuid();
    const firstRow = sSh.getLastRow() + 1;
    const timestamp = new Date();
    const inputter = "Newアプリ";

    // 初期調整額は0。monthlyStartBalance()で再計算する。
    const accountValues = createBalanceConfirmRow_({
      row: firstRow,
      date: targetDate,
      no: no,
      code: accountCode,
      amount: 0,
      confirmedBalance: input.confirmedBalance,
      pairId: pairId,
      memo: input.memo,
      timestamp: timestamp,
      inputter: inputter
    });

    const categoryValues = createBalanceConfirmRow_({
      row: firstRow + 1,
      date: targetDate,
      no: no,
      code: 499,
      amount: 0,
      confirmedBalance: input.confirmedBalance,
      pairId: pairId,
      memo: input.memo,
      timestamp: timestamp,
      inputter: inputter
    });

    sSh.getRange(firstRow, 1, 2, 20).setValues([
      accountValues,
      categoryValues
    ]);

    SpreadsheetApp.flush();

    // ここから並べ替え
    sSh.getRange('A1').activate();
    sSh.getRange(1, 1, sSh.getLastRow(), sSh.getLastColumn()).activate();
    sSh.getActiveRange()
      .offset(1, 0, sSh.getActiveRange().getNumRows() - 1)
      .sort([{column: 16, ascending: true}]);

    // 確定日以降の残高と調整取引を再計算
    monthlyStartBalance(
      targetDate.getFullYear(),
      targetDate.getMonth() 
    );

    return {
      status: "ok",
      pairId: pairId
    };

  } finally {
    lock.releaseLock();
  }
}


/**
 * 14，残高確定を更新する。
 *
 * payload:
 * {
 *   pairId: "BC-...",
 *   accountCode: 100,
 *   date: "2026-10-20",
 *   confirmedBalance: 123456,
 *   memo: ""
 * }
 */
function updateBalanceConfirm(payload) {
  const input = validateBalanceConfirmPayload_(payload);
  const pairId = String(payload.pairId || "").trim();

  if (!pairId) {
    throw new Error("更新対象のペアIDが指定されていません。");
  }

  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);

  try {
    const rows = findBalanceConfirmPairRows_(pairId);

    const accountRow = rows.find(item => {
      const code = Number(item.values[4]);
      return code >= 100 && code <= 299;
    });

    const categoryRow = rows.find(item => {
      const code = Number(item.values[4]);
      return code === 499 || code === 599;
    });

    if (!accountRow || !categoryRow) {
      throw new Error("残高確定のペアが正しくありません。");
    }

    if (Number(accountRow.values[4]) !== input.accountCode) {
      throw new Error("指定された口座と更新対象の口座が一致しません。");
    }

    const oldDate = accountRow.values[1];

    if (!(oldDate instanceof Date)) {
      throw new Error("更新前の日付を取得できません。");
    }

    const newDate = parseBalanceConfirmDate_(input.date);

    // 日付変更時も、両方の行を同時に更新する
    for (const item of rows) {
      const row = item.sheetRow;

      sSh.getRange(row, 1).setFormula(`=YEAR(B${row})`);
      sSh.getRange(row, 2).setValue(newDate);
      sSh.getRange(row, 4).setFormula(`=EOMONTH(B${row},0)`);
      sSh.getRange(row, 11).setValue(input.memo);
      sSh.getRange(row, 12).setValue(new Date());
      sSh.getRange(row, 13).setValue("Newアプリ");
      sSh.getRange(row, 15).setValue(input.confirmedBalance);
      sSh.getRange(row, 16).setFormula(
        `=TEXT(B${row},"YYYYMMDD")&TEXT(C${row},"00")&TEXT(E${row},"000")`
      );
      sSh.getRange(row, 17).setValue(pairId);
    }

    SpreadsheetApp.flush();

    // 古い日付と新しい日付のうち、早い月から再計算する
    const startDate = new Date(
      Math.min(
        oldDate.getFullYear(),
        newDate.getFullYear()
      ),
      Math.min(
        oldDate.getFullYear() === newDate.getFullYear()
          ? oldDate.getMonth()
          : oldDate.getFullYear() < newDate.getFullYear()
            ? oldDate.getMonth()
            : newDate.getMonth(),
        11
      ),
      1
    );

    // ここから並べ替え
    sSh.getRange('A1').activate();
    sSh.getRange(1, 1, sSh.getLastRow(), sSh.getLastColumn()).activate();
    sSh.getActiveRange()
      .offset(1, 0, sSh.getActiveRange().getNumRows() - 1)
      .sort([{column: 16, ascending: true}]);


    monthlyStartBalance(
      startDate.getFullYear(),
      startDate.getMonth() 
    );

    return {
      status: "ok",
      pairId: pairId
    };

  } finally {
    lock.releaseLock();
  }
}


/**
 * 15，残高確定を削除する。
 * ペアIDに紐づく2行をまとめて削除する。
 */
function deleteBalanceConfirm(payload) {
  const pairId = String(payload.pairId || "").trim();

  if (!pairId) {
    throw new Error("削除対象のペアIDが指定されていません。");
  }

  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);

  try {
    const rows = findBalanceConfirmPairRows_(pairId);

    const accountRow = rows.find(item => {
      const code = Number(item.values[4]);
      return code >= 100 && code <= 299;
    });

    const categoryRow = rows.find(item => {
      const code = Number(item.values[4]);
      return code === 499 || code === 599;
    });

    if (!accountRow || !categoryRow) {
      throw new Error("削除対象のペアが正しくありません。");
    }

    const date = accountRow.values[1];

    if (!(date instanceof Date)) {
      throw new Error("削除対象の日付を取得できません。");
    }

    // 行番号の大きい方から削除する
    const rowNumbers = rows
      .map(item => item.sheetRow)
      .sort((a, b) => b - a);

    rowNumbers.forEach(row => sSh.deleteRow(row));

    SpreadsheetApp.flush();

    // ここから並べ替え
    sSh.getRange('A1').activate();
    sSh.getRange(1, 1, sSh.getLastRow(), sSh.getLastColumn()).activate();
    sSh.getActiveRange()
      .offset(1, 0, sSh.getActiveRange().getNumRows() - 1)
      .sort([{column: 16, ascending: true}]);

    monthlyStartBalance(
      date.getFullYear(),
      date.getMonth() 
    );

    return {
      status: "ok",
      pairId: pairId
    };

  } finally {
    lock.releaseLock();
  }
}