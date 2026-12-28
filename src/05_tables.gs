/* ---------- 讀取表格 ---------- */
function readLevels_(ss) {
  const v = ss.getSheetByName(SHEET.levels).getDataRange().getValues().slice(1);
  const out = {}; let i = 0;
  v.forEach(r => { const c = String(r[0]).trim(); if (LEVEL_CODE.test(c)) out[c] = i++; });
  return out;
}
function readFolders_(ss, levels) {
  const v = ss.getSheetByName(SHEET.folders).getDataRange().getValues();
  const codes = Object.keys(levels);
  const out = [];
  for (let i = 2; i < v.length; i++) {
    const r = v[i];
    if (!String(r[3]).trim()) continue;
    const roles = {};
    codes.forEach(c => {
      const col = FIRST_LEVEL_COL + levels[c] * 2;
      roles[c] = [String(r[col] || '無').trim(), String(r[col + 1] || '無').trim()];
    });
    out.push({
      row: i + 1, code: String(r[0]).trim(), name: String(r[1]).replace('（已不存在）', '').trim(),
      group: String(r[2]).trim(), id: String(r[3]).trim(), limited: String(r[4]).trim() === '是', roles,
    });
  }
  return out;
}
function readPeople_(ss) {
  const v = ss.getSheetByName(SHEET.people).getDataRange().getValues().slice(1);
  return v.filter(r => String(r[0]).trim() || String(r[1]).trim()).map(r => ({
    name: String(r[0]).trim(), email: String(r[1]).trim().toLowerCase(),
    group: String(r[2]).trim(), group2: String(r[3]).trim(),
    level: String(r[4]).trim(), status: String(r[5]).trim(),
  }));
}
function readExceptions_(ss) {
  const v = ss.getSheetByName(SHEET.exceptions).getDataRange().getValues().slice(1);
  const out = {};
  v.forEach(r => {
    const email = String(r[0]).trim().toLowerCase(), code = String(r[1]).trim(), role = String(r[2]).trim();
    if (email && code && role) out[email + '|' + code] = role;
  });
  return out;
}
function readSettings_(ss) {
  const v = ss.getSheetByName(SHEET.settings).getDataRange().getValues().slice(1);
  const root = v.map(r => String(r[6] || '').trim()).filter(Boolean)[0];
  return {
    protected: new Set(v.map(r => String(r[0]).trim().toLowerCase()).filter(Boolean)),
    additive: v.map(r => String(r[3] || '').trim()).filter(Boolean),
    rootId: root || '',
  };
}

// 打錯字會被當成「無」而誤收權限，所以有任何不認得的值就整批停止
function validate_(ss, cfg, levels) {
  const errors = [];
  if (!cfg.rootId) errors.push('「設定」沒有填根資料夾 ID');
  if (!Object.keys(levels).length) errors.push('「層級說明」沒有任何層級');
  readPeople_(ss).forEach(p => {
    const who = '人員名單「' + (p.name || p.email) + '」';
    if (!['啟用', '停用'].includes(p.status)) errors.push(who + '狀態不正確：' + (p.status || '空白'));
    if (p.status !== '啟用') return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) errors.push(who + 'Email 不正確：' + (p.email || '空白'));
    if (levels[p.level] === undefined) errors.push(who + '層級不存在：' + (p.level || '空白'));
  });
  readFolders_(ss, levels).forEach(f => Object.keys(f.roles).forEach(l => f.roles[l].forEach(v => {
    if (!(v in ROLE_MAP)) errors.push('資料夾權限「' + f.name + '」' + l + ' 的權限不正確：' + v);
  })));
  Object.entries(readExceptions_(ss)).forEach(([k, v]) => {
    if (!(v in ROLE_MAP)) errors.push('個別例外「' + k.replace('|', '／') + '」的權限不正確：' + v);
  });
  if (errors.length) throw new Error('請先修正以下問題：\n• ' + errors.join('\n• '));
}
