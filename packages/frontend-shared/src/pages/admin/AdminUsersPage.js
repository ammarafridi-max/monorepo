'use client';

import { useState } from 'react';
import { Users, Plus, Pencil, Trash2, Loader2, Eye, EyeOff, KeyRound, Building2, ShieldCheck } from 'lucide-react';
import { useGetAdminUsers } from '../../hooks/admin-users/useGetAdminUsers';
import { useCreateAdminUser } from '../../hooks/admin-users/useCreateAdminUser';
import { useUpdateAdminUser } from '../../hooks/admin-users/useUpdateAdminUser';
import { useSetAdminUserPassword } from '../../hooks/admin-users/useSetAdminUserPassword';
import { useDeleteAdminUser } from '../../hooks/admin-users/useDeleteAdminUser';
import { useAdminUserOrganizations } from '../../hooks/admin-users/useAdminUserOrganizations';
import AdminSearchInput from '../../components/admin/AdminSearchInput';
import FilterMenu from '../../components/admin/FilterMenu';
import AdminFab from '../../components/admin/AdminFab';
import { fmtDate } from '../../components/admin/format';
import { Modal } from '../../components/admin/ModalShell';
import { inputSoftCls as inputCls } from '../../components/admin/formClasses';

const DEFAULT_ROLES = ['admin', 'agent', 'blog-manager'];
const STATUSES = ['ACTIVE', 'INACTIVE'];

const ROLE_CFG = {
  admin:          { label: 'Admin',        cls: 'bg-purple-50 text-purple-700 border-purple-200' },
  agent:          { label: 'Agent',        cls: 'bg-blue-50   text-blue-700   border-blue-200'   },
  'blog-manager': { label: 'Blog Manager', cls: 'bg-green-50  text-green-700  border-green-200'  },
  support:        { label: 'Support',      cls: 'bg-amber-50  text-amber-700  border-amber-200'  },
};

const STATUS_CFG = {
  ACTIVE:   { dot: 'bg-green-500', cls: 'text-green-700'  },
  INACTIVE: { dot: 'bg-gray-400',  cls: 'text-gray-500'   },
};

function RoleBadge({ role }) {
  const cfg = ROLE_CFG[role] ?? { label: role, cls: 'bg-gray-100 text-gray-500 border-gray-200' };
  return (
    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

function MembershipBadges({ user, organizations }) {
  if (user.isSuperAdmin) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border bg-gray-900 text-white border-gray-900">
        <ShieldCheck size={11} /> Super Admin
      </span>
    );
  }
  const memberships = user.memberships ?? [];
  if (!memberships.length) return <span className="text-xs text-gray-400">No access</span>;
  const nameOf = (key) => organizations.find((org) => org.key === key)?.name ?? key;
  return (
    <div className="flex flex-wrap gap-1">
      {memberships.map(({ organization, role }) => (
        <span key={organization} className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${ROLE_CFG[role]?.cls ?? 'bg-gray-100 text-gray-500 border-gray-200'}`}>
          {nameOf(organization)} · {ROLE_CFG[role]?.label ?? role}
        </span>
      ))}
    </div>
  );
}

function MembershipEditor({ value, onChange, organizations, roles }) {
  const roleFor = (key) => value.find(({ organization }) => organization === key)?.role ?? '';
  function setRole(key, role) {
    const rest = value.filter(({ organization }) => organization !== key);
    onChange(role ? [...rest, { organization: key, role }] : rest);
  }
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-600 mb-1.5">Organizations and roles</label>
      <div className="border border-gray-200 rounded-xl divide-y divide-gray-100">
        {organizations.map(({ key, name }) => (
          <div key={key} className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="flex items-center gap-2 text-sm text-gray-700">
              <Building2 size={13} className="text-gray-400" /> {name}
            </span>
            <select value={roleFor(key)} onChange={(e) => setRole(key, e.target.value)} className={`${inputCls} max-w-[160px] py-1.5`}>
              <option value="">No access</option>
              {roles.map((r) => (
                <option key={r} value={r}>{ROLE_CFG[r]?.label ?? r}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusDot({ status }) {
  const cfg = STATUS_CFG[status] ?? { dot: 'bg-gray-400', cls: 'text-gray-500' };
  return (
    <span className={`flex items-center gap-1.5 text-xs font-medium ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {status === 'ACTIVE' ? 'Active' : 'Inactive'}
    </span>
  );
}


function UserModal({ initial, onClose, onSave, saving, roles, organizations }) {
  const isEdit = !!initial;
  const managed = Boolean(organizations);
  const isSuperAdmin = Boolean(initial?.isSuperAdmin);
  const [form, setForm] = useState(
    isEdit
      ? { name: initial.name, email: initial.email, role: initial.role, status: initial.status, memberships: initial.memberships ?? [] }
      : { name: '', username: '', email: '', password: '', role: roles[roles.length - 1], status: 'ACTIVE', memberships: [] },
  );
  const [showPw, setShowPw] = useState(false);

  function set(key, value) { setForm((p) => ({ ...p, [key]: value })); }

  const canSave = isEdit
    ? form.name.trim() && form.email.trim()
    : form.name.trim() && form.username.trim() && form.email.trim() && form.password.length >= 8;

  return (
    <Modal size="md" title={isEdit ? 'Edit User' : 'New User'} onClose={onClose}>
        <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Full Name <span className="text-red-500">*</span></label>
            <input type="text" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Jane Smith" maxLength={100} className={inputCls} />
          </div>

          {!isEdit && (
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Username <span className="text-red-500">*</span></label>
              <input type="text" value={form.username} onChange={(e) => set('username', e.target.value.toLowerCase())} placeholder="janesmith01" minLength={8} maxLength={50} className={`${inputCls} font-mono`} />
              <p className="text-[11px] text-gray-400 mt-1">Min. 8 characters, lowercase.</p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Email <span className="text-red-500">*</span></label>
            <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="jane@example.com" className={inputCls} />
          </div>

          {!isEdit && (
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Password <span className="text-red-500">*</span></label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => set('password', e.target.value)}
                  placeholder="Min. 8 characters"
                  minLength={8}
                  className={`${inputCls} pr-10`}
                />
                <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
          )}

          {isSuperAdmin ? (
            <p className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5">
              The Super Admin is an admin in every organization. Their access and status cannot be changed here.
            </p>
          ) : managed ? (
            <MembershipEditor
              value={form.memberships}
              onChange={(memberships) => set('memberships', memberships)}
              organizations={organizations}
              roles={roles}
            />
          ) : (
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Role <span className="text-red-500">*</span></label>
              <select value={form.role} onChange={(e) => set('role', e.target.value)} className={inputCls}>
                {roles.map((r) => (
                  <option key={r} value={r}>{ROLE_CFG[r]?.label ?? r}</option>
                ))}
              </select>
            </div>
          )}

          {!isSuperAdmin && <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Status</label>
            <div className="flex gap-2">
              {STATUSES.map((s) => (
                <label key={s} className={`flex-1 flex items-center justify-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all text-xs font-semibold ${
                  form.status === s ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'
                }`}>
                  <input type="radio" name="status" value={s} checked={form.status === s} onChange={() => set('status', s)} className="sr-only" />
                  <span className={`w-1.5 h-1.5 rounded-full ${s === 'ACTIVE' ? 'bg-green-500' : 'bg-gray-400'}`} />
                  {s === 'ACTIVE' ? 'Active' : 'Inactive'}
                </label>
              ))}
            </div>
          </div>}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-gray-100 bg-gray-50/60">
          <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition">Cancel</button>
          <button
            onClick={() => onSave(form)}
            disabled={!canSave || saving}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold bg-primary-700 hover:bg-primary-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl transition"
          >
            {saving && <Loader2 size={12} className="animate-spin" />}
            {isEdit ? 'Save Changes' : 'Create User'}
          </button>
        </div>
    </Modal>
  );
}

function SetPasswordModal({ user, onClose, onSave, saving }) {
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);

  const mismatch = passwordConfirm.length > 0 && password !== passwordConfirm;
  const canSave = password.length >= 8 && password === passwordConfirm;

  return (
    <Modal
      size="md"
      title="Set Password"
      subtitle={`@${user.username}`}
      subtitleClass="text-[11px] text-gray-400 font-mono mt-0.5"
      onClose={onClose}
    >
        <div className="px-6 py-5 space-y-4">
          <p className="text-xs text-gray-500">
            Setting a new password signs this user out of all their existing sessions.
          </p>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">New Password <span className="text-red-500">*</span></label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                minLength={8}
                className={`${inputCls} pr-10`}
              />
              <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Confirm Password <span className="text-red-500">*</span></label>
            <input
              type={showPw ? 'text' : 'password'}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              placeholder="Re-enter the new password"
              className={inputCls}
            />
            {mismatch && <p className="text-[11px] text-red-500 mt-1">Passwords do not match.</p>}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-gray-100 bg-gray-50/60">
          <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition">Cancel</button>
          <button
            onClick={() => onSave({ password, passwordConfirm })}
            disabled={!canSave || saving}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold bg-primary-700 hover:bg-primary-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl transition"
          >
            {saving && <Loader2 size={12} className="animate-spin" />}
            Set Password
          </button>
        </div>
    </Modal>
  );
}

export default function AdminUsersPage({ roles: brandRoles = DEFAULT_ROLES }) {
  const { access } = useAdminUserOrganizations();
  const managed = Boolean(access?.managesMemberships);
  const organizations = managed ? access.organizations : null;
  const roles = managed ? access.roles : brandRoles;
  const canManage = access?.canManage ?? !managed;

  const [search, setSearch]  = useState('');
  const [role, setRole]      = useState('');
  const [status, setStatus]  = useState('');
  const [organization, setOrganization] = useState('');
  const [modal,    setModal]    = useState(null);
  const [pwUser,   setPwUser]   = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  const { users = [], isLoadingUsers } = useGetAdminUsers({
    search: search.trim() || undefined,
    role: role || undefined,
    status: status || undefined,
    organization: (managed && organization) || undefined,
  });
  const { createUser, isCreating }     = useCreateAdminUser();
  const { updateUser, isUpdating }     = useUpdateAdminUser();
  const { setPassword, isSettingPassword } = useSetAdminUserPassword();

  const { deleteUser, isDeleting: isDeletingUser } = useDeleteAdminUser();

  const saving = isCreating || isUpdating;

  function handleSave(form) {
    if (modal === 'new') {
      createUser(form, { onSuccess: () => setModal(null) });
    } else {
      const accessFields = modal.isSuperAdmin
        ? {}
        : managed
          ? { status: form.status, memberships: form.memberships }
          : { status: form.status, role: form.role };
      updateUser(
        { username: modal.username, userData: { name: form.name, email: form.email, ...accessFields } },
        { onSuccess: () => setModal(null) },
      );
    }
  }

  function handleDelete(username) {
    deleteUser(username, { onSettled: () => setDeleteId(null) });
  }

  function handleSetPassword(passwordData) {
    setPassword(
      { username: pwUser.username, passwordData },
      { onSuccess: () => setPwUser(null) },
    );
  }

  return (
    <>
      {modal && (
        <UserModal
          initial={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSave={handleSave}
          saving={saving}
          roles={roles}
          organizations={organizations}
        />
      )}

      {pwUser && (
        <SetPasswordModal
          user={pwUser}
          onClose={() => setPwUser(null)}
          onSave={handleSetPassword}
          saving={isSettingPassword}
        />
      )}

      <div className="max-w-7xl mx-auto space-y-5">

        <div>
          <h2 className="text-2xl font-extrabold text-gray-900">Admin Users</h2>
          <p className="text-sm text-gray-500 mt-0.5">{users.length} user{users.length !== 1 ? 's' : ''} total</p>
        </div>

        {canManage && <AdminFab onClick={() => setModal('new')} label="Create a new user" />}

        <div className="flex items-center gap-3">
          <AdminSearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by name, username, or email"
            className="flex-1"
          />
          {managed && (
            <FilterMenu
              value={organization}
              onChange={setOrganization}
              icon={Building2}
              label="Filter by organization"
              options={[
                { value: '', label: 'All organizations' },
                ...organizations.map((org) => ({ value: org.key, label: org.name })),
              ]}
            />
          )}
          <FilterMenu
            value={role}
            onChange={setRole}
            icon={Users}
            label="Filter by role"
            options={[
              { value: '', label: 'All roles' },
              ...roles.map((item) => ({ value: item, label: ROLE_CFG[item]?.label ?? item })),
            ]}
          />
          <FilterMenu
            value={status}
            onChange={setStatus}
            label="Filter by status"
            options={[
              { value: '', label: 'All statuses' },
              ...STATUSES.map((item) => ({ value: item, label: item })),
            ]}
          />
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          {isLoadingUsers ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 size={22} className="animate-spin text-gray-300" />
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center">
                <Users size={22} className="text-gray-400" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-600">No users yet</p>
                <p className="text-xs text-gray-400 mt-1">Create your first user to grant admin access.</p>
              </div>
              {canManage && <button onClick={() => setModal('new')} className="flex items-center gap-1.5 text-xs font-bold bg-primary-700 hover:bg-primary-800 text-white px-4 py-2 rounded-xl transition-colors">
                <Plus size={13} /> New User
              </button>}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[700px]">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/60">
                    {['User', 'Email', managed ? 'Organizations' : 'Role', 'Status', 'Created', ''].map((h, i) => (
                      <th key={i} className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wide px-4 py-3 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {users.map((user) => (
                    <tr key={user._id} className={`hover:bg-gray-50/60 transition-colors group ${isDeletingUser ? 'pointer-events-none' : ''}`}>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center shrink-0">
                            <span className="text-xs font-bold text-primary-700">
                              {user.name?.charAt(0).toUpperCase() ?? '?'}
                            </span>
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900 leading-snug">{user.name}</p>
                            <p className="text-[11px] text-gray-400 font-mono">@{user.username}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-sm text-gray-600">{user.email}</td>

                      <td className="px-4 py-3">
                        {managed ? <MembershipBadges user={user} organizations={organizations} /> : <RoleBadge role={user.role} />}
                      </td>

                      <td className="px-4 py-3"><StatusDot status={user.status} /></td>

                      <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">{fmtDate(user.createdAt)}</td>

                      <td className="px-4 py-3 w-28">
                        {deleteId === user.username ? (
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="text-red-600 font-semibold whitespace-nowrap">Delete?</span>
                            <button onClick={() => handleDelete(user.username)} className="font-bold px-2 py-1 rounded bg-red-50 text-red-600 hover:bg-red-100 transition whitespace-nowrap">Yes</button>
                            <button onClick={() => setDeleteId(null)} className="font-bold px-2 py-1 rounded bg-gray-50 text-gray-500 hover:bg-gray-100 transition">No</button>
                          </div>
                        ) : canManage && (
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => setModal(user)} className="p-1.5 rounded-lg text-gray-400 hover:text-primary-700 hover:bg-primary-50 transition" title="Edit">
                              <Pencil size={14} />
                            </button>
                            <button onClick={() => setPwUser(user)} className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 transition" title="Set password">
                              <KeyRound size={14} />
                            </button>
                            {!user.isSuperAdmin && (
                              <button onClick={() => setDeleteId(user.username)} className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition" title="Delete">
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
