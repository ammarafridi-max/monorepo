import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, formatDate, InfoRows, Section, useRecord } from './Detail.js';
import { roleName } from './OrganizationSheet.js';
import { Avatar, Button, ErrorNote, initialsOf, Loading, Pill, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { Choices, pageOf } from './travl.js';

const filters = [
  { key: 'all', label: 'All' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'INACTIVE', label: 'Inactive' },
];
const noAccess = 'none';
const statuses = ['ACTIVE', 'INACTIVE'];
const usernamePattern = /^[a-z0-9][a-z0-9._-]{7,49}$/;

function useDirectory(api) {
  const [directory, setDirectory] = useState(null);
  useEffect(() => {
    let active = true;
    api('/admin-users/organizations').then((result) => { if (active) setDirectory(result.data); }).catch(() => {});
    return () => { active = false; };
  }, [api]);
  return directory;
}

function accessSummary(user, names) {
  if (user.isSuperAdmin) return 'Super Admin in every organization';
  const memberships = user.memberships ?? [];
  if (!memberships.length) return user.role ? roleName(user.role) : 'No access';
  return memberships.map(({ organization, role }) => `${names[organization] ?? organization} ${roleName(role).toLowerCase()}`).join(' · ');
}

function UserRow({ item, names, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <Avatar label={initialsOf(item.name)} size={42} />
      <View style={local.body}>
        <View style={local.top}>
          <Text numberOfLines={1} style={local.name}>{item.name}</Text>
          {item.isSuperAdmin && <Pill label="Super Admin" tone="teal" />}
          {item.status === 'INACTIVE' && <Pill label="Inactive" tone="muted" />}
        </View>
        <Text numberOfLines={1} style={local.detail}>{accessSummary(item, names)}</Text>
      </View>
    </Pressable>
  );
}

export default function AdminUsers({ api, openRecord }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const directory = useDirectory(api);
  const names = Object.fromEntries((directory?.organizations ?? []).map(({ key, name }) => [key, name]));
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const load = useCallback(async () => pageOf(await api(withQuery('/admin-users', {
    search: term, status: filter === 'all' ? undefined : filter,
  })), 'username'), [api, filter, term]);
  const list = usePagedList(load);
  return (
    <ListScreen
      title="Admin users" list={list} filters={filters} filter={filter} setFilter={setFilter} filterLabel="Account status"
      search={search} setSearch={setSearch} searchLabel="Search by name, username or email"
      emptyText={term ? 'No matching staff.' : 'No staff here.'}
      headerAction={directory?.canManage && (
        <Pressable accessibilityRole="button" accessibilityLabel="Add a staff member" hitSlop={8}
          onPress={() => openRecord({ type: 'adminUser', id: 'new' })} style={local.add}>
          <Plus size={20} color={colors.onTeal} strokeWidth={2.4} />
        </Pressable>
      )}
      renderItem={({ item }) => <UserRow item={item} names={names} onPress={() => openRecord({ type: 'adminUser', id: item.id })} />}
    />
  );
}

function Field({ label, ...props }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <View style={{ gap: 4 }}>
      <Text style={local.label}>{label}</Text>
      <TextInput style={local.field} placeholderTextColor={colors.muted} accessibilityLabel={label}
        autoCorrect={false} {...props} />
    </View>
  );
}

function membershipMap(user, organizations) {
  const roles = Object.fromEntries((user?.memberships ?? []).map(({ organization, role }) => [organization, role]));
  return Object.fromEntries(organizations.map(({ key }) => [key, roles[key] ?? noAccess]));
}

export function AdminUserDetail({ api, id, goBack, self }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const creating = id === 'new';
  const directory = useDirectory(api);
  const load = useCallback(async () => (creating ? { memberships: [] } : (await api(`/admin-users/${encodeURIComponent(id)}`)).data), [api, id, creating]);
  const { record: user, setRecord, error, reload } = useRecord(load, goBack);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [notice, setNotice] = useState(null);
  const organizations = directory?.organizations ?? [];
  const roles = directory?.roles ?? ['admin', 'agent'];

  useEffect(() => {
    if (!user || !directory) return;
    setForm({
      name: user.name ?? '', email: user.email ?? '', username: '', password: '',
      status: user.status ?? 'ACTIVE', memberships: membershipMap(user, directory.organizations),
    });
  }, [user, directory]);

  const editable = Boolean(directory?.canManage);
  const protectedAccount = Boolean(user?.isSuperAdmin);
  const isSelf = Boolean(self && user?._id && String(self.id) === String(user._id));
  const chosen = form ? Object.entries(form.memberships).filter(([, role]) => role !== noAccess)
    .map(([organization, role]) => ({ organization, role })) : [];
  const update = (patch) => setForm((current) => ({ ...current, ...patch }));
  const valid = form && form.name.trim() && /\S+@\S+\.\S+/.test(form.email.trim()) && (protectedAccount || chosen.length > 0)
    && (!creating || (usernamePattern.test(form.username.trim()) && form.password.length >= 8));

  async function save() {
    setBusy(true);
    setSaveError(null);
    setNotice(null);
    try {
      const base = { name: form.name.trim(), email: form.email.trim() };
      if (creating) {
        const homeRole = chosen.find(({ organization }) => organization === 'travl')?.role ?? 'agent';
        await api('/admin-users', {
          method: 'POST',
          body: { ...base, username: form.username.trim(), password: form.password, status: 'ACTIVE', role: homeRole, memberships: chosen },
        });
        goBack();
        return;
      }
      const body = protectedAccount ? base : { ...base, memberships: chosen, ...(!isSelf && { status: form.status }) };
      const result = await api(`/admin-users/${encodeURIComponent(id)}`, { method: 'PATCH', body });
      setRecord(result.data);
      setNotice('Saved.');
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const title = creating ? 'New staff member' : user?.name ?? 'Staff member';
  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <DetailHeader title={title} subtitle={creating ? null : user?.email} goBack={goBack} />
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !user || !directory || !form ? <Loading /> : !editable ? (
          <ScrollView contentContainerStyle={local.page}>
            <Section title="Account">
              <InfoRows rows={[
                ['Username', user.username], ['Email', user.email],
                ['Status', user.status === 'INACTIVE' ? 'Inactive' : 'Active'], ['Added', formatDate(user.createdAt)],
              ]} />
            </Section>
            <Section title="Access">
              <InfoRows rows={user.isSuperAdmin ? [['Every organization', 'Super Admin']]
                : (user.memberships ?? []).map(({ organization, role }) => [
                  organizations.find(({ key }) => key === organization)?.name ?? organization, roleName(role),
                ])} />
            </Section>
            <Text style={local.hint}>Only the Super Admin can change staff accounts.</Text>
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={local.page} keyboardShouldPersistTaps="handled">
            <Section title="Account">
              <View style={local.form}>
                <Field label="Name" value={form.name} onChangeText={(name) => update({ name })} maxLength={100} editable={!busy} />
                <Field label="Email" value={form.email} onChangeText={(email) => update({ email })} autoCapitalize="none"
                  keyboardType="email-address" maxLength={200} editable={!busy} />
                {creating && (
                  <>
                    <Field label="Username" value={form.username} onChangeText={(username) => update({ username: username.toLowerCase() })}
                      autoCapitalize="none" maxLength={50} placeholder="At least 8 letters or numbers" editable={!busy} />
                    <Field label="Temporary password" value={form.password} onChangeText={(password) => update({ password })}
                      autoCapitalize="none" secureTextEntry maxLength={100} placeholder="At least 8 characters" editable={!busy} />
                  </>
                )}
                {!creating && !protectedAccount && !isSelf && (
                  <View style={{ gap: 6 }}>
                    <Text style={local.label}>Status</Text>
                    <Choices options={statuses} value={form.status} busy={busy} onChange={(status) => update({ status })}
                      labelOf={(value) => (value === 'ACTIVE' ? 'Active' : 'Inactive')} />
                  </View>
                )}
              </View>
            </Section>
            <Section title="Access">
              {protectedAccount ? (
                <Text style={local.none}>Super Admin has access to every organization. That can only change in the database.</Text>
              ) : (
                <View style={local.form}>
                  {organizations.map(({ key, name }) => (
                    <View key={key} style={{ gap: 6 }}>
                      <Text style={local.label}>{name}</Text>
                      <Choices options={[noAccess, ...roles]} value={form.memberships[key]} busy={busy || (isSelf && key === 'travl')}
                        labelOf={(role) => (role === noAccess ? 'No access' : roleName(role))}
                        onChange={(role) => update({ memberships: { ...form.memberships, [key]: role } })} />
                    </View>
                  ))}
                </View>
              )}
            </Section>
            <ErrorNote error={saveError} />
            {notice && <Text style={local.notice}>{notice}</Text>}
            <View style={local.actions}>
              <Button compact title={creating ? 'Add staff member' : 'Save'} busy={busy} disabled={!valid} onPress={save} />
            </View>
            {creating && <Text style={local.hint}>Share the temporary password with them directly. They can sign in with an email code too.</Text>}
          </ScrollView>
        )}
    </KeyboardAvoidingView>
  );
}

const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  body: { flex: 1, gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13 },
  add: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  page: { padding: 16, gap: 18, paddingBottom: 40 },
  form: { paddingVertical: 12, gap: 14 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  field: {
    backgroundColor: colors.canvas, borderWidth: 1.5, borderColor: colors.line, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, color: colors.ink,
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  notice: { color: colors.successText, fontSize: 14, paddingHorizontal: 4 },
  hint: { color: colors.muted, fontSize: 12, textAlign: 'center', paddingHorizontal: 12 },
  none: { color: colors.muted, fontSize: 13, paddingVertical: 12 },
});
