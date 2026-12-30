import { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Shield, Trash2, UserPlus } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Common/Toast';
import Modal from '../components/Common/Modal';
import SubmitButton from '../components/Common/SubmitButton';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import { useAsyncSubmit } from '../hooks/useAsyncSubmit';

export default function RbacPage({ embedded = false }) {
  const { can } = useAuth();
  const { pushToast } = useToast();

  const [modules, setModules] = useState([]);
  const [roles, setRoles] = useState([]);
  const [users, setUsers] = useState([]);
  const [tab, setTab] = useState('users');

  const [roleModal, setRoleModal] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [roleForm, setRoleForm] = useState({ name: '', description: '', permissions: {} });

  const [userModal, setUserModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [userForm, setUserForm] = useState({ name: '', email: '', phone: '', password: '', role: '', isActive: true });
  const [savingRole, runSaveRole] = useAsyncSubmit();
  const [savingUser, runSaveUser] = useAsyncSubmit();

  const loadRbac = useCallback(async () => {
    try {
      const [mRes, rRes, uRes] = await Promise.all([
        api.get('/api/rbac/modules'),
        api.get('/api/rbac/roles'),
        api.get('/api/rbac/users'),
      ]);
      setModules(mRes.modules || []);
      setRoles(rRes.roles || []);
      setUsers(uRes.users || []);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [pushToast]);

  useEffect(() => {
    loadRbac();
  }, [loadRbac]);

  const togglePerm = (modKey, action) => {
    setRoleForm((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [modKey]: {
          ...(prev.permissions[modKey] || {}),
          [action]: !prev.permissions?.[modKey]?.[action],
        },
      },
    }));
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    await runSaveRole(async () => {
      try {
        if (editingRoleId) {
          await api.put(`/api/rbac/roles/${editingRoleId}`, roleForm);
          pushToast('Role permissions updated & active sessions refreshed');
        } else {
          await api.post('/api/rbac/roles', roleForm);
          pushToast('Role created');
        }
        setRoleModal(false);
        loadRbac();
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleDeleteRole = async (role) => {
    if (!window.confirm(`Delete role "${role.name}"?`)) return;
    try {
      await api.delete(`/api/rbac/roles/${role._id}`);
      pushToast('Role deleted');
      loadRbac();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    await runSaveUser(async () => {
      try {
        if (editingUserId) {
          const payload = { name: userForm.name, phone: userForm.phone, role: userForm.role, isActive: userForm.isActive };
          if (userForm.password) payload.password = userForm.password;
          await api.put(`/api/rbac/users/${editingUserId}`, payload);
          pushToast('User updated');
        } else {
          await api.post('/api/rbac/users', userForm);
          pushToast('User created');
        }
        setUserModal(false);
        loadRbac();
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete user "${u.email}"?`)) return;
    try {
      await api.delete(`/api/rbac/users/${u._id}`);
      pushToast('User deleted');
      loadRbac();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const userColumns = [
    { key: 'name', label: 'Full Name', width: 200 },
    { key: 'email', label: 'Email', width: 220 },
    { key: 'phone', label: 'Phone', width: 130 },
    { key: 'roleName', label: 'Assigned Role', width: 150, accessor: (r) => r.role?.name || '-' },
    {
      key: 'isActive',
      label: 'Status',
      width: 95,
      render: (r) => (
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${r.isActive ? 'bg-emerald-500/15 text-emerald-600' : 'bg-red-500/15 text-red-500'}`}>
          {r.isActive ? 'Active' : 'Disabled'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 100,
      sortable: false,
      filterable: false,
      exportable: false,
      render: (r) => (
        <div className="flex gap-1">
          {can('rbac', 'edit') && (
            <button
              type="button"
              onClick={() => {
                setEditingUserId(r._id);
                setUserForm({ name: r.name, email: r.email, phone: r.phone || '', password: '', role: r.role?._id || '', isActive: r.isActive });
                setUserModal(true);
              }}
              className="p-1 hover:bg-slate-500/15 rounded cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}
          {can('rbac', 'delete') && (
            <button type="button" onClick={() => handleDeleteUser(r)} className="p-1 text-red-500 hover:bg-red-500/10 rounded cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!embedded ? (
          <div>
            <h1 className="text-xl font-bold">Role-Based Access Control (RBAC)</h1>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              Add/remove users, create custom roles, and control module-by-module access permissions
            </p>
          </div>
        ) : (
          <div>
            <h2 className="text-base font-bold">Roles &amp; Access Control (RBAC)</h2>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              Add/remove users, create custom roles, and control module-by-module access permissions
            </p>
          </div>
        )}

        <div className="flex gap-2">
          {can('rbac', 'create') && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingRoleId(null);
                  setRoleForm({ name: '', description: '', permissions: {} });
                  setRoleModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border rounded-md cursor-pointer"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <Plus className="w-3.5 h-3.5" /> New Role
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingUserId(null);
                  setUserForm({ name: '', email: '', phone: '', password: '', role: roles[0]?._id || '', isActive: true });
                  setUserModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-md cursor-pointer"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                <UserPlus className="w-4 h-4" /> Add User
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex gap-2 border-b pb-2" style={{ borderColor: 'var(--color-border)' }}>
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${tab === 'users' ? 'text-white' : ''}`}
          style={tab === 'users' ? { backgroundColor: 'var(--color-primary)' } : undefined}
        >
          Users ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('roles')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${tab === 'roles' ? 'text-white' : ''}`}
          style={tab === 'roles' ? { backgroundColor: 'var(--color-primary)' } : undefined}
        >
          Roles & Permission Matrix ({roles.length})
        </button>
      </div>

      {tab === 'users' ? (
        <SheetGrid title="System Users" data={users} columns={userColumns} exportFilename="rbac-users" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((r) => (
            <div key={r._id} className="p-4 border space-y-3" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-base)' }}>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-sm flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-blue-600" /> {r.name}
                  </h3>
                  <p className="text-xs opacity-70 mt-0.5">{r.description || 'Custom role'}</p>
                </div>
                <div className="flex gap-1">
                  {can('rbac', 'edit') && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRoleId(r._id);
                        setRoleForm({ name: r.name, description: r.description || '', permissions: r.permissions || {} });
                        setRoleModal(true);
                      }}
                      className="p-1.5 hover:bg-slate-500/15 rounded cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {can('rbac', 'delete') && !r.isSystem && !r.isSuperAdmin && (
                    <button type="button" onClick={() => handleDeleteRole(r)} className="p-1.5 text-red-500 hover:bg-red-500/10 rounded cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="text-[11px] flex flex-wrap gap-1">
                {r.isSuperAdmin ? (
                  <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-600 font-semibold">ALL MODULES & ACTIONS</span>
                ) : (
                  modules
                    .filter((m) => Object.values(r.permissions?.[m.key] || {}).some(Boolean))
                    .map((m) => (
                      <span key={m.key} className="px-2 py-0.5 rounded bg-slate-500/10">
                        {m.label}
                      </span>
                    ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Role Permission Matrix Modal */}
      <Modal open={roleModal} onClose={() => setRoleModal(false)} title={editingRoleId ? 'Edit Role Permissions' : 'Create Custom Role'} size="xl">
        <form onSubmit={handleSaveRole} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Role Name *</label>
              <input required value={roleForm.name} onChange={(e) => setRoleForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent text-sm" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <div>
              <label className="block font-semibold mb-1">Description</label>
              <input value={roleForm.description} onChange={(e) => setRoleForm((p) => ({ ...p, description: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent text-sm" style={{ borderColor: 'var(--color-border)' }} />
            </div>
          </div>

          <div className="border rounded overflow-x-auto" style={{ borderColor: 'var(--color-border)' }}>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-slate-500/5 text-left" style={{ borderColor: 'var(--color-border)' }}>
                  <th className="p-2">Module</th>
                  <th className="p-2 text-center">View</th>
                  <th className="p-2 text-center">Create</th>
                  <th className="p-2 text-center">Edit</th>
                  <th className="p-2 text-center">Delete</th>
                  <th className="p-2 text-center">Export</th>
                  <th className="p-2 text-center">Approve</th>
                </tr>
              </thead>
              <tbody>
                {modules.map((m) => (
                  <tr key={m.key} className="border-b" style={{ borderColor: 'var(--color-border)' }}>
                    <td className="p-2 font-medium">{m.label}</td>
                    {['view', 'create', 'edit', 'delete', 'export', 'approve'].map((act) => (
                      <td key={act} className="p-2 text-center">
                        {m.actions.includes(act) ? (
                          <input
                            type="checkbox"
                            checked={Boolean(roleForm.permissions?.[m.key]?.[act])}
                            onChange={() => togglePerm(m.key, act)}
                          />
                        ) : (
                          <span className="opacity-25">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" disabled={savingRole} onClick={() => setRoleModal(false)} className="px-4 py-1.5 border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={savingRole}>Save Role</SubmitButton>
          </div>
        </form>
      </Modal>

      {/* User Modal */}
      <Modal open={userModal} onClose={() => setUserModal(false)} title={editingUserId ? 'Edit User' : 'Add New User'} size="md">
        <form onSubmit={handleSaveUser} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name *</label>
            <input required value={userForm.name} onChange={(e) => setUserForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          {!editingUserId && (
            <div>
              <label className="block text-xs font-semibold mb-1">Email *</label>
              <input type="email" required value={userForm.email} onChange={(e) => setUserForm((p) => ({ ...p, email: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input value={userForm.phone} onChange={(e) => setUserForm((p) => ({ ...p, phone: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Assign Role *</label>
            <select required value={userForm.role} onChange={(e) => setUserForm((p) => ({ ...p, role: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
              {roles.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{editingUserId ? 'New Password (leave blank to keep)' : 'Password (min 8 chars) *'}</label>
            <input type="password" minLength={editingUserId ? 0 : 8} required={!editingUserId} value={userForm.password} onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={userForm.isActive} onChange={(e) => setUserForm((p) => ({ ...p, isActive: e.target.checked }))} />
            Account Active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={savingUser} onClick={() => setUserModal(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={savingUser}>Save User</SubmitButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
