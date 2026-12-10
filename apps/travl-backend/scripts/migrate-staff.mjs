// Usage: node --env-file=.env.production scripts/migrate-staff.mjs --organization <key> --brand-db <db> [--skip <email>]... [--merge <from-email>=<to-email>]... [--apply] [--out <file>]
//        node --env-file=.env.production scripts/migrate-staff.mjs --rollback <file> [--apply]
import mongoose from 'mongoose';
import { readFileSync, writeFileSync } from 'node:fs';

const { ObjectId, BSON } = mongoose.mongo;
const ROLE_RANK = { support: 1, 'blog-manager': 2, agent: 3, admin: 4 };
const PROFILE_KEYS = ['slug', 'jobTitle', 'bio', 'credentials', 'expertise', 'avatarUrl', 'sameAs'];
const EMPTY_PROFILE = { slug: '', jobTitle: '', bio: '', credentials: [], expertise: [], avatarUrl: '', sameAs: [] };

function parseArgs(argv) {
  const args = { skip: new Set(), merge: new Map(), apply: false };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (flag === '--apply') args.apply = true;
    else if (flag === '--skip') { args.skip.add(value.toLowerCase()); i += 1; }
    else if (flag === '--merge') {
      const [from, to] = value.toLowerCase().split('=');
      args.merge.set(from, to);
      i += 1;
    } else if (flag.startsWith('--')) { args[flag.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value; i += 1; }
  }
  return args;
}

const hasProfile = (profile) => Boolean(profile && (profile.slug || profile.bio || profile.jobTitle));
const pickProfile = (profile) => Object.fromEntries(PROFILE_KEYS.map((key) => [key, profile?.[key] ?? EMPTY_PROFILE[key]]));
const strongerRole = (a, b) => ((ROLE_RANK[a] ?? 0) >= (ROLE_RANK[b] ?? 0) ? a : b);

function replaceIds(value, idMap, isRoot = true) {
  if (value instanceof ObjectId) {
    const next = idMap.get(String(value));
    return next ? { value: next, changed: true } : { value, changed: false };
  }
  if (Array.isArray(value)) {
    let changed = false;
    const items = value.map((item) => {
      const result = replaceIds(item, idMap, false);
      changed ||= result.changed;
      return result.value;
    });
    return { value: changed ? items : value, changed };
  }
  if (value && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value) && !(value instanceof BSON.Binary)) {
    let changed = false;
    const entries = Object.entries(value).map(([key, item]) => {
      if (isRoot && key === '_id') return [key, item];
      const result = replaceIds(item, idMap, false);
      changed ||= result.changed;
      return [key, result.value];
    });
    return { value: changed ? Object.fromEntries(entries) : value, changed };
  }
  return { value, changed: false };
}

function uniqueUsername(username, organization, taken) {
  if (!taken.has(username)) return username;
  const base = `${username}.${organization}`.slice(0, 50);
  let candidate = base;
  for (let n = 2; taken.has(candidate); n += 1) candidate = `${base.slice(0, 47)}.${n}`;
  return candidate;
}

function planStaff({ staff, centralUsers, organization, identityOrganization, skip, merge }) {
  const byEmail = new Map(centralUsers.map((user) => [user.email, user]));
  const usernames = new Set(centralUsers.map((user) => user.username));
  const idMap = new Map();
  const inserts = [];
  const grants = new Map();
  const skipped = [];

  const sorted = [...staff].sort((a, b) => Number(merge.has(a.email)) - Number(merge.has(b.email)));
  for (const user of sorted) {
    if (skip.has(user.email)) { skipped.push(user); continue; }
    const targetEmail = merge.get(user.email) ?? user.email;
    let target = byEmail.get(targetEmail);
    if (!target && merge.has(user.email)) throw new Error(`Merge target ${targetEmail} is not in the directory or this brand.`);
    if (!target) {
      target = {
        ...user,
        username: uniqueUsername(user.username, organization, usernames),
        isSuperAdmin: false,
        memberships: [],
        authorProfile: { ...EMPTY_PROFILE },
        authorProfiles: [],
      };
      usernames.add(target.username);
      byEmail.set(target.email, target);
      inserts.push(target);
    }
    if (String(target._id) !== String(user._id)) idMap.set(String(user._id), target._id);
    const grant = grants.get(String(target._id)) ?? { target, roles: [], profile: null, sources: [] };
    grant.sources.push(user.email);
    if (user.status === 'ACTIVE') grant.roles.push(user.role);
    if (!grant.profile && hasProfile(user.authorProfile)) grant.profile = pickProfile(user.authorProfile);
    grants.set(String(target._id), grant);
  }

  const updates = [...grants.values()].map(({ target, roles, profile, sources }) => {
    const isNew = inserts.includes(target);
    let memberships = Array.isArray(target.memberships) ? target.memberships.map((m) => ({ ...m })) : null;
    if (!memberships) memberships = isNew ? [] : [{ organization: identityOrganization, role: target.role }];
    const role = roles.reduce((best, next) => (best ? strongerRole(best, next) : next), null);
    if (role) {
      const existing = memberships.find((m) => m.organization === organization);
      if (existing) existing.role = strongerRole(existing.role, role);
      else memberships.push({ organization, role });
    }
    let authorProfiles = Array.isArray(target.authorProfiles) ? target.authorProfiles.map((p) => ({ ...p })) : null;
    if (!authorProfiles) {
      authorProfiles = [];
      if (!isNew && hasProfile(target.authorProfile)) {
        authorProfiles.push({ organization: identityOrganization, ...pickProfile(target.authorProfile) });
      }
    }
    if (profile && !authorProfiles.some((p) => p.organization === organization)) {
      authorProfiles.push({ organization, ...profile });
    }
    return { target, isNew, sources, memberships, authorProfiles };
  });

  return { idMap, inserts, updates, skipped };
}

async function scanReferences(brandDb, idMap) {
  const changes = [];
  if (!idMap.size) return changes;
  for (const { name, type } of await brandDb.listCollections().toArray()) {
    if (type !== 'collection' || name === 'admin-users' || name.startsWith('system.')) continue;
    for await (const doc of brandDb.collection(name).find({})) {
      const before = {};
      const after = {};
      for (const [field, value] of Object.entries(doc)) {
        if (field === '_id') continue;
        const result = replaceIds(value, idMap);
        if (result.changed) { before[field] = value; after[field] = result.value; }
      }
      if (Object.keys(after).length) changes.push({ collection: name, _id: doc._id, before, after });
    }
  }
  return changes;
}

async function migrate(args, conn) {
  const organization = args.organization;
  const identityOrganization = args.identityOrganization ?? 'travl';
  if (!organization || !args.brandDb) throw new Error('--organization and --brand-db are required.');
  const central = conn.useDb(args.identityDb ?? 'travl').db;
  const brand = conn.useDb(args.brandDb).db;
  if (central.databaseName === brand.databaseName) throw new Error('The brand database must differ from the identity database.');

  const staff = await brand.collection('admin-users').find({}).toArray();
  const centralUsers = await central.collection('admin-users').find({}).toArray();
  const plan = planStaff({ staff, centralUsers, organization, identityOrganization, skip: args.skip, merge: args.merge });
  const refChanges = await scanReferences(brand, plan.idMap);

  const skippedIds = new Set(plan.skipped.map((user) => String(user._id)));
  const orphaned = [];
  for (const { name } of await brand.listCollections().toArray()) {
    if (name === 'admin-users' || !skippedIds.size) continue;
    for await (const doc of brand.collection(name).find({})) {
      const found = [];
      const visit = (value) => {
        if (value instanceof ObjectId) { if (skippedIds.has(String(value))) found.push(String(value)); }
        else if (Array.isArray(value)) value.forEach(visit);
        else if (value && typeof value === 'object' && !(value instanceof Date)) Object.entries(value).forEach(([k, v]) => k !== '_id' && visit(v));
      };
      visit(doc);
      if (found.length) orphaned.push(`${name}/${doc._id}`);
    }
  }
  if (orphaned.length) throw new Error(`Skipped staff are still referenced by ${orphaned.length} records, e.g. ${orphaned.slice(0, 3).join(', ')}.`);

  console.log(`Brand ${organization} (${args.brandDb}): ${staff.length} staff, directory has ${centralUsers.length}.`);
  for (const user of plan.skipped) console.log(`  skip    ${user.email}`);
  for (const update of plan.updates) {
    const label = update.isNew ? 'import ' : 'link   ';
    const roles = update.memberships.map((m) => `${m.organization}:${m.role}`).join(', ');
    const profiles = update.authorProfiles.map((p) => p.organization).join(', ') || 'none';
    console.log(`  ${label} ${update.target.email} @${update.target.username} <- ${update.sources.join(', ')} | roles ${roles} | author profiles ${profiles}`);
  }
  for (const [from, to] of plan.idMap) console.log(`  remap   ${from} -> ${to}`);
  const byCollection = refChanges.reduce((acc, change) => ({ ...acc, [change.collection]: (acc[change.collection] ?? 0) + 1 }), {});
  console.log(`  records to rewrite: ${refChanges.length}`, byCollection);

  if (!args.apply) {
    console.log('Dry run: nothing was written. Re-run with --apply.');
    return;
  }

  const out = args.out ?? `staff-migration-${organization}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const log = { organization, brandDb: args.brandDb, identityDb: central.databaseName, inserted: [], users: [], refs: [], conflicts: [] };
  const save = () => writeFileSync(out, BSON.EJSON.stringify(log, null, 2, { relaxed: false }));
  save();

  for (const user of plan.inserts) {
    const { memberships: _m, authorProfiles: _p, ...doc } = user;
    const result = await central.collection('admin-users').updateOne({ _id: doc._id }, { $setOnInsert: doc }, { upsert: true });
    if (result.upsertedCount) log.inserted.push(doc._id);
  }
  save();

  for (const update of plan.updates) {
    const current = await central.collection('admin-users').findOne({ _id: update.target._id });
    log.users.push({ _id: current._id, before: { memberships: current.memberships ?? null, authorProfiles: current.authorProfiles ?? null } });
    save();
    await central.collection('admin-users').updateOne(
      { _id: current._id },
      { $set: { memberships: update.memberships, authorProfiles: update.authorProfiles } },
    );
  }

  for (const change of refChanges) {
    const result = await brand.collection(change.collection).updateOne({ _id: change._id, ...change.before }, { $set: change.after });
    if (result.matchedCount) log.refs.push(change);
    else log.conflicts.push({ collection: change.collection, _id: change._id });
  }
  save();
  console.log(`Applied: ${log.inserted.length} imported, ${log.users.length} linked, ${log.refs.length} records rewritten, ${log.conflicts.length} changed meanwhile (re-run to catch them). Rollback file: ${out}`);
}

async function rollback(args, conn) {
  const log = BSON.EJSON.parse(readFileSync(args.rollback, 'utf8'), { relaxed: false });
  const central = conn.useDb(log.identityDb).db;
  const brand = conn.useDb(log.brandDb).db;
  console.log(`Rollback ${log.organization}: ${log.refs.length} records, ${log.users.length} linked users, ${log.inserted.length} imported users.`);
  if (!args.apply) {
    console.log('Dry run: nothing was written. Re-run with --apply.');
    return;
  }
  let conflicts = 0;
  for (const change of [...log.refs].reverse()) {
    const result = await brand.collection(change.collection).updateOne({ _id: change._id, ...change.after }, { $set: change.before });
    if (!result.matchedCount) conflicts += 1;
  }
  for (const { _id, before } of [...log.users].reverse()) {
    const set = {};
    const unset = {};
    for (const key of ['memberships', 'authorProfiles']) {
      if (before[key] == null) unset[key] = '';
      else set[key] = before[key];
    }
    await central.collection('admin-users').updateOne({ _id }, { ...(Object.keys(set).length && { $set: set }), ...(Object.keys(unset).length && { $unset: unset }) });
  }
  for (const _id of log.inserted) await central.collection('admin-users').deleteOne({ _id });
  console.log(`Rolled back. ${conflicts} records had changed since the migration and were left as they are.`);
}

const args = parseArgs(process.argv.slice(2));
const conn = await mongoose.createConnection(process.env.MONGO_URI).asPromise();
try {
  if (args.rollback) await rollback(args, conn);
  else await migrate(args, conn);
} finally {
  await conn.close();
}
