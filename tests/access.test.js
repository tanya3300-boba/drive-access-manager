const test = require('node:test'), assert = require('node:assert/strict');
const { createApp } = require('./gas-mock');
const { world, person } = require('./fixtures');
const ANN = 'ann@example.org', BEN = 'ben@example.org', MIA = 'mia@example.org', VENDOR = 'vendor@example.com';

test('grants each level the right role on own-team and other-team folders', () => {
  const w = world(); w.ctx.applyChanges();
  assert.equal(w.can('ops', ANN), 'fileOrganizer');
  assert.equal(w.can('speakers', BEN), 'fileOrganizer'); // own team
  assert.equal(w.can('ops', BEN), 'reader');             // other team
  assert.equal(w.can('speakers', MIA), 'reader');
  assert.equal(w.can('ops', MIA), null);
  assert.equal(w.can('payroll', BEN), null);
});

test('is idempotent: a second run finds nothing to change', () => {
  const w = world(); w.ctx.applyChanges();
  const before = w.calls.length;
  w.ctx.applyChanges();
  assert.equal(w.calls.length, before);
  assert.match(w.alerts.at(-1), /沒有需要變更的權限/);
});

test('preview and cancel never touch the drive', () => {
  const w = world({ confirm: false });
  w.ctx.previewChanges(); w.ctx.applyChanges();
  assert.deepEqual(w.calls, []);
});

test('deactivating a person revokes their folder access', () => {
  const w = world({ speakers: { [BEN]: 'fileOrganizer' }, people: [person('Ann', '營運', 'L0'), person('Ben', '講者', 'L2', '停用')] });
  w.ctx.applyChanges();
  assert.equal(w.can('speakers', BEN), null);
});

test('people who are not on the list keep their access, even when a folder becomes restricted', () => {
  const w = world(); w.ctx.applyChanges();
  assert.equal(w.files.ops.limited, true);
  assert.equal(w.can('ops', VENDOR), 'reader');
  assert.ok(!w.calls.some(c => c[0] === 'remove' && c[2] === VENDOR));
});

test('additive files keep every current reader', () => {
  const w = world(); w.ctx.applyChanges();
  assert.equal(w.can('strategy', MIA), 'reader'); // Mia lost the parent folder, not the document
});

test('individual exceptions override the level', () => {
  const w = world({ exceptions: [[BEN, '00-1', '檢視']] }); w.ctx.applyChanges();
  assert.equal(w.can('payroll', BEN), 'reader');
});

test('protected accounts are never changed', () => {
  const w = world({ people: [person('Admin', '營運', 'L5'), person('Ann', '營運', 'L0')] }); w.ctx.applyChanges();
  assert.equal(w.can('root', 'admin@example.org'), 'organizer');
  assert.ok(!w.calls.some(c => c[2] === 'admin@example.org'));
});

for (const [name, opts, re] of [
  ['an unknown level', { people: [person('Ben', '講者', 'L9')] }, /層級不存在：L9/],
  ['a mistyped role', { payroll: ['編緝', ...Array(11).fill('無')] }, /權限不正確：編緝/],
  ['a mistyped status', { people: [person('Ben', '講者', 'L2', '啓用')] }, /狀態不正確/],
]) test(`stops before any change on ${name}`, () => {
  const w = world({ speakers: { [BEN]: 'fileOrganizer' }, ...opts }); w.ctx.applyChanges();
  assert.deepEqual(w.calls, []);
  assert.match(w.alerts.at(-1), re);
});

test('new folders are added with default roles in the right columns', () => {
  const w = world({ files: { media: { name: '02 Media', parent: 'root' } } }); w.ctx.previewChanges();
  const row = w.rows('資料夾權限').at(-1);
  assert.equal(row[1], '02 Media'); assert.equal(row.length, 19); assert.match(row[18], /自動偵測新增/);
});

test('template creates every tab without overwriting', () => {
  const a = createApp({ files: {} }); a.ctx.setupTemplate();
  assert.equal(a.rows('資料夾權限')[0].length, 19);
  a.rows('人員名單').push(['keep']); a.ctx.setupTemplate();
  assert.equal(a.rows('人員名單').at(-1)[0], 'keep');
});
