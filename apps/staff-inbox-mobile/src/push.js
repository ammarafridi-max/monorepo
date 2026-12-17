import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export async function notificationsModule() {
  if (isRunningInExpoGo()) return null;
  return import('expo-notifications');
}

const channelKey = /^[a-z0-9]{1,40}$/;

export async function registerPush(api, { prompt = false, organizations = [] } = {}) {
  const notifications = await notificationsModule();
  if (!notifications) return 'build-required';
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return 'build-required';
  const channels = [];
  if (Platform.OS === 'android') {
    await notifications.setNotificationChannelAsync('inbox', {
      name: 'Orders and messages', importance: notifications.AndroidImportance.HIGH,
    });
    for (const { key, name } of organizations) {
      if (!channelKey.test(key) || !name) continue;
      await notifications.setNotificationChannelAsync(key, { name, importance: notifications.AndroidImportance.HIGH });
      channels.push(key);
    }
  }
  let permission = await notifications.getPermissionsAsync();
  if (!permission.granted && prompt && permission.canAskAgain) {
    permission = await notifications.requestPermissionsAsync();
  }
  if (!permission.granted) {
    await api('/device', { method: 'DELETE' });
    return permission.canAskAgain ? 'disabled' : 'settings';
  }
  const { data: token } = await notifications.getExpoPushTokenAsync({ projectId });
  await api('/device', { method: 'PUT', body: { token, channels } });
  return 'enabled';
}
