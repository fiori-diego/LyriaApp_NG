/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Estudo: lista de séries.
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { Card, colors, Icon, styles } from '../../components/ui';
import { formatDate, formatName, formatTime, modalityName } from '../../dicom/format';
import { useLibrary } from '../../state/library';
import { useSettings } from '../../state/settings';

export default function StudyScreen() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const router = useRouter();
  const { t, lang } = useSettings();
  const lib = useLibrary();
  const found = lib.findStudy(decodeURIComponent(uid ?? ''));
  if (!found) return <View style={styles.screen} />;
  const { patient, study } = found;

  const remove = () =>
    Alert.alert(t.deleteStudy, t.deleteStudyConfirm, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.remove,
        style: 'destructive',
        onPress: async () => {
          await lib.removeStudy(study.studyInstanceUid);
          router.back();
        },
      },
    ]);

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: study.studyDescription || t.study,
          headerRight: () => (
            <Pressable onPress={remove} hitSlop={12} accessibilityLabel={t.deleteStudy}>
              <Icon name="trash-can-outline" color={colors.danger} />
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={study.series}
        keyExtractor={(s) => s.seriesInstanceUid}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 8, gap: 2 }}>
            <Text style={styles.h2}>{formatName(patient.patientName) || t.unknownPatient}</Text>
            <Text style={styles.muted}>
              {[formatDate(study.studyDate, lang), formatTime(study.studyTime), study.institutionName].filter(Boolean).join(' · ')}
            </Text>
            {study.accessionNumber ? <Text style={styles.muted}>Acc. {study.accessionNumber}</Text> : null}
          </View>
        }
        renderItem={({ item: s }) => (
          <Card onPress={() => router.push(`/viewer/${encodeURIComponent(s.seriesInstanceUid)}`)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 56, height: 56, borderRadius: 8, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>{s.modality}</Text>
                {s.seriesNumber != null ? <Text style={{ color: colors.muted, fontSize: 11 }}>#{s.seriesNumber}</Text> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.h2} numberOfLines={2}>
                  {s.seriesDescription || modalityName(s.modality, lang)}
                </Text>
                <Text style={styles.muted}>
                  {t.images(s.imageCount)}
                  {s.bodyPart ? ` · ${s.bodyPart}` : ''}
                </Text>
              </View>
              <Icon name="eye-outline" color={colors.muted} />
            </View>
          </Card>
        )}
      />
    </View>
  );
}
