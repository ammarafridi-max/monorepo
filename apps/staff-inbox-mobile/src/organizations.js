const configured = {
  travl: process.env.EXPO_PUBLIC_TRAVL_API_URL,
  visawadi: process.env.EXPO_PUBLIC_VISAWADI_API_URL,
  emirateslimo: process.env.EXPO_PUBLIC_EMIRATESLIMO_API_URL,
  dt365: process.env.EXPO_PUBLIC_DT365_API_URL,
  mdt: process.env.EXPO_PUBLIC_MDT_API_URL,
};

function safeOrigin(value) {
  if (typeof value !== 'string') return null;
  return value.startsWith('https://') || (__DEV__ && value.startsWith('http://')) ? value : null;
}

export const hubOrigin = safeOrigin(configured.travl);

export function originOf(key) {
  return safeOrigin(configured[key]);
}

export const inboxOrganization = 'visawadi';

const supported = { visawadi: 'inbox', travl: 'manager', emirateslimo: 'manager', dt365: 'manager', mdt: 'manager' };

export function kindOf(key) {
  return originOf(key) ? supported[key] ?? null : null;
}
