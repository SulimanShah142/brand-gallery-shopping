import { OneSignal } from 'react-native-onesignal';
import { Platform } from 'react-native';
import type { NotificationWillDisplayEvent } from 'react-native-onesignal';

const ONESIGNAL_APP_ID = "1e89f5fe-bc90-4462-b4ab-f03a3e561c8d";
let oneSignalInitialized = false;
let foregroundListenerAttached = false;
let oneSignalInitPromise: Promise<void> | null = null;
let permissionRequestPromise: Promise<boolean> | null = null;
let oneSignalOperationQueue: Promise<void> = Promise.resolve();
let linkedOneSignalUserId: string | null = null;
const foregroundNotificationListeners = new Set<
  (event: NotificationWillDisplayEvent) => void
>();

function serializeOneSignalOperation<T>(operation: () => Promise<T>): Promise<T> {
  const result = oneSignalOperationQueue.then(operation);
  oneSignalOperationQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

const waitForSubscriptionId = async (attempts = 10): Promise<string | null> => {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const id = await OneSignal.User.pushSubscription.getIdAsync().catch(() => null);
    if (id) return id;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return null;
};

// 🎯 THE BALANCING PROXIES FIX: Added an optional custom user ID parameter slot!
export const addForegroundNotificationListener = (
  listener: (event: NotificationWillDisplayEvent) => void
) => {
  foregroundNotificationListeners.add(listener);
  return () => {
    foregroundNotificationListeners.delete(listener);
  };
};

export const initOneSignal = async (
  authenticatedUserId?: string | null,
  requestPermission = false
) => {
  if (!oneSignalInitPromise) {
    oneSignalInitPromise = initializeOneSignal().catch((error) => {
      oneSignalInitPromise = null;
      throw error;
    });
  }
  await oneSignalInitPromise;

  if (requestPermission) {
    if (!permissionRequestPromise) {
      permissionRequestPromise = serializeOneSignalOperation(async () => {
        if (Platform.OS === 'android') {
          console.log("🛰️ Triggering Native OneSignal Android Permission Prompt...");
        }
        return OneSignal.Notifications.requestPermission(true);
      }).then((accepted) => {
        console.log("🔔 OneSignal Permission State Checked:", accepted);
        return accepted;
      }).catch((error) => {
        permissionRequestPromise = null;
        console.warn('OneSignal permission request failed:', error);
        return false;
      });
    }

    await permissionRequestPromise;
  }

  if (authenticatedUserId) {
    await linkOneSignalUser(authenticatedUserId);
  }
}

async function initializeOneSignal() {
  if (!oneSignalInitialized) {
    OneSignal.initialize(ONESIGNAL_APP_ID);
    oneSignalInitialized = true;
  }

  if (!foregroundListenerAttached) {
    OneSignal.Notifications.addEventListener('foregroundWillDisplay', (event: any) => {
      console.log("📩 [V5 SDK] Intercepted foreground alert event banner:", event.notification.title);
      foregroundNotificationListeners.forEach((listener) => listener(event));
      event.notification.display();
    });
    foregroundListenerAttached = true;
  }

  void waitForSubscriptionId().then((subId) => {
    console.log("🔑 Active Linked Hardware ID:", subId);
  });
}

async function linkOneSignalUser(authenticatedUserId: string) {
  let finalOneSignalAliasKey = authenticatedUserId.trim();

  if (!finalOneSignalAliasKey) return;

  if (!finalOneSignalAliasKey.includes('@') && /^\d+$/.test(finalOneSignalAliasKey)) {
    finalOneSignalAliasKey = `${finalOneSignalAliasKey}@phone.local`;
  }

  if (linkedOneSignalUserId === finalOneSignalAliasKey) return;

  await serializeOneSignalOperation(async () => {
    if (linkedOneSignalUserId === finalOneSignalAliasKey) return;

    try {
      console.log(`✅ [ONESIGNAL] Mapping user alias signature: ${finalOneSignalAliasKey}`);
      await OneSignal.login(finalOneSignalAliasKey);
      await OneSignal.User.addAlias('phone', finalOneSignalAliasKey);
      linkedOneSignalUserId = finalOneSignalAliasKey;
    } catch (error) {
      console.error("❌ OneSignal user link failure:", error);
    }
  });
}

export async function logoutOneSignalUser(): Promise<void> {
  if (!oneSignalInitialized) return;

  await serializeOneSignalOperation(async () => {
    try {
      await OneSignal.logout();
      linkedOneSignalUserId = null;
    } catch (error) {
      console.warn('OneSignal logout failed:', error);
    }
  });
}
