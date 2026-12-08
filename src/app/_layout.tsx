/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { SplashArt } from '../components/SplashArt';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors, styles } from '../components/ui';
import { Disclaimer } from '../components/Disclaimer';
import { LibraryProvider } from '../state/library';
import { SettingsProvider, useSettings } from '../state/settings';

function Gate() {
  const { loaded, settings, t } = useSettings();
  if (!loaded) {
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (!settings.disclaimerAccepted) return <Disclaimer />;
  return (
    <LibraryProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" options={{ title: t.appName }} />
        <Stack.Screen name="study/[uid]" options={{ title: t.study }} />
        <Stack.Screen name="viewer/[uid]" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="metadata" options={{ title: t.metadata }} />
        <Stack.Screen name="settings" options={{ title: t.settings }} />
      </Stack>
    </LibraryProvider>
  );
}

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [showArt, setShowArt] = useState(true);
  useEffect(() => {
    // Troca o splash nativo (ícone) pela arte completa assim que o JS carrega.
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <StatusBar style="light" />
        <Gate />
        {showArt ? <SplashArt onDone={() => setShowArt(false)} /> : null}
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
