/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Aviso de uso exibido no primeiro acesso (uso pessoal, não diagnóstico).
 */
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSettings } from '../state/settings';
import { colors, Icon, styles } from './ui';

export function Disclaimer() {
  const { t, update, lang } = useSettings();
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18 }}>
        <View style={{ alignItems: 'center', gap: 8, marginTop: 24 }}>
          <Icon name="alert-circle-outline" size={48} color={colors.warn} />
          <Text style={styles.h1}>{t.disclaimerTitle}</Text>
        </View>
        <Text style={styles.body}>{t.disclaimerText}</Text>
        <Pressable
          onPress={() => update({ disclaimerAccepted: true })}
          style={({ pressed }) => ({
            backgroundColor: colors.accent,
            borderRadius: 12,
            padding: 16,
            alignItems: 'center',
            opacity: pressed ? 0.8 : 1,
          })}
          accessibilityRole="button"
        >
          <Text style={{ color: '#001a2c', fontWeight: '700', fontSize: 16 }}>{t.accept}</Text>
        </Pressable>
        <Pressable onPress={() => update({ language: lang === 'pt' ? 'en' : 'pt' })} style={{ alignItems: 'center', padding: 8 }}>
          <Text style={{ color: colors.accent }}>{lang === 'pt' ? 'English' : 'Português'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
