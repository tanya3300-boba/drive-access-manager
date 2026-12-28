// A fictional organization. All names and addresses are made up.
const { createApp } = require('./gas-mock');
const ROLES = ['編輯', '編輯', '編輯', '編輯', '編輯', '檢視', '編輯', '檢視', '檢視', '無', '無', '無']; // L0..L5 × [own, other]
const ADMIN_ONLY = ['編輯', '編輯', ...Array(10).fill('無')];
const person = (name, group, level, status = '啟用') => [name, name.toLowerCase() + '@example.org', group, '', level, status];

function world(o = {}) {
  const files = {
    root: { name: 'Event 2027', direct: { 'admin@example.org': 'organizer', 'vendor@example.com': 'reader', 'mia@example.org': 'reader', ...o.rootDirect } },
    ops: { name: '00 Operations', parent: 'root' },
    speakers: { name: '01 Speakers', parent: 'root', limited: true, direct: { ...o.speakers } },
    payroll: { name: '00-1 Payroll', parent: 'ops' },
    strategy: { name: 'Strategy doc', parent: 'ops', isFile: true },
    ...o.files,
  };
  const folder = (code, id, group, roles, limited = '是') => [code, files[id].name, group, id, limited, '', ...roles, ''];
  const app = createApp({ files, confirm: o.confirm, tabs: {
    人員名單: [['姓名', 'Email', '主要組別', '兼任組別', '權限層級', '狀態'],
      ...(o.people || [person('Ann', '營運', 'L0'), person('Ben', '講者', 'L2'), person('Mia', '講者', 'L4')])],
    資料夾權限: [['編號'], [''], folder('00', 'ops', '營運', ROLES), folder('00-1', 'payroll', '營運', o.payroll || ADMIN_ONLY), folder('01', 'speakers', '講者', ROLES)],
    // The last row is a note in column A, not a level.
    層級說明: [['層級代碼'], ['L0'], ['L1'], ['L2'], ['L3'], ['L4'], ['L5'], [''], ['權限用語']],
    個別例外: [['Email', '資料夾編號', '權限'], ...(o.exceptions || [])],
    設定: [['受保護帳號', '', '', '只加不減的檔案 ID', '', '', '根資料夾 ID'], ['admin@example.org', '', '', 'strategy', '', '', 'root']],
    執行紀錄: [['時間', '模式', '資料夾', 'Email', '動作', '原權限', '目標權限', '結果']],
  } });
  return Object.assign(app, { files });
}
module.exports = { world, person };
