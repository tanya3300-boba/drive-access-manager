function run_(apply) {
  const ss = SpreadsheetApp.getActive();
  const cfg = readSettings_(ss);
  const levels = readLevels_(ss);
  validate_(ss, cfg, levels);
  const mode = apply ? '套用' : '預覽';
  const now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm');
  const logs = [];
  const r = { add: 0, update: 0, remove: 0, limit: 0, lose: 0, keep: 0, newFolders: 0, missing: 0, total: 0 };
  const log = (name, email, action, from, to, result) => logs.push([now, mode, name, email, action, from, to, result]);
  const act = (kind, name, email, action, from, to, fn) => {
    r[kind]++; r.total++;
    if (!apply) return log(name, email, action, from, to, '待套用');
    try { fn(); log(name, email, action, from, to, '成功'); }
    catch (e) { log(name, email, action, from, to, '失敗：' + e.message); }
  };

  // ---------- 0. 同步資料夾清單 ----------
  r.newFolders = syncFolderList_(ss, cfg.rootId, levels, (name) => log(name, '', '新資料夾', '', '', '已加入「資料夾權限」，套用預設權限；要指定組別或限制存取請到該分頁調整'));
  const folders = readFolders_(ss, levels);
  const people = readPeople_(ss);
  const managed = new Set(people.map(p => p.email).filter(Boolean)); // 名單上的人（含停用）
  const exceptions = readExceptions_(ss);

  // ---------- 1. 只加不減的檔案 ----------
  cfg.additive.forEach(fileId => {
    let name = fileId, perms;
    try {
      name = Drive.Files.get(fileId, { supportsAllDrives: true, fields: 'name' }).name;
      perms = listPerms_(fileId);
    } catch (e) { return log(name, '', '錯誤', '', '', '讀取失敗：' + e.message); }
    perms.forEach(p => {
      const email = (p.emailAddress || '').toLowerCase();
      if (!email || cfg.protected.has(email)) return;
      if (p.type !== 'user' && p.type !== 'group') return;
      if (p.hasDirect) return; // 已直接分享在檔案上，不受資料夾限制影響
      const role = RANK[p.role] >= RANK.writer ? 'writer' : p.role;
      act('keep', name, email, '保留（直接加回）', label_(p.role), ROLE_LABEL[role],
        () => createPerm_(fileId, email, role, p.type));
    });
  });

  // ---------- 2. 逐一資料夾 ----------
  folders.forEach(f => {
    let meta, current;
    try {
      meta = Drive.Files.get(f.id, { supportsAllDrives: true, fields: 'trashed,inheritedPermissionsDisabled' });
      if (meta.trashed) throw new Error('已移到垃圾桶');
      current = listPerms_(f.id);
    } catch (e) {
      r.missing++; markMissing_(ss, f.row, true);
      return log(f.name, '', '跳過', '', '', '資料夾已不存在或無法讀取：' + e.message);
    }
    markMissing_(ss, f.row, false);
    const isLimited = !!meta.inheritedPermissionsDisabled;
    const willBeLimited = f.limited || isLimited;

    // 目標權限（只算名單上、啟用中的人）
    const target = {};
    people.forEach(p => {
      if (p.status !== '啟用' || !p.email) return;
      let label = exceptions[p.email + '|' + f.code] || null;
      if (!label && p.level && levels[p.level] !== undefined) {
        const own = p.group === f.group || (p.group2 && p.group2 === f.group);
        label = f.roles[p.level][own ? 0 : 1];
      }
      const role = ROLE_MAP[label];
      if (role) target[p.email] = role;
    });
    const byEmail = {};
    current.forEach(p => { if (p.emailAddress) byEmail[p.emailAddress.toLowerCase()] = p; });

    // 2a. 新增／調整
    Object.keys(target).forEach(email => {
      if (cfg.protected.has(email)) return;
      const want = target[email], p = byEmail[email];
      if (p && p.hasDirect) {
        if (p.directRole !== want) act('update', f.name, email, '調整', label_(p.directRole), ROLE_LABEL[want], () => updatePerm_(f.id, p.id, want));
        return;
      }
      if (p && !willBeLimited && RANK[p.role] >= RANK[want]) return; // 沿用上層已足夠
      act('add', f.name, email, '新增', p ? label_(p.role) + '（繼承）' : '', ROLE_LABEL[want], () => createPerm_(f.id, email, want, 'user'));
    });

    // 2b. 設為限制存取前：名單外、靠繼承看得到的人直接加回，保持「名單外不碰」
    if (f.limited && !isLimited) {
      current.forEach(p => {
        const email = (p.emailAddress || '').toLowerCase();
        if (!email || cfg.protected.has(email) || managed.has(email) || p.hasDirect) return;
        if (p.type !== 'user' && p.type !== 'group') return;
        const role = p.role === 'organizer' ? 'fileOrganizer' : p.role;
        act('keep', f.name, email, '保留（名單外，直接加回）', label_(p.role) + '（繼承）', ROLE_LABEL[role],
          () => createPerm_(f.id, email, role, p.type));
      });
    }
    if (f.limited && !isLimited) act('limit', f.name, '', '設為限制存取', '沿用上層', '只限表格授權', () => setLimited_(f.id));

    // 2c. 移除：只處理名單上的人；名單外的人一律不碰
    current.forEach(p => {
      const email = (p.emailAddress || '').toLowerCase();
      if (!email || cfg.protected.has(email) || target[email] || !managed.has(email)) return;
      if (p.type !== 'user' && p.type !== 'group') return;
      if (p.hasDirect) {
        act('remove', f.name, email, '移除', label_(p.directRole), '無', () => removePerm_(f.id, p.id));
      } else if (f.limited && !isLimited) {
        r.lose++; r.total++;
        log(f.name, email, '失去存取', label_(p.role) + '（繼承）', '無', apply ? '已隨限制存取生效' : '待套用');
      }
    });
  });

  if (!apply && r.limit > 0) log('', '', '提醒', '', '', '套用時會自動再跑一次，補齊下層資料夾（如 Strategy）在上層設限後的權限');
  if (logs.length === 0) log('', '', '—', '', '', '沒有需要變更的權限');
  const sh = ss.getSheetByName(SHEET.log);
  sh.getRange(sh.getLastRow() + 1, 1, logs.length, 8).setValues(logs);
  return r;
}

function label_(role) { return ROLE_LABEL[role] || role || ''; }
