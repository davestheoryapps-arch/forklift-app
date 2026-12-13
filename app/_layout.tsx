import '@/i18n'; // side-effect import: initialises i18next (starts in English) before any screen renders

import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ContentProvider } from '@/context/ContentContext';
import { initPro } from '@/hooks/usePro';
import { C } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const SPLASH_MAX_MS = 2500;

export default function RootLayout() {
  useEffect(() => {
    // Initialise purchases (a no-op in DEV_MOCK_PRO mode) but never keep the splash screen
    // up for more than a couple of seconds if the network is slow.
    Promise.race([initPro(), new Promise<void>((r) => setTimeout(r, SPLASH_MAX_MS))]).finally(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, []);

  return (
    <SafeAreaProvider>
      {/* ContentProvider = remote sync + offline fallback + language (persisted, i18n-synced) */}
      <ContentProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: C.slate },
            headerTintColor: C.yellow,
            headerTitleStyle: { color: C.text },
            contentStyle: { backgroundColor: C.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="quiz" options={{ title: '', headerBackTitle: '' }} />
          <Stack.Screen name="video/[id]" options={{ title: '', headerBackTitle: '' }} />
          <Stack.Screen
            name="paywall"
            options={{ presentation: 'modal', headerShown: false }}
          />
        </Stack>
      </ContentProvider>
    </SafeAreaProvider>
  );
}
