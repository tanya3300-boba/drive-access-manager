/* ---------- 建立表格範本 ---------- */
// 只建立缺少的分頁，不會覆蓋已有的資料
function setupTemplate() {
  const ss = SpreadsheetApp.getActive();
  const codes = Object.keys(NEW_FOLDER_DEFAULT);
  const names = ['核心管理', '營運組長', '組長', '組員', '志工', '外部協力'];
  const pad = (rows, w) => rows.map(r => r.concat(Array(w - r.length).fill('')));
  const top = ['編號', '資料夾名稱', '所屬組別', 'Folder ID', '限制存取', '連結'];
  const tabs = {
    [SHEET.people]: [['姓名', 'Email', '主要組別', '兼任組別', '權限層級', '狀態', '備註']],
    [SHEET.folders]: [
      top.concat(...codes.map((c, i) => [c + ' ' + names[i], '']), ['備註']),
      top.map(() => '').concat(...codes.map(() => ['本組', '他組']), ['']),
    ],
    [SHEET.levels]: [['層級代碼', '層級名稱']].concat(codes.map((c, i) => [c, names[i]])),
    [SHEET.exceptions]: [['Email', '資料夾編號', '權限', '原因']],
    [SHEET.settings]: pad([
      ['受保護帳號', '說明', '', '只加不減的檔案 ID', '說明', '', '根資料夾 ID', '說明'],
      [Session.getEffectiveUser().getEmail(), '腳本不會調整這些帳號'],
    ], 8),
    [SHEET.log]: [['時間', '模式', '資料夾', 'Email', '動作', '原權限', '目標權限', '結果']],
  };
  Object.keys(tabs).forEach(name => {
    if (ss.getSheetByName(name)) return;
    const rows = tabs[name];
    ss.insertSheet(name).getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  });
}
