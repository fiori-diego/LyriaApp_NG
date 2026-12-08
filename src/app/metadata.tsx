/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Todas as tags DICOM da imagem atual, com busca.
 */
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Text, TextInput, View } from 'react-native';
import { colors, styles } from '../components/ui';
import { seriesImages } from '../dicom/group';
import { dumpDataSet, type TagRow } from '../dicom/parse';
import { useLibrary } from '../state/library';
import { useSettings } from '../state/settings';
import { readFullHeader } from '../storage/library';

export default function MetadataScreen() {
  const { uid, index } = useLocalSearchParams<{ uid: string; index?: string }>();
  const { t } = useSettings();
  const lib = useLibrary();
  const found = lib.findSeries(uid ?? '');
  const [rows, setRows] = useState<TagRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const image = useMemo(() => {
    if (!found) return undefined;
    const imgs = seriesImages(found.series);
    return imgs[Math.min(Math.max(parseInt(index ?? '0', 10) || 0, 0), imgs.length - 1)];
  }, [found, index]);

  useEffect(() => {
    if (!image) return;
    readFullHeader(image).then(
      (ds) => setRows(dumpDataSet(ds)),
      (e) => setError(String(e)),
    );
  }, [image]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.tag.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.value.toLowerCase().includes(q));
  }, [rows, query]);

  return (
    <View style={styles.screen}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t.searchTags}
        placeholderTextColor={colors.muted}
        style={{ margin: 12, padding: 10, borderRadius: 10, backgroundColor: colors.surface, color: colors.text, borderWidth: 1, borderColor: colors.border }}
        autoCorrect={false}
        autoCapitalize="none"
      />
      {image ? (
        <Text style={[styles.muted, { marginHorizontal: 12, marginBottom: 4 }]} numberOfLines={1}>
          {image.path}
          {image.frame ? ` · frame ${image.frame}` : ''}
        </Text>
      ) : null}
      {error ? <Text style={{ color: colors.danger, margin: 12 }}>{error}</Text> : null}
      {!rows && !error ? <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} /> : null}
      <FlatList
        data={filtered}
        keyExtractor={(r, i) => `${r.tag}-${i}`}
        initialNumToRender={40}
        renderItem={({ item: r }) => (
          <View style={{ paddingVertical: 6, paddingHorizontal: 12, paddingLeft: 12 + r.depth * 16, borderBottomWidth: 1, borderBottomColor: colors.surface }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontFamily: 'monospace' }}>
              {r.tag} {r.vr} {r.name || (parseInt(r.tag.substring(1, 5), 16) % 2 ? t.privateTag : '')}
            </Text>
            <Text style={{ color: colors.text, fontSize: 14 }} selectable>
              {r.value}
            </Text>
          </View>
        )}
      />
    </View>
  );
}
