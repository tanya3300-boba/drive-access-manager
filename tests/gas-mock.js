// In-memory spreadsheet and shared drive, so the real files in src/ run unmodified under Node.
// The drive models permission inheritance and the "limited access" flag.
const fs = require('fs'), path = require('path'), vm = require('vm');
const loose = t => new Proxy(t, { get: (o, k, self) => k in o ? o[k] : typeof k === 'symbol' ? undefined : () => self });

function sheet(name, rows) {
  const range = (r, c, h = 1, w = 1) => ({
    getValue: () => (rows[r - 1] || [])[c - 1] ?? '',
    setValue: v => { rows[r - 1][c - 1] = v; },
    setValues: v => v.forEach((row, i) => {
      if (row.length !== w || v.length !== h) throw new Error('range size mismatch');
      while (rows.length < r + i) rows.push([]);
      row.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = x; });
    }),
  });
  return { rows, getRange: range, getLastRow: () => rows.length,
    getDataRange: () => { const w = Math.max(...rows.map(r => r.length)); return { getValues: () => rows.map(r => Array.from({ length: w }, (_, i) => r[i] ?? '')) }; } };
}

function drive(files) {
  const calls = [];
  const get = id => { if (!files[id]) throw new Error('File not found: ' + id); return files[id]; };
  const effective = id => { // email -> [{ role, inherited }]
    const f = get(id), out = {};
    Object.entries(f.direct || {}).forEach(([e, role]) => (out[e] = out[e] || []).push({ role, inherited: false }));
    if (f.parent && !f.limited) Object.entries(effective(f.parent)).forEach(([e, d]) => d.forEach(x => (out[e] = out[e] || []).push({ role: x.role, inherited: true })));
    return out;
  };
  const RANK = ['reader', 'commenter', 'writer', 'fileOrganizer', 'organizer'];
  const strongest = d => d.map(x => x.role).sort((a, b) => RANK.indexOf(b) - RANK.indexOf(a))[0];
  const api = {
    Files: {
      get: id => ({ name: get(id).name, driveId: 'drive', trashed: !!get(id).trashed, inheritedPermissionsDisabled: !!get(id).limited }),
      list: ({ q }) => ({ files: Object.entries(files).filter(([, f]) => f.parent === q.match(/'([^']+)'/)[1] && !f.isFile && !f.trashed).map(([id, f]) => ({ id, name: f.name })) }),
      update: (patch, id) => { calls.push(['limit', id]); get(id).limited = patch.inheritedPermissionsDisabled; },
    },
    Permissions: {
      list: id => ({ permissions: Object.entries(effective(id)).map(([e, d]) => ({ id: 'perm:' + e, type: 'user', emailAddress: e, role: strongest(d), permissionDetails: d })) }),
      create: (p, id) => { calls.push(['create', id, p.emailAddress, p.role]); (get(id).direct ||= {})[p.emailAddress] = p.role; },
      update: (p, id, pid) => { calls.push(['update', id, pid.slice(5), p.role]); get(id).direct[pid.slice(5)] = p.role; },
      remove: (id, pid) => { const e = pid.slice(5); if (!get(id).direct?.[e]) throw new Error('Permission not found'); calls.push(['remove', id, e]); delete get(id).direct[e]; },
    },
  };
  return { api, calls, can: (id, e) => { const d = effective(id)[e]; return d ? strongest(d) : null; } };
}

function createApp({ files, tabs = {}, confirm = true }) {
  const book = Object.fromEntries(Object.entries(tabs).map(([n, r]) => [n, sheet(n, r)]));
  const d = drive(files), alerts = [];
  const ss = { getSheetByName: n => book[n] || null, insertSheet: n => (book[n] = sheet(n, [])), toast() {} };
  const ui = loose({ ButtonSet: {}, Button: { OK: 'OK' }, alert: (...a) => { alerts.push(a.filter(x => typeof x === 'string').join('\n')); return confirm ? 'OK' : 'CANCEL'; } });
  const ctx = { console, Drive: d.api, SpreadsheetApp: { getActive: () => ss, getUi: () => ui },
    Utilities: { formatDate: () => '2026-12-28 12:00' }, Session: { getEffectiveUser: () => ({ getEmail: () => 'admin@example.org' }) },
    LockService: { getDocumentLock: () => ({ tryLock: () => true, releaseLock() {} }) } };
  vm.createContext(ctx);
  const dir = path.join(__dirname, '..', 'src');
  fs.readdirSync(dir).filter(f => f.endsWith('.gs')).sort().forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }));
  return { ctx, alerts, calls: d.calls, can: d.can, rows: n => book[n].rows };
}
module.exports = { createApp };
