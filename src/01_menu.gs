function onOpen() {
  SpreadsheetApp.getUi().createMenu('權限管理')
    .addItem('套用權限變更（會先顯示摘要）', 'applyChanges')
    .addItem('只預覽，不套用', 'previewChanges')
    .addSeparator()
    .addItem('建立表格範本（只需一次）', 'setupTemplate')
    .addItem('建立套用按鈕（只需一次）', 'createApplyButton')
    .addToUi();
}

function createApplyButton() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET.people);
  const blob = Utilities.newBlob(Utilities.base64Decode(BUTTON_PNG), 'image/png', 'apply.png');
  const img = sh.insertImage(blob, 10, 1); // J1
  img.setWidth(180).setHeight(36);
  img.assignScript('applyChanges');
  SpreadsheetApp.getActive().toast('按鈕已放在「人員名單」右上角，可以拖到任何位置', '權限管理', 6);
}

function previewChanges() {
  const r = guarded_(() => run_(false));
  if (!r) return;
  SpreadsheetApp.getUi().alert('預覽完成（沒有改動 Drive）', summary_(r) + '\n\n明細在「執行紀錄」。', SpreadsheetApp.getUi().ButtonSet.OK);
}

function applyChanges() {
  const ui = SpreadsheetApp.getUi();
  const r = guarded_(() => run_(false));
  if (!r) return;
  if (r.total === 0) {
    ui.alert('沒有需要變更的權限', '表格和 Drive 目前一致。' + (r.newFolders ? '\n（已把新資料夾加進「資料夾權限」）' : ''), ui.ButtonSet.OK);
    return;
  }
  const ok = ui.alert('確定要套用以下變更？', summary_(r) + '\n\n明細已寫在「執行紀錄」（模式＝預覽）。不會寄通知信。', ui.ButtonSet.OK_CANCEL);
  if (ok !== ui.Button.OK) return;
  const done = guarded_(() => {
    const a = run_(true);
    // 有資料夾剛設為限制存取時，下層資料夾的繼承權限會改變，所以再跑一次補齊
    if (a.limit > 0) run_(true);
    return a;
  });
  if (!done) return;
  ui.alert('套用完成', '結果寫在「執行紀錄」（模式＝套用）。', ui.ButtonSet.OK);
}

function summary_(r) {
  const lines = [];
  if (r.newFolders) lines.push(`• 新偵測到的資料夾：${r.newFolders} 個（已用預設權限加進「資料夾權限」）`);
  if (r.add) lines.push(`• 新增權限：${r.add} 筆`);
  if (r.update) lines.push(`• 調整權限：${r.update} 筆`);
  if (r.remove) lines.push(`• 移除權限：${r.remove} 筆（只限名單上的人）`);
  if (r.limit) lines.push(`• 設為限制存取的資料夾：${r.limit} 個`);
  if (r.lose) lines.push(`• 因限制存取而失去權限：${r.lose} 筆`);
  if (r.keep) lines.push(`• 保留原有權限（只加不減檔案、名單外的人），直接加回：${r.keep} 筆`);
  if (r.missing) lines.push(`• 已不存在而跳過的資料夾：${r.missing} 個`);
  return lines.length ? lines.join('\n') : '沒有需要變更的權限';
}

// 同一時間只允許一個人執行；表格有錯時顯示原因並停止，不會動到 Drive
function guarded_(fn) {
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(5000)) {
    SpreadsheetApp.getUi().alert('有人正在執行權限同步，請稍後再試。');
    return null;
  }
  try { return fn(); }
  catch (e) { SpreadsheetApp.getUi().alert('沒有執行', e.message, SpreadsheetApp.getUi().ButtonSet.OK); return null; }
  finally { lock.releaseLock(); }
}
