import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StatusBar, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { createApi, createOrganizationApi, notificationTarget } from './api.js';
import { notificationsModule, registerPush } from './push.js';
import Inbox from './Inbox.js';
import Conversation from './Conversation.js';
import MailInbox, { ChatSwitch } from './MailInbox.js';
import MailThread from './MailThread.js';
import SignIn from './SignIn.js';
import TabBar from './TabBar.js';
import OrganizationSheet from './OrganizationSheet.js';
import Upcoming from './Upcoming.js';
import Leads from './Leads.js';
import LeadDetail from './LeadDetail.js';
import Applications from './Applications.js';
import ApplicationDetail from './ApplicationDetail.js';
import Insurance, { InsuranceDetail } from './Insurance.js';
import Tickets from './Tickets.js';
import { TicketDetail } from './TicketDetail.js';
import Templates, { NewTemplate, TemplateDetail } from './Templates.js';
import HotelBookings, { HotelBookingDetail } from './HotelBookings.js';
import Itineraries, { ItineraryDetail } from './Itineraries.js';
import AdminUsers, { AdminUserDetail } from './AdminUsers.js';
import LimoOrders, { LimoOrderDetail } from './LimoOrders.js';
import Fleet, { VehicleDetail } from './Fleet.js';
import Zones, { ZoneDetail } from './Zones.js';
import PricingRules, { PricingRuleDetail } from './PricingRules.js';
import AvailabilityRules, { AvailabilityRuleDetail } from './AvailabilityRules.js';
import { menuFor, menuScreens, sections, tabsFor } from './navigation.js';
import { hubOrigin, inboxOrganization, kindOf, originOf } from './organizations.js';
import MenuSheet from './MenuSheet.js';
import { TagManager } from './TagPicker.js';
import QuickReplies from './QuickReplies.js';
import Places from './Places.js';
import Account from './Account.js';
import { ErrorNote, Loading, useUiStyles } from './ui.js';
import { ThemeProvider, useTheme } from './theme.js';
import { BottomInset } from './layout.js';

const hubKey = 'travl.staff.hub';
const legacyKey = 'travl.staff.session';
const organizationStoreKey = 'travl.staff.organization';
const inboxKey = `travl.staff.inbox.${inboxOrganization}`;
const secure = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const anonymousApi = createApi({ origin: hubOrigin, prefix: '/api/staff-app' });
const inboxOrigin = originOf(inboxOrganization);
const expiredNotice = 'Your session expired. Sign in again.';
const openableRecords = { visawadi: ['lead', 'mailThread'], travl: ['ticket'], emirateslimo: ['limoOrder'], dt365: ['ticket', 'hotelBooking'], mdt: ['ticket'] };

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
  const [chatMode, setChatMode] = useState('whatsapp');
  const [record, openRecord] = useState(null);
  const [pushState, setPushState] = useState(null);
  const [tab, setTab] = useState(null);
  const [organizationKey, setOrganizationKey] = useState(null);
  const [inboxToken, setInboxToken] = useState(null);
  const [inboxError, setInboxError] = useState(null);
  const [inboxAttempt, setInboxAttempt] = useState(0);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuSheet, setMenuSheet] = useState(null);
  const [tabBarHeight, setTabBarHeight] = useState(96);
  const activeToken = useRef(null);
  const pendingTarget = useRef(null);
  const pushRequest = useRef(null);
  const pushOrganizations = useRef([]);
  const storageCleanup = useRef(null);

  const clearLocalSession = useCallback(async (token, message) => {
    if (activeToken.current !== token) return;
    activeToken.current = null;
    setSession(null);
    setInboxToken(null);
    setInboxError(null);
    openThread(null);
    openRecord(null);
    setTab(null);
    setSwitcherOpen(false);
    setMenuOpen(false);
    setMenuSheet(null);
    setNotice(message);
    setPushState(null);
    storageCleanup.current = Promise.all([hubKey, inboxKey].map((key) => SecureStore.deleteItemAsync(key).catch(() => {})));
    await storageCleanup.current;
  }, []);

  const restore = useCallback(async () => {
    setBooting(true);
    setBootError(null);
    try {
      await SecureStore.deleteItemAsync(legacyKey).catch(() => {});
      const token = await SecureStore.getItemAsync(hubKey);
      if (!token) return;
      activeToken.current = token;
      setOrganizationKey(await SecureStore.getItemAsync(organizationStoreKey));
      setInboxToken(await SecureStore.getItemAsync(inboxKey));
      try {
        const account = await createApi({ origin: hubOrigin, prefix: '/api/staff-app', token })('/session');
        setSession({ ...account, token });
      } catch (err) {
        if (err.status !== 401) throw err;
        await clearLocalSession(token, expiredNotice);
      }
    } catch (err) {
      setBootError(err.message);
    } finally {
      setBooting(false);
    }
  }, [clearLocalSession]);

  useEffect(() => { void restore(); }, [restore]);

  const token = session?.token;
  const hubApi = useMemo(() => createApi({
    origin: hubOrigin, prefix: '/api/staff-app', token,
    onExpired: (expired) => { void clearLocalSession(expired, expiredNotice); },
  }), [token, clearLocalSession]);

  const dropInbox = useCallback((expired) => {
    setInboxToken((current) => {
      if (current !== expired) return current;
      void SecureStore.deleteItemAsync(inboxKey).catch(() => {});
      return null;
    });
  }, []);

  const api = useMemo(() => createApi({ origin: inboxOrigin, token: inboxToken, onExpired: dropInbox }), [inboxToken, dropInbox]);

  const organizations = (session?.user?.organizations ?? []).map((entry) => ({ ...entry, available: Boolean(kindOf(entry.key)) }));
  const organization = organizations.find((entry) => entry.key === organizationKey && entry.available)
    ?? organizations.find((entry) => entry.available) ?? organizations[0] ?? null;
  const kind = organization?.available ? kindOf(organization.key) : null;
  const hasInbox = organizations.some((entry) => entry.key === inboxOrganization && entry.available);

  useEffect(() => {
    pushOrganizations.current = (session?.user?.organizations ?? []).filter((entry) => kindOf(entry.key)).map(({ key, name }) => ({ key, name }));
  }, [session]);

  const managedKey = kind === 'manager' ? organization.key : null;
  const managerApi = useMemo(() => createOrganizationApi({ origin: originOf(managedKey), organization: managedKey, hubApi }), [managedKey, hubApi]);

  useEffect(() => {
    if (!token || !hasInbox || inboxToken) return undefined;
    let active = true;
    setInboxError(null);
    (async () => {
      try {
        const pass = await hubApi('/organization-token', { method: 'POST', body: { organization: inboxOrganization } });
        const opened = await createApi({ origin: inboxOrigin, token: pass.token })('/session/exchange', { method: 'POST' });
        if (!active || activeToken.current !== token) return;
        await SecureStore.setItemAsync(inboxKey, opened.token, secure);
        setInboxToken(opened.token);
      } catch (err) {
        if (active) setInboxError(err.message);
      }
    })();
    return () => { active = false; };
  }, [token, hasInbox, inboxToken, hubApi, inboxAttempt]);

  const activatePush = useCallback(async (prompt) => {
    if (!token || pushRequest.current === token) return;
    pushRequest.current = token;
    try {
      const state = await registerPush(hubApi, { prompt, organizations: pushOrganizations.current });
      if (activeToken.current === token) setPushState(state);
    } catch {
      setPushState('error');
    } finally {
      if (pushRequest.current === token) pushRequest.current = null;
    }
  }, [hubApi, token]);

  const openInboxThread = useCallback((id) => {
    setOrganizationKey(inboxOrganization);
    openRecord(null);
    openThread(id);
  }, []);

  const openTarget = useCallback((target) => {
    if (target.type === 'conversation') {
      openInboxThread(target.id);
      return;
    }
    setOrganizationKey(target.organization);
    setTab(null);
    openThread(null);
    const openable = kindOf(target.organization) && openableRecords[target.organization]?.includes(target.type);
    openRecord(openable ? { type: target.type, id: target.id } : null);
    void SecureStore.setItemAsync(organizationStoreKey, target.organization).catch(() => {});
  }, [openInboxThread]);

  useEffect(() => {
    if (!token) return undefined;
    if (pendingTarget.current) {
      openTarget(pendingTarget.current);
      pendingTarget.current = null;
    }
    void activatePush(false);
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') void activatePush(false); });
    let active = true;
    let tokenListener;
    notificationsModule().then((notifications) => {
      if (active && notifications) tokenListener = notifications.addPushTokenListener(() => { void activatePush(false); });
    }).catch(() => {});
    return () => { active = false; listener.remove(); tokenListener?.remove(); };
  }, [token, activatePush, openTarget]);

  useEffect(() => {
    let active = true;
    let listener;
    notificationsModule().then((notifications) => {
      if (!active || !notifications) return;
      notifications.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
      });
      const receive = (response) => {
        const target = notificationTarget(response?.notification.request.content.data);
        if (!target) return;
        if (activeToken.current) openTarget(target);
        else pendingTarget.current = target;
        notifications.clearLastNotificationResponse();
      };
      listener = notifications.addNotificationResponseReceivedListener(receive);
      receive(notifications.getLastNotificationResponse());
    }).catch(() => {});
    return () => { active = false; listener?.remove(); };
  }, [openTarget]);

  async function signIn(nextSession) {
    await storageCleanup.current;
    await SecureStore.setItemAsync(hubKey, nextSession.token, secure);
    activeToken.current = nextSession.token;
    setNotice(null);
    setSession(nextSession);
  }

  async function signOut() {
    const current = activeToken.current;
    await Promise.all([
      inboxToken && api('/session', { method: 'DELETE' }).catch(() => {}),
      hubApi('/session', { method: 'DELETE' }).catch(() => {}),
    ]);
    await clearLocalSession(current, null);
  }

  function chooseOrganization(key) {
    setSwitcherOpen(false);
    setOrganizationKey(key);
    setTab(null);
    openRecord(null);
    openThread(null);
    void SecureStore.setItemAsync(organizationStoreKey, key).catch(() => {});
  }

  const goBack = useCallback(() => openThread(null), []);
  const closeRecord = useCallback(() => openRecord(null), []);
  const enablePush = () => activatePush(true);
  const tabs = tabsFor(organization?.key);
  const activeTab = [...tabs, ...menuScreens(organization)].includes(tab) ? tab : tabs[0];
  const closeMenuSheet = () => setMenuSheet(null);
  const retryInbox = () => setInboxAttempt((attempt) => attempt + 1);
  const signedIn = Boolean(session);
  const inboxPending = kind === 'inbox' && !inboxToken;
  const account = activeTab === 'account' && (
    <Account user={session.user} organization={organization} expiresAt={session.expiresAt}
      pushState={pushState} enablePush={enablePush} signOut={signOut} />
  );

  let screen = null;
  if (activeTab === 'account') screen = account;
  else if (!kind) screen = <Upcoming title="Your organizations" message="None of your organizations are in the app yet. Use the web admin for now." />;
  else if (inboxPending) {
    screen = inboxError
      ? <View style={{ padding: 20 }}><ErrorNote error={inboxError} retry={retryInbox} /></View>
      : <Loading />;
  } else if (kind === 'inbox') {
    screen = (
      <>
        {activeTab === 'chats' && chatMode === 'whatsapp' && (
          <Inbox api={api} openThread={openThread} pushState={pushState} enablePush={enablePush}
            switcher={<ChatSwitch value={chatMode} onChange={setChatMode} />} />
        )}
        {activeTab === 'chats' && chatMode === 'email' && (
          <MailInbox api={api} openRecord={openRecord} switcher={<ChatSwitch value={chatMode} onChange={setChatMode} />} />
        )}
        {activeTab === 'leads' && <Leads api={api} openRecord={openRecord} />}
        {activeTab === 'applications' && <Applications api={api} openRecord={openRecord} />}
        {activeTab === 'templates' && <Templates api={api} openRecord={openRecord} />}
        {sections[activeTab]?.upcoming && <Upcoming title={sections[activeTab].title} message={sections[activeTab].upcoming} />}
      </>
    );
  } else {
    screen = (
      <>
        {activeTab === 'insurance' && <Insurance api={managerApi} openRecord={openRecord} />}
        {activeTab === 'tickets' && <Tickets api={managerApi} openRecord={openRecord} />}
        {activeTab === 'hotelBookings' && <HotelBookings api={managerApi} openRecord={openRecord} />}
        {activeTab === 'itineraries' && <Itineraries api={managerApi} openRecord={openRecord} />}
        {activeTab === 'adminUsers' && <AdminUsers api={managerApi} openRecord={openRecord} />}
        {activeTab === 'limoOrders' && <LimoOrders api={managerApi} openRecord={openRecord} />}
        {activeTab === 'fleet' && <Fleet api={managerApi} openRecord={openRecord} organization={organization} />}
        {activeTab === 'pricingRules' && <PricingRules api={managerApi} openRecord={openRecord} organization={organization} />}
        {activeTab === 'zones' && <Zones api={managerApi} openRecord={openRecord} />}
        {activeTab === 'availabilityRules' && <AvailabilityRules api={managerApi} openRecord={openRecord} organization={organization} />}
      </>
    );
  }

  const detail = !record ? null
    : record.type === 'lead' ? <LeadDetail key={record.id} id={record.id} api={api} goBack={closeRecord} openThread={openThread} />
      : record.type === 'mailThread' ? <MailThread key={record.id} id={record.id} api={api} origin={inboxOrigin} goBack={closeRecord} openRecord={openRecord} />
      : record.type === 'template' ? <TemplateDetail key={record.id} id={record.id} api={api} goBack={closeRecord} />
      : record.type === 'newTemplate' ? <NewTemplate key="new" api={api} goBack={closeRecord} openRecord={openRecord} />
      : record.type === 'application' ? <ApplicationDetail key={record.id} id={record.id} api={api} goBack={closeRecord} openThread={openThread} />
        : record.type === 'insurance' ? <InsuranceDetail key={record.id} id={record.id} api={managerApi} goBack={closeRecord} />
          : record.type === 'ticket' ? <TicketDetail key={record.id} id={record.id} api={managerApi} goBack={closeRecord} user={session?.user} organization={organization} brand={organization?.name} />
            : record.type === 'hotelBooking' ? <HotelBookingDetail key={record.id} id={record.id} api={managerApi} goBack={closeRecord} user={session?.user} brand={organization?.name} />
              : record.type === 'itinerary' ? <ItineraryDetail key={record.id} id={record.id} api={managerApi} goBack={closeRecord} />
                : record.type === 'adminUser' ? <AdminUserDetail key={record.id} id={record.id} api={managerApi} goBack={closeRecord} self={session?.user} />
                  : record.type === 'limoOrder' ? <LimoOrderDetail key={record.id} id={record.id} api={managerApi} goBack={closeRecord} organization={organization} />
                    : record.type === 'vehicle' ? <VehicleDetail key={record.id} id={record.id} api={managerApi} goBack={closeRecord} organization={organization} openRecord={openRecord} />
                      : record.type === 'zone' ? <ZoneDetail key={record.id} id={record.id} api={managerApi} goBack={closeRecord} organization={organization} />
                        : record.type === 'pricingRule' ? <PricingRuleDetail key={record.id} id={record.id} api={managerApi} goBack={closeRecord} organization={organization} openRecord={openRecord} />
                          : record.type === 'availabilityRule' ? <AvailabilityRuleDetail key={record.id} id={record.id} api={managerApi} goBack={closeRecord} organization={organization} openRecord={openRecord} />
                            : null;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.page} edges={signedIn ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
        {booting ? <Loading /> : bootError ? (
          <View style={{ padding: 20 }}><ErrorNote error={bootError} retry={restore} /></View>
        ) : !session ? (
          <SignIn api={anonymousApi} onSignIn={signIn} notice={notice} />
        ) : thread && inboxToken ? (
          <Conversation key={thread} id={thread} api={api} goBack={goBack} />
        ) : detail ?? (
          <View style={{ flex: 1 }}>
            <View style={[styles.page, { flex: 1 }]}>
              <BottomInset.Provider value={tabBarHeight}>{screen}</BottomInset.Provider>
            </View>
            <TabBar tab={activeTab} setTab={setTab} organization={organization} organizations={organizations} hubApi={hubApi}
              onHeight={setTabBarHeight}
              openSwitcher={() => setSwitcherOpen(true)} openMenu={() => setMenuOpen(true)} />
            <MenuSheet visible={menuOpen} groups={menuFor(organization)} activeKey={activeTab}
              onClose={() => setMenuOpen(false)}
              onSelect={(key) => { setMenuOpen(false); if (sections[key].sheet) setMenuSheet(key); else setTab(key); }} />
            {kind === 'inbox' && inboxToken && (
              <>
                <TagManager visible={menuSheet === 'tags'} api={api} onClose={closeMenuSheet} />
                <QuickReplies visible={menuSheet === 'quickReplies'} api={api} onClose={closeMenuSheet} />
                <Places visible={menuSheet === 'places'} api={api} onClose={closeMenuSheet} />
              </>
            )}
            <OrganizationSheet visible={switcherOpen} organizations={organizations} activeKey={organization?.key} hubApi={hubApi}
              onClose={() => setSwitcherOpen(false)} onSelect={chooseOrganization} />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
