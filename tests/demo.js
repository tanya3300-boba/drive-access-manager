// Previews and applies access for a fictional team, then prints the audit log.
const { world } = require('./fixtures');
const w = world();
w.ctx.applyChanges();
console.log(w.alerts[0] + '\n');
console.table(w.rows('執行紀錄').slice(1).filter(r => r[1] === '套用').map(r => ({ folder: r[2], email: r[3], action: r[4], from: r[5], to: r[6], result: r[7] })));
