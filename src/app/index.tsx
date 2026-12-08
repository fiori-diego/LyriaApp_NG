/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Tela inicial: importar exames e lista Paciente → Estudos.
 */
import { Stack, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, Text, View } from 'react-native';
import { BigButton, Card, colors, Icon, styles } from '../components/ui';
import { formatAge, formatDate, formatName, formatTime, modalityName } from '../dicom/format';
import type { Patient } from '../dicom/types';
import { useLibrary } from '../state/library';
import { useSettings } from '../state/settings';

export default function Home() {
  const router = useRouter();
  const { t, lang } = useSettings();
  const lib = useLibrary();

  const doImport = async (kind: 'folder' | 'files') => {
    try {
      const res = kind === 'folder' ? await lib.importFolder() : await lib.importFiles();
      if (!res) return;
      Alert.alert(t.appName, res.added ? t.importDone(res.added, res.skipped) : t.importNothing);
    } catch (e) {
      Alert.alert(t.importError, e instanceof Error ? e.message : String(e));
    }
  };

  const confirmRemove = (studyUid: string) =>
    Alert.alert(t.deleteStudy, t.deleteStudyConfirm, [
      { text: t.cancel, style: 'cancel' },
      { text: t.remove, style: 'destructive', onPress: () => void lib.removeStudy(studyUid) },
    ]);

  const renderPatient = ({ item: p }: { item: Patient }) => (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
        <Icon name="account-circle-outline" color={colors.muted} />
        <View style={{ flex: 1 }}>
          <Text style={styles.h2}>{formatName(p.patientName) || t.unknownPatient}</Text>
          <Text style={styles.muted}>
            {[p.patientId && `ID ${p.patientId}`, p.birthDate && `${t.born} ${formatDate(p.birthDate, lang)}`, p.sex, formatAge(p.age, lang)].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
      {p.studies.map((s) => {
        const images = s.series.reduce((n, se) => n + se.imageCount, 0);
        return (
          <Card key={s.studyInstanceUid} onPress={() => router.push(`/study/${encodeURIComponent(s.studyInstanceUid)}`)} onLongPress={() => confirmRemove(s.studyInstanceUid)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ backgroundColor: colors.accentDim, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, minWidth: 44, alignItems: 'center' }}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>{s.modalities.join('/')}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.h2} numberOfLines={2}>
                  {s.studyDescription || s.modalities.map((m) => modalityName(m, lang)).join(', ') || t.noDescription}
                </Text>
                <Text style={styles.muted}>
                  {[formatDate(s.studyDate, lang), formatTime(s.studyTime)].filter(Boolean).join(' ')}
                  {s.institutionName ? ` · ${s.institutionName}` : ''}
                </Text>
                <Text style={styles.muted}>
                  {t.series(s.series.length)} · {t.images(images)}
                </Text>
              </View>
              <Icon name="chevron-right" color={colors.muted} />
            </View>
          </Card>
        );
      })}
    </View>
  );

  const phaseLabel = lib.importing
    ? { copy: t.phaseCopy, unzip: t.phaseUnzip, index: t.phaseIndex }[lib.importing.phase]
    : '';

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => router.push('/settings')} hitSlop={12} accessibilityLabel={t.settings}>
              <Icon name="cog-outline" />
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={lib.patients}
        keyExtractor={(p) => p.key}
        renderItem={renderPatient}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 8 }}>
            <Text style={styles.muted}>{t.tagline}</Text>
            <BigButton icon="folder-open-outline" title={t.openFolder} hint={t.openFolderHint} onPress={() => void doImport('folder')} disabled={!!lib.importing} />
            <BigButton icon="file-multiple-outline" title={t.openFiles} hint={t.openFilesHint} onPress={() => void doImport('files')} disabled={!!lib.importing} />
            {lib.patients.length ? <Text style={[styles.h1, { marginTop: 12 }]}>{t.myExams}</Text> : null}
          </View>
        }
        ListEmptyComponent={
          lib.loading ? (
            <ActivityIndicator color={colors.accent} style={{ marginTop: 32 }} />
          ) : (
            <View style={{ alignItems: 'center', gap: 8, marginTop: 32, paddingHorizontal: 16 }}>
              <Icon name="image-multiple-outline" size={48} color={colors.muted} />
              <Text style={styles.h2}>{t.emptyTitle}</Text>
              <Text style={[styles.muted, { textAlign: 'center' }]}>{t.emptyText}</Text>
            </View>
          )
        }
      />
      <Modal visible={!!lib.importing} transparent animationType="fade" statusBarTranslucent>
        <View style={{ flex: 1, backgroundColor: '#000a', alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <View style={[styles.card, { width: '100%', alignItems: 'center', gap: 12 }]}>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text style={styles.h2}>{t.importing}</Text>
            <Text style={styles.muted}>
              {phaseLabel}
              {lib.importing?.total ? ` ${lib.importing.done}/${lib.importing.total}` : lib.importing?.done ? ` (${lib.importing.done})` : ''}
            </Text>
            {lib.importing?.current ? (
              <Text style={styles.muted} numberOfLines={1}>
                {lib.importing.current}
              </Text>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}
