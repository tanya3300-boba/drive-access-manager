/* ---------- 資料夾清單同步 ---------- */
function syncFolderList_(ss, rootId, levels, onNew) {
  const sh = ss.getSheetByName(SHEET.folders);
  const values = sh.getDataRange().getValues();
  const known = new Set(values.slice(2).map(r => String(r[3]).trim()).filter(Boolean));
  const root = Drive.Files.get(rootId, { supportsAllDrives: true, fields: 'driveId' });
  const found = []; let token;
  do {
    const res = Drive.Files.list({
      q: `'${rootId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
      corpora: 'drive', driveId: root.driveId, includeItemsFromAllDrives: true, supportsAllDrives: true,
      fields: 'nextPageToken,files(id,name)', pageToken: token,
    });
    (res.files || []).forEach(x => found.push(x));
    token = res.nextPageToken;
  } while (token);
  const codes = Object.keys(levels);
  let added = 0;
  found.forEach(x => {
    if (known.has(x.id)) return;
    const code = (x.name.match(/^[0-9][0-9-]*/) || [x.name])[0];
    const row = [code, x.name, '', x.id, '是', `=HYPERLINK("https://drive.google.com/drive/folders/${x.id}","開啟")`];
    codes.forEach(c => (NEW_FOLDER_DEFAULT[c] || ['無', '無']).forEach(v => row.push(v)));
    row.push('自動偵測新增；預設沒有任何組別是「本組」，要指定請填所屬組別');
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    added++; onNew(x.name);
  });
  return added;
}
function markMissing_(ss, row, missing) {
  const sh = ss.getSheetByName(SHEET.folders);
  const cell = sh.getRange(row, 2);
  const name = String(cell.getValue());
  const tag = '（已不存在）';
  if (missing && name.indexOf(tag) < 0) cell.setValue(name + tag);
  if (!missing && name.indexOf(tag) >= 0) cell.setValue(name.replace(tag, ''));
}
