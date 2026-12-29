import { Stack, useRouter, useRootNavigationState } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, InteractionManager, Linking, View } from 'react-native';
import { Settings, AppLink } from 'react-native-fbsdk-next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OneSignal } from 'react-native-onesignal';

import { LanguageProvider, syncLanguagePreference } from '@/Contexts/LanguageContext';
import { CartProvider } from '@/Contexts/CartContext';
import { BadgeProvider } from '@/Contexts/BadgeContext';
import { initOneSignal } from '@/lib/notiifcations';
import { authClient } from '@/lib/auth-client';
import { resolveNotificationDestination } from '@/lib/notification-navigation';
import { AppUpdateBanner } from '@/components/AppUpdateBanner';

function AppStartup({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    void Promise.all([
      authClient.initClientAsync(),
      initOneSignal(null).catch((error) => {
        console.warn('OneSignal startup initialization failed:', error);
      }),
    ]).then(() => {
      if (active) setReady(true);
    });

    return () => {
      active = false;
    };
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
        <ActivityIndicator color="#111111" />
      </View>
    );
  }

  return children;
}

function OneSignalBootstrap() {
  useEffect(() => {
    let mounted = true;
    let unsubscribe: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const interactionTask = InteractionManager.runAfterInteractions(() => {
      timer = setTimeout(() => {
        void initOneSignal(null, true)
          .then(() => {
            if (!mounted) return;

            unsubscribe = authClient.subscribe((session) => {
              const userId = session?.user?.id;
              if (userId) {
                void syncLanguagePreference().catch((error) => {
                  console.warn('User language preference sync failed:', error);
                });
                void initOneSignal(String(userId)).catch((error) => {
                  console.warn('OneSignal user linking failed:', error);
                });
              }
            });
          })
          .catch((error) => {
            console.warn('OneSignal deferred initialization failed:', error);
          });
      }, 1200);
    });

    return () => {
      mounted = false;
      interactionTask.cancel();
      if (timer) clearTimeout(timer);
      unsubscribe?.();
    };
  }, []);

  return null;
}

function DeepLinkHandler() {
  const router = useRouter();
  const navigationState = useRootNavigationState();
  const navigationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingNotificationRef = useRef<{ data: unknown } | null>(null);
  const navigationReadyRef = useRef(false);
  navigationReadyRef.current = Boolean(navigationState?.key);

  const navigateFromNotification = useCallback((data: unknown) => {
    if (!navigationReadyRef.current) {
      pendingNotificationRef.current = { data };
      return;
    }

    const destination = resolveNotificationDestination(data);
    switch (destination.kind) {
      case 'product':
        router.replace({ pathname: '/product/[id]', params: { id: destination.id } });
        break;
      case 'order':
        router.replace({ pathname: '/orders/[id]', params: { id: destination.id } });
        break;
      case 'chat':
        router.replace({
          pathname: '/(shop)/chat',
          params: destination.conversationId ? { conversationId: destination.conversationId } : {},
        });
        break;
      case 'flash-sales':
        router.replace('/flash-sales');
        break;
      case 'products':
        router.replace('/products');
        break;
      case 'home':
        router.replace('/(shop)');
        break;
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    let listenerAttached = false;

    const notificationClickListener = (event: any) => {
      const notification = event?.notification || event?.getNotification?.();
      const data = notification?.additionalData || notification?.getAdditionalData?.();
      navigateFromNotification(data);
    };

    void initOneSignal(null)
      .then(() => {
        if (!active) return;
        OneSignal.Notifications.addEventListener('click', notificationClickListener);
        listenerAttached = true;
      })
      .catch((error) => {
        console.warn('OneSignal notification click listener setup failed:', error);
      });

    return () => {
      active = false;
      if (listenerAttached) {
        OneSignal.Notifications.removeEventListener('click', notificationClickListener);
      }
    };
  }, [navigateFromNotification]);

  useEffect(() => {
    if (!navigationState?.key) return;
    if (pendingNotificationRef.current !== null) {
      const pendingNotification = pendingNotificationRef.current.data;
      pendingNotificationRef.current = null;
      navigateFromNotification(pendingNotification);
    }

    let nativeSdkTimer: ReturnType<typeof setTimeout> | undefined;
    let deferredAppLinkTimer: ReturnType<typeof setTimeout> | undefined;

    const nativeSdkTask = InteractionManager.runAfterInteractions(() => {
      nativeSdkTimer = setTimeout(() => {
        try {
          Settings.initializeSDK();
        } catch (error) {
          console.warn('Meta SDK initialization error:', error);
        }
      }, 1200);
    });

    // ---------------------------------------------------------
    // 2. Navigate to a product safely
    // ---------------------------------------------------------
    const executeNavigation = (productId: string) => {
      try {
        const cleanId = decodeURIComponent(productId).trim();

        if (
          !cleanId ||
          cleanId === 'undefined' ||
          cleanId === 'null' ||
          cleanId === '[object Object]'
        ) {
          console.warn('Invalid product ID:', cleanId);
          return;
        }

        console.log(
          'DeepLinkHandler navigating to product:',
          cleanId
        );

        navigationTimerRef.current = setTimeout(() => {
          try {
            router.replace({
              pathname: '/product/[id]',
              params: { id: cleanId },
            });
          } catch (error) {
            console.warn(
              'DeepLinkHandler navigation error:',
              error
            );
          }
        }, 0);
      } catch (error) {
        console.warn(
          'DeepLinkHandler product ID error:',
          error
        );
      }
    };

    // ---------------------------------------------------------
    // 3. Parse any incoming URL
    // ---------------------------------------------------------
    const parseAndNavigate = (rawUrl?: string | null) => {
      if (!rawUrl) {
        return;
      }

      console.log('DeepLinkHandler received URL:', rawUrl);

      try {
        // -----------------------------------------------------
        // A. Standard URL parsing
        //
        // Examples:
        // https://brand-gallery-deep-linking.vercel.app/product/123
        // userapp://product/123
        // -----------------------------------------------------
        let url: URL;

        try {
          url = new URL(rawUrl);
        } catch {
          // ---------------------------------------------------
          // B. Fallback for payloads such as intent://...
          // ---------------------------------------------------
          const fallbackMatch = rawUrl.match(
            /\/product\/([^/?#\s;]+)/i
          );

          if (fallbackMatch?.[1]) {
            executeNavigation(fallbackMatch[1]);
          } else {
            console.log(
              'DeepLinkHandler: no product ID found in URL'
            );
          }

          return;
        }

        const pathname = url.pathname || '';

        // -----------------------------------------------------
        // Match:
        // /product/123
        // /products/123
        // -----------------------------------------------------
        const parts = pathname
          .split('/')
          .map((part) => part.trim())
          .filter(Boolean);

        const productIndex = parts.findIndex(
          (part) =>
            part.toLowerCase() === 'product' ||
            part.toLowerCase() === 'products'
        );

        if (productIndex !== -1) {
          const productId = parts[productIndex + 1];

          if (productId) {
            executeNavigation(productId);
            return;
          }
        }

        // -----------------------------------------------------
        // Some Meta/deferred payloads may contain the product
        // URL inside a larger string.
        // -----------------------------------------------------
        const fallbackMatch = rawUrl.match(
          /\/product(?:s)?\/([^/?#\s;]+)/i
        );

        if (fallbackMatch?.[1]) {
          executeNavigation(fallbackMatch[1]);
          return;
        }

        console.log(
          'DeepLinkHandler: URL received but no product route found:',
          rawUrl
        );
      } catch (error) {
        console.warn(
          'DeepLinkHandler URL parsing error:',
          error
        );
      }
    };

    // ---------------------------------------------------------
    // 4. Cold-start deep link
    //
    // App was completely closed and opened through a URL.
    // ---------------------------------------------------------
    const initialUrlTimer = setTimeout(() => {
      Linking.getInitialURL()
        .then((url) => {
          if (url) {
            console.log('DeepLinkHandler initial URL:', url);
            parseAndNavigate(url);
          }
        })
        .catch((error) => {
          console.warn('DeepLinkHandler getInitialURL error:', error);
        });
    }, 1500);

    // ---------------------------------------------------------
    // 5. Meta deferred deep link
    //
    // User clicked Meta ad -> installed app -> first launch.
    // ---------------------------------------------------------
    const deferredAppLinkTask = InteractionManager.runAfterInteractions(() => {
      deferredAppLinkTimer = setTimeout(() => {
        AppLink.fetchDeferredAppLink()
          .then((url) => {
            if (url) parseAndNavigate(url);
          })
          .catch((error) => {
            console.warn('DeepLinkHandler Meta deferred app link error:', error);
          });
      }, 1800);
    });

    // ---------------------------------------------------------
    // 6. Runtime deep links
    //
    // App is already running/backgrounded and receives a URL.
    // ---------------------------------------------------------
    const subscription = Linking.addEventListener(
      'url',
      ({ url }) => {
        console.log(
          'DeepLinkHandler runtime URL:',
          url
        );

        parseAndNavigate(url);
      }
    );

    // ---------------------------------------------------------
    // 7. Cleanup
    // ---------------------------------------------------------
    return () => {
      subscription.remove();
      nativeSdkTask.cancel();
      deferredAppLinkTask.cancel();
      if (nativeSdkTimer) clearTimeout(nativeSdkTimer);
      if (deferredAppLinkTimer) clearTimeout(deferredAppLinkTimer);
      clearTimeout(initialUrlTimer);

      if (navigationTimerRef.current) {
        clearTimeout(navigationTimerRef.current);
      }
    };
  }, [router, navigationState?.key, navigateFromNotification]);

  return null;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppStartup>
        <LanguageProvider>
          <CartProvider>
            <BadgeProvider>
              <Stack
                screenOptions={{
                  headerShown: false,
                }}
              />

              <DeepLinkHandler />
              <OneSignalBootstrap />

              <AppUpdateBanner />
            </BadgeProvider>
          </CartProvider>
        </LanguageProvider>
      </AppStartup>
    </SafeAreaProvider>
  );
}