import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useNotificationResponses } from '@/notifications/useNotificationResponses';
import { usePro } from '@/state/pro';
import { fontAssets } from '@/theme/typography';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts(fontAssets);
  useNotificationResponses(loaded || error != null);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  // Pro state: cached first (works offline), then refreshed from RevenueCat.
  useEffect(() => {
    usePro.getState().load().catch(() => undefined);
  }, []);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="job-logged" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="trip-ready" options={{ animation: 'fade', presentation: 'fullScreenModal' }} />
          <Stack.Screen name="paywall" options={{ animation: 'fade', presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="add-rig" options={{ presentation: 'modal' }} />
          <Stack.Screen name="privacy" options={{ presentation: 'modal' }} />
          <Stack.Screen name="backup" options={{ presentation: 'modal' }} />
          <Stack.Screen name="warranty" options={{ presentation: 'modal' }} />
          <Stack.Screen name="seals" options={{ presentation: 'modal' }} />
          <Stack.Screen name="binder" options={{ presentation: 'modal' }} />
          <Stack.Screen name="resale" options={{ presentation: 'modal' }} />
          <Stack.Screen name="seal-check" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
