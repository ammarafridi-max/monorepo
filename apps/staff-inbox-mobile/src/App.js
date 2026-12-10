import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StatusBar, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { createApi, notificationThread } from './api.js';
import { notificationsModule, registerPush } from './push.js';
import Inbox from './Inbox.js';
import Conversation from './Conversation.js';
import SignIn from './SignIn.js';
import TabBar from './TabBar.js';
import OrganizationSheet from './OrganizationSheet.js';
import Upcoming from './Upcoming.js';
import Leads from './Leads.js';
import LeadDetail from './LeadDetail.js';
import Applications from './Applications.js';
import ApplicationDetail from './ApplicationDetail.js';
import { moreFor, sections, tabsFor } from './navigation.js';
import MoreSheet from './MoreSheet.js';
import Account from './Account.js';
import { ErrorNote, Loading, useUiStyles } from './ui.js';
import { ThemeProvider, useTheme } from './theme.js';

const fallbackOrganization = { key: 'inbox', name: 'Inbox', role: null, inbox: true };

const storageKey = 'visawadi.staffInbox.session';
const configuredOrigin = process.env.EXPO_PUBLIC_VISAWADI_API_URL;
const origin = typeof configuredOrigin === 'string' &&
  (configuredOrigin.startsWith('https://') || (__DEV__ && configuredOrigin.startsWith('http://')))
  ? configuredOrigin : null;
const anonymousApi = createApi({ origin });

export default function App() {
  return (
    <ThemeProvider>
      <StaffApp />
    </ThemeProvider>
  );
}

function StaffApp() {
  const { dark } = useTheme();
  const styles = useUiStyles();
  const [session, setSession] = useState(null);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [thread, openThread] = useState(null);
  const [record, openRecord] = useState(null);
  const [pushState, setPushState] = useState(null);
  const [tab, setTab] = useState('chats');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const activeToken = useRef(null);
  const pendingThread = useRef(null);
  const pushRequest = useRef(null);
  const storageCleanup = useRef(null);

  const clearLocalSession = useCallback(async (token, message) => {
    if (activeToken.current !== token) return;
    activeToken.current = null;
    setSession(null);
    openThread(null);
    openRecord(null);
    setTab('chats');
    setSwitcherOpen(false);
    setMoreOpen(false);
    setNotice(message);
    setPushState(null);
    storageCleanup.current = SecureStore.deleteItemAsync(storageKey).catch(() => {});
    await storageCleanup.current;
  }, []);

  const restore = useCallback(async () => {
    setBooting(true);
    setBootError(null);
    try {
      const token = await SecureStore.getItemAsync(storageKey);
      if (!token) return;
      activeToken.current = token;
      const api = createApi({ origin, token });
      try {
        const account = await api('/session');
        setSession({ ...account, token });
      } catch (err) {
        if (err.status !== 401) throw err;
        await clearLocalSession(token, 'Your session expired. Sign in again.');
      }
    } catch (err) {
      setBootError(err.message);
    } finally {
      setBooting(false);
    }
  }, [clearLocalSession]);

  useEffect(() => { void restore(); }, [restore]);

  const token = session?.token;
  const api = useMemo(() => createApi({
    origin, token,
    onExpired: (expired) => { void clearLocalSession(expired, 'Your session expired. Sign in again.'); },
  }), [token, clearLocalSession]);

  useEffect(() => {
    if (!token) return;
    const foreground = () => {
      if (Date.now() >= Date.parse(session.expiresAt)) void clearLocalSession(token, 'Your session expired. Sign in again.');
    };
    const timer = setTimeout(foreground, Math.min(2_147_483_647, Math.max(0, Date.parse(session.expiresAt) - Date.now())));
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') foreground(); });
    return () => { clearTimeout(timer); listener.remove(); };
  }, [token, session?.expiresAt, clearLocalSession]);

  const activatePush = useCallback(async (prompt) => {
    if (!token || pushRequest.current === token) return;
    pushRequest.current = token;
    try {
      const state = await registerPush(api, { prompt });
      if (token === activeToken.current) setPushState(state);
    } catch {
      if (token === activeToken.current) setPushState('error');
    } finally {
      if (pushRequest.current === token) pushRequest.current = null;
    }
  }, [api, token]);

  useEffect(() => {
    if (!token) return;
    if (pendingThread.current) {
      openThread(pendingThread.current);
      pendingThread.current = null;
    }
    void activatePush(false);
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') void activatePush(false); });
    let active = true;
    let tokenListener;
    notificationsModule().then((notifications) => {
      if (active && notifications) tokenListener = notifications.addPushTokenListener(() => { void activatePush(false); });
    }).catch(() => {});
    return () => { active = false; listener.remove(); tokenListener?.remove(); };
  }, [token, activatePush]);

  useEffect(() => {
    let active = true;
    let listener;
    notificationsModule().then((notifications) => {
      if (!active || !notifications) return;
      notifications.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
      });
      const receive = (response) => {
        const id = notificationThread(response?.notification.request.content.data);
        if (!id) return;
        if (activeToken.current) openThread(id);
        else pendingThread.current = id;
        notifications.clearLastNotificationResponse();
      };
      listener = notifications.addNotificationResponseReceivedListener(receive);
      receive(notifications.getLastNotificationResponse());
    }).catch(() => {});
    return () => { active = false; listener?.remove(); };
  }, []);

  async function signIn(nextSession) {
    await storageCleanup.current;
    await SecureStore.setItemAsync(storageKey, nextSession.token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    activeToken.current = nextSession.token;
    setNotice(null);
    setSession(nextSession);
  }

  async function signOut() {
    const current = activeToken.current;
    await api('/session', { method: 'DELETE' }).catch(() => {});
    await clearLocalSession(current, null);
  }

  const goBack = useCallback(() => openThread(null), []);
  const closeRecord = useCallback(() => openRecord(null), []);
  const organizations = session?.user?.organizations?.length ? session.user.organizations : [fallbackOrganization];
  const organization = organizations.find((entry) => entry.inbox) ?? organizations[0];
  const enablePush = () => activatePush(true);
  const activeTab = [...tabsFor(organization.key), ...moreFor(organization.key)].includes(tab) ? tab : 'chats';
  const signedIn = Boolean(session);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.page} edges={signedIn ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
        {booting ? <Loading /> : bootError ? (
          <View style={{ padding: 20 }}><ErrorNote error={bootError} retry={restore} /></View>
        ) : !session ? (
          <SignIn api={anonymousApi} onSignIn={signIn} notice={notice} />
        ) : thread ? (
          <Conversation key={thread} id={thread} api={api} goBack={goBack} />
        ) : record?.type === 'lead' ? (
          <LeadDetail key={record.id} id={record.id} api={api} goBack={closeRecord} openThread={openThread} />
        ) : record?.type === 'application' ? (
          <ApplicationDetail key={record.id} id={record.id} api={api} goBack={closeRecord} openThread={openThread} />
        ) : (
          <View style={{ flex: 1 }}>
            <View style={{ flex: 1 }}>
              {activeTab === 'chats' && <Inbox api={api} openThread={openThread} pushState={pushState} enablePush={enablePush} />}
              {activeTab === 'leads' && <Leads api={api} openRecord={openRecord} />}
              {activeTab === 'applications' && <Applications api={api} openRecord={openRecord} />}
              {sections[activeTab]?.upcoming && <Upcoming title={sections[activeTab].title} message={sections[activeTab].upcoming} />}
              {activeTab === 'account' && (
                <Account user={session.user} organization={organization} expiresAt={session.expiresAt}
                  pushState={pushState} enablePush={enablePush} signOut={signOut} />
              )}
            </View>
            <TabBar tab={activeTab} setTab={setTab} organization={organization}
              openSwitcher={() => setSwitcherOpen(true)} openMore={() => setMoreOpen(true)} />
            <MoreSheet visible={moreOpen} items={moreFor(organization.key)} activeKey={activeTab}
              onClose={() => setMoreOpen(false)} onSelect={(key) => { setMoreOpen(false); setTab(key); }} />
            <OrganizationSheet visible={switcherOpen} organizations={organizations} activeKey={organization.key}
              onClose={() => setSwitcherOpen(false)}
              onSelect={() => { setSwitcherOpen(false); setTab('chats'); }} />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
