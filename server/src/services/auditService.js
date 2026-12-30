import AuditLog from '../models/AuditLog.js';

export async function recordAudit({ req, user, module, action, entityId = '', summary, details = null }) {
  try {
    const actor = user || req?.user;
    await AuditLog.create({
      userId: actor?._id || null,
      userName: actor?.name || 'System',
      userEmail: actor?.email || '',
      module,
      action,
      entityId: entityId ? String(entityId) : '',
      summary,
      details,
      ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || '',
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}
