import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export async function notificationsModule() {
  if (isRunningInExpoGo()) return null;
  return import('expo-notifications');
}

export async function registerPush(api, { prompt = false } = {}) {
  const notifications = await notificationsModule();
  if (!notifications) return 'build-required';
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return 'build-required';
  if (Platform.OS === 'android') {
    await notifications.setNotificationChannelAsync('inbox', {
      name: 'Orders and messages', importance: notifications.AndroidImportance.HIGH,
    });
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
  await api('/device', { method: 'PUT', body: { token } });
  return 'enabled';
}
