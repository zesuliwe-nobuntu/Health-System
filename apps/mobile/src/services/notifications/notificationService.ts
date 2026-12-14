
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

// MOB-07: Configure how notifications appear while the app is open.
// Crew members should be able to see and hear incoming assignment alerts.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// Describes the notification information sent by the backend.
// We will confirm the exact payload format with Sne.
export type PushNotificationData = {
  type?: string;
  caseId?: string;
  assignmentId?: string;
  [key: string]: unknown;
};

// Holds the notification subscriptions so they can be removed later.
export type NotificationSubscriptions = {
  received: Notifications.EventSubscription;
  response: Notifications.EventSubscription;
};

// Request permission to display notifications on this device.
export async function requestNotificationPermission(): Promise<boolean> {
  // Push notifications require a physical device for meaningful testing.
  if (!Device.isDevice) {
    console.warn('Push notifications require a physical device.');
    return false;
  }

  // Check whether notification permission was already granted.
  const existingPermission =
    await Notifications.getPermissionsAsync();

  let finalStatus = existingPermission.status;

  // Ask the user for permission if it has not already been granted.
  if (finalStatus !== 'granted') {
    const requestedPermission =
      await Notifications.requestPermissionsAsync();

    finalStatus = requestedPermission.status;
  }

  // Stop if the user denied notification permission.
  if (finalStatus !== 'granted') {
    console.warn('Notification permission was not granted.');
    return false;
  }

  // Android requires a notification channel for notification delivery.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Emergency alerts',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 500, 250, 500],
      sound: 'default',
      enableVibrate: true,
      enableLights: true,
    });
  }

  return true;
}

// Listen for notifications received while the app is running.
export function addNotificationReceivedListener(
  callback: (data: PushNotificationData) => void,
): Notifications.EventSubscription {
  return Notifications.addNotificationReceivedListener(
    (notification) => {
      // Read the custom data attached to the notification.
      const data =
        notification.request.content.data as PushNotificationData;

      callback(data);
    },
  );
}

// Listen for the user tapping a notification.
export function addNotificationResponseListener(
  callback: (data: PushNotificationData) => void,
): Notifications.EventSubscription {
  return Notifications.addNotificationResponseReceivedListener(
    (response) => {
      // Extract the payload so navigation can open the correct case.
      const data =
        response.notification.request.content
          .data as PushNotificationData;

      callback(data);
    },
  );
}

// Remove listeners when the component using them is unmounted.
export function removeNotificationListeners(
  subscriptions: NotificationSubscriptions,
): void {
  subscriptions.received.remove();
  subscriptions.response.remove();
}
