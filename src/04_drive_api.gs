/* ---------- Drive API ---------- */
function listPerms_(fileId) {
  const out = []; let token;
  do {
    const res = Drive.Permissions.list(fileId, {
      supportsAllDrives: true, pageToken: token,
      fields: 'nextPageToken,permissions(id,type,role,emailAddress,permissionDetails)',
    });
    (res.permissions || []).forEach(p => {
      const d = p.permissionDetails || [];
      const direct = d.filter(x => !x.inherited);
      const hasDirect = d.length === 0 || direct.length > 0;
      const directRole = d.length === 0 ? p.role
        : direct.reduce((a, x) => (RANK[x.role] || 0) > (RANK[a] || 0) ? x.role : a, null);
      out.push({ id: p.id, type: p.type, role: p.role, emailAddress: p.emailAddress, hasDirect, directRole });
    });
    token = res.nextPageToken;
  } while (token);
  return out;
}
function createPerm_(fileId, email, role, type) {
  Drive.Permissions.create({ type: type || 'user', role, emailAddress: email }, fileId,
    { supportsAllDrives: true, sendNotificationEmail: false });
}
function updatePerm_(fileId, permId, role) {
  Drive.Permissions.update({ role }, fileId, permId, { supportsAllDrives: true });
}
function removePerm_(fileId, permId) {
  Drive.Permissions.remove(fileId, permId, { supportsAllDrives: true });
}
function setLimited_(fileId) {
  Drive.Files.update({ inheritedPermissionsDisabled: true }, fileId, null, { supportsAllDrives: true });
}
