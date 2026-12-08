/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Configurações e "Sobre" (licença, código-fonte, aviso).
 */
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Card, Chip, colors, styles } from '../components/ui';
import { useLibrary } from '../state/library';
import { useSettings } from '../state/settings';
import { librarySizeBytes } from '../storage/library';

// Atualize ao publicar o repositório (app.json → expo.extra.sourceUrl).
const SOURCE_URL: string = (Constants.expoConfig?.extra?.sourceUrl as string) ?? 'https://github.com/fiori-diego/LyriaApp_NG';
const ABOUT_ART = require('../../assets/images/about-light.png');

export default function SettingsScreen() {
  const { t, settings, update } = useSettings();
  const lib = useLibrary();
  const [sizeMb, setSizeMb] = useState(() => (librarySizeBytes() / 1024 / 1024).toFixed(1));

  const clearAll = () =>
    Alert.alert(t.clearAll, t.clearAllConfirm, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.remove,
        style: 'destructive',
        onPress: async () => {
          await lib.clearAll();
          setSizeMb('0.0');
        },
      },
    ]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}>
      <Card style={{ gap: 10 }}>
        <Text style={styles.h2}>{t.language}</Text>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Chip label={t.languageSystem} active={settings.language === 'system'} onPress={() => update({ language: 'system' })} />
          <Chip label="Português" active={settings.language === 'pt'} onPress={() => update({ language: 'pt' })} />
          <Chip label="English" active={settings.language === 'en'} onPress={() => update({ language: 'en' })} />
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={[styles.body, { flex: 1 }]}>{t.showOverlayDefault}</Text>
          <Switch value={settings.showOverlay} onValueChange={(v) => update({ showOverlay: v })} trackColor={{ true: colors.accentDim }} thumbColor={settings.showOverlay ? colors.accent : undefined} />
        </View>
        <Text style={styles.h2}>{t.cineFps}</Text>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {[5, 10, 15, 25, 30].map((f) => (
            <Chip key={f} label={`${f} ${t.fps}`} active={settings.cineFps === f} onPress={() => update({ cineFps: f })} />
          ))}
        </View>
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={styles.h2}>{t.storage}</Text>
        <Text style={styles.muted}>{t.storageUsed(sizeMb)}</Text>
        <Pressable onPress={clearAll}>
          <Text style={{ color: colors.danger, fontWeight: '600' }}>{t.clearAll}</Text>
        </Pressable>
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={styles.h2}>{t.about}</Text>
        <Image source={ABOUT_ART} style={{ width: '100%', aspectRatio: 450 / 250, borderRadius: 8 }} resizeMode="contain" accessibilityLabel="Lyria PACS — i-medsys" />
        <Text style={styles.muted}>
          {t.appName} · {t.version} {Constants.expoConfig?.version ?? ''}
        </Text>
        <Text style={styles.h2}>{t.license}</Text>
        <Text style={styles.body}>{t.licenseText}</Text>
        <Pressable onPress={() => Linking.openURL('https://www.gnu.org/licenses/gpl-3.0.html')}>
          <Text style={{ color: colors.accent }}>GNU GPL v3</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL(SOURCE_URL)}>
          <Text style={{ color: colors.accent }}>
            {t.sourceCode}: {SOURCE_URL.replace('https://', '')}
          </Text>
        </Pressable>
        <Text style={styles.muted}>{t.thirdParty}</Text>
      </Card>

      <Card style={{ gap: 8 }}>
        <Text style={styles.h2}>{t.disclaimerTitle}</Text>
        <Text style={styles.muted}>{t.disclaimerText}</Text>
      </Card>
    </ScrollView>
  );
}
