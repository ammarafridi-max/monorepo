import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StatusBar, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { createApi, notificationThread } from './api.js';
import { notificationsModule, registerPush } from './push.js';
import Inbox from './Inbox.js';
import Conversation from './Conversation.js';
import SignIn from './SignIn.js';
import { ErrorNote, Loading, styles } from './ui.js';

const storageKey = 'visawadi.staffInbox.session';
const configuredOrigin = process.env.EXPO_PUBLIC_VISAWADI_API_URL;
const origin = typeof configuredOrigin === 'string' &&
  (configuredOrigin.startsWith('https://') || (__DEV__ && configuredOrigin.startsWith('http://')))
  ? configuredOrigin : null;
const anonymousApi = createApi({ origin });

export default function App() {
  const [session, setSession] = useState(null);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [thread, openThread] = useState(null);
  const [pushState, setPushState] = useState(null);
  const activeToken = useRef(null);
  const pendingThread = useRef(null);
  const pushRequest = useRef(null);
  const storageCleanup = useRef(null);

  const clearLocalSession = useCallback(async (token, message) => {
    if (activeToken.current !== token) return;
    activeToken.current = null;
    setSession(null);
    openThread(null);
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

  const goBack = useCallback(() => openThread(null), []);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.page}>
        <StatusBar barStyle="dark-content" />
        {booting ? <Loading /> : bootError ? (
          <View style={styles.header}><ErrorNote error={bootError} retry={restore} /></View>
        ) : !session ? (
          <SignIn api={anonymousApi} onSignIn={signIn} notice={notice} />
        ) : thread ? (
          <Conversation key={thread} id={thread} api={api} goBack={goBack} />
        ) : (
          <Inbox api={api} openThread={openThread} pushState={pushState} enablePush={() => activatePush(true)} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
