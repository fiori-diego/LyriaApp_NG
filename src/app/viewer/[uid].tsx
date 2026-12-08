/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Tela do visualizador: imagem (WebView/Cornerstone3D) + barras de ferramentas.
 */
import Slider from '@react-native-community/slider';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chip, colors, Icon, ToolButton, type IconName } from '../../components/ui';
import { formatAge, formatDate, formatName, formatTime } from '../../dicom/format';
import { seriesImages } from '../../dicom/group';
import { useLibrary } from '../../state/library';
import { useSettings } from '../../state/settings';
import { imageUri } from '../../storage/library';
import { presetsFor } from '../../viewer/presets';
import { ViewerWebView, type ViewerHandle } from '../../viewer/ViewerWebView';
import type { FromViewer, ToolName } from '../../../shared/protocol';

const TOOLS: { name: ToolName; icon: IconName }[] = [
  { name: 'WindowLevel', icon: 'contrast-box' },
  { name: 'StackScroll', icon: 'layers-outline' },
  { name: 'Zoom', icon: 'magnify-plus-outline' },
  { name: 'Pan', icon: 'pan' },
  { name: 'Length', icon: 'ruler' },
  { name: 'Angle', icon: 'angle-acute' },
  { name: 'CobbAngle', icon: 'vector-line' },
  { name: 'EllipticalROI', icon: 'ellipse-outline' },
  { name: 'RectangleROI', icon: 'rectangle-outline' },
  { name: 'Probe', icon: 'crosshairs-gps' },
];

type Panel = 'none' | 'presets' | 'light';

export default function ViewerScreen() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const router = useRouter();
  const { t, lang, settings } = useSettings();
  const lib = useLibrary();
  const found = lib.findSeries(decodeURIComponent(uid ?? ''));
  const viewer = useRef<ViewerHandle>(null);

  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  const [total, setTotal] = useState(0);
  const [tool, setTool] = useState<ToolName>('WindowLevel');
  const [panel, setPanel] = useState<Panel>('none');
  const [overlay, setOverlay] = useState(settings.showOverlay);
  const [playing, setPlaying] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [voi, setVoi] = useState<{ ww: number; wl: number } | null>(null);
  const lastIndexSent = useRef(0);

  // findSeries() devolve um objeto novo a cada render; a série em si é estável.
  // Depender só dela evita recarregar a série (piscar e voltar ao corte do
  // meio) toda vez que o visualizador avisa que a imagem mudou.
  const currentSeries = found?.series;
  const images = useMemo(() => (currentSeries ? seriesImages(currentSeries) : []), [currentSeries]);

  const load = useCallback(() => {
    if (!found) return;
    const { patient, study, series } = found;
    viewer.current?.send({
      type: 'load',
      lang,
      showOverlay: overlay,
      series: {
        images: images.map((i) => ({ url: imageUri(i), frame: i.frame })),
        overlay: {
          patientName: formatName(patient.patientName),
          patientId: patient.patientId,
          birthDate: formatDate(patient.birthDate, lang),
          sex: patient.sex,
          age: formatAge(patient.age, lang),
          institution: study.institutionName,
          studyDate: formatDate(study.studyDate, lang),
          studyTime: formatTime(study.studyTime),
          studyDescription: study.studyDescription,
          seriesNumber: series.seriesNumber?.toString(),
          seriesDescription: series.seriesDescription,
          modality: series.modality,
        },
        // Volumes (TC/RM/PET) abrem no corte do meio; demais, na primeira imagem.
        initialIndex: ['CT', 'MR', 'PT'].includes(series.modality) ? Math.floor(images.length / 2) : 0,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSeries, images, lang]);

  // Recarrega quando a série muda (navegação entre séries).
  useEffect(() => {
    if (ready) {
      // Sincroniza a UI com o visualizador externo (WebView) ao trocar de série.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPlaying(false);
      setTool('WindowLevel');
      load();
    }
  }, [ready, load]);

  const onMessage = useCallback(
    (msg: FromViewer) => {
      switch (msg.type) {
        case 'ready':
          setReady(true);
          break;
        case 'loaded':
          setTotal(msg.total);
          break;
        case 'image':
          setIndex(msg.index);
          setTotal(msg.total);
          break;
        case 'voi':
          setVoi({ ww: msg.ww, wl: msg.wl });
          break;
        case 'cine':
          setPlaying(msg.playing);
          break;
        case 'error':
          Alert.alert(t.viewerError, msg.message);
          break;
      }
    },
    [t],
  );

  if (!found) return <View style={{ flex: 1, backgroundColor: '#000' }} />;
  const { study, series } = found;
  const presets = presetsFor(series.modality);
  const seriesIdx = study.series.findIndex((s) => s.seriesInstanceUid === series.seriesInstanceUid);
  const goSeries = (delta: number) => {
    const next = study.series[seriesIdx + delta];
    if (next) router.setParams({ uid: encodeURIComponent(next.seriesInstanceUid) });
  };

  // Lê a ref só no momento do envio (o WebView pode montar depois do 1º render).
  const send = (msg: Parameters<ViewerHandle['send']>[0]) => viewer.current?.send(msg);
  const pickTool = (name: ToolName) => {
    setTool(name);
    send({ type: 'tool', tool: name });
  };
  const togglePanel = (p: Panel) => setPanel((cur) => (cur === p ? 'none' : p));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }} edges={['top', 'bottom', 'left', 'right']}>
      {/* Cabeçalho */}
      <View style={st.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Voltar">
          <Icon name="arrow-left" />
        </Pressable>
        <Pressable onPress={() => goSeries(-1)} disabled={seriesIdx <= 0} hitSlop={8} accessibilityLabel={t.prevSeries}>
          <Icon name="chevron-left" color={seriesIdx <= 0 ? colors.border : colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={st.title} numberOfLines={1}>
            {series.modality} · {series.seriesDescription || study.studyDescription || ''}
          </Text>
          <Text style={st.sub} numberOfLines={1}>
            {t.image} {total ? index + 1 : 0}/{total || series.imageCount}
            {voi ? `  ·  W ${Math.round(voi.ww)} / L ${Math.round(voi.wl)}` : ''}
          </Text>
        </View>
        <Pressable onPress={() => goSeries(1)} disabled={seriesIdx >= study.series.length - 1} hitSlop={8} accessibilityLabel={t.nextSeries}>
          <Icon name="chevron-right" color={seriesIdx >= study.series.length - 1 ? colors.border : colors.text} />
        </Pressable>
        <Pressable
          onPress={() => router.push({ pathname: '/metadata', params: { uid: series.seriesInstanceUid, index: String(index) } })}
          hitSlop={12}
          accessibilityLabel={t.metadata}
        >
          <Icon name="information-outline" />
        </Pressable>
      </View>

      {/* Imagem */}
      <View style={{ flex: 1 }}>
        <ViewerWebView ref={viewer} onMessage={onMessage} loadingText={t.loadingViewer} />
      </View>

      {/* Rolagem entre imagens */}
      {total > 1 ? (
        <View style={st.sliderRow}>
          <Slider
            style={{ flex: 1, height: 32 }}
            minimumValue={0}
            maximumValue={total - 1}
            step={1}
            value={index}
            minimumTrackTintColor={colors.accent}
            maximumTrackTintColor={colors.border}
            thumbTintColor={colors.accent}
            onValueChange={(raw) => {
              const v = Math.round(raw);
              if (v !== lastIndexSent.current) {
                lastIndexSent.current = v;
                send({ type: 'index', index: v });
              }
            }}
          />
        </View>
      ) : null}

      {/* Painéis */}
      {panel === 'presets' ? (
        <ScrollView horizontal style={st.panel} contentContainerStyle={{ gap: 8, padding: 8 }} showsHorizontalScrollIndicator={false}>
          <Chip label={t.presetDefault} onPress={() => send({ type: 'voiDefault' })} />
          {presets.map((p) => (
            <Chip key={p.id} label={`${p.label[lang]} (${p.ww}/${p.wl})`} onPress={() => send({ type: 'voi', ww: p.ww, wl: p.wl })} />
          ))}
        </ScrollView>
      ) : null}
      {panel === 'light' ? (
        <View style={[st.panel, { padding: 8 }]}>
          {(
            [
              [t.brightness, brightness, setBrightness],
              [t.contrast, contrast, setContrast],
            ] as const
          ).map(([label, value, set]) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[st.sub, { width: 80 }]}>{label}</Text>
              <Slider
                style={{ flex: 1, height: 32 }}
                minimumValue={20}
                maximumValue={250}
                value={value}
                minimumTrackTintColor={colors.accent}
                maximumTrackTintColor={colors.border}
                thumbTintColor={colors.accent}
                onValueChange={(v) => {
                  set(v);
                  send({ type: 'filter', brightness: label === t.brightness ? v : brightness, contrast: label === t.contrast ? v : contrast });
                }}
              />
              <Text style={[st.sub, { width: 40, textAlign: 'right' }]}>{Math.round(value)}%</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Ferramentas (1 dedo) — pinça = zoom/mover */}
      <ScrollView horizontal style={st.bar} contentContainerStyle={{ paddingHorizontal: 4 }} showsHorizontalScrollIndicator={false}>
        {TOOLS.map((tt) => (
          <ToolButton key={tt.name} icon={tt.icon} label={t.tools[tt.name]} active={tool === tt.name} onPress={() => pickTool(tt.name)} />
        ))}
      </ScrollView>
      {/* Ações */}
      <ScrollView horizontal style={st.bar} contentContainerStyle={{ paddingHorizontal: 4 }} showsHorizontalScrollIndicator={false}>
        {presets.length ? <ToolButton icon="tune-vertical" label={t.presets} active={panel === 'presets'} onPress={() => togglePanel('presets')} /> : (
          <ToolButton icon="backup-restore" label={t.presetDefault.split(' ')[0]} onPress={() => send({ type: 'voiDefault' })} />
        )}
        <ToolButton icon="brightness-6" label={t.light} active={panel === 'light'} onPress={() => togglePanel('light')} />
        <ToolButton icon="invert-colors" label={t.invert} onPress={() => send({ type: 'invert' })} />
        <ToolButton icon="rotate-right" label={t.rotate} onPress={() => send({ type: 'rotate', degrees: 90 })} />
        <ToolButton icon="flip-horizontal" label={t.flipH} onPress={() => send({ type: 'flip', axis: 'h' })} />
        <ToolButton icon="flip-vertical" label={t.flipV} onPress={() => send({ type: 'flip', axis: 'v' })} />
        {total > 1 ? (
          <ToolButton icon={playing ? 'stop' : 'play'} label={playing ? t.stop : t.cine} active={playing} onPress={() => send({ type: 'cine', play: !playing, fps: settings.cineFps })} />
        ) : null}
        <ToolButton
          icon={overlay ? 'card-text-outline' : 'card-off-outline'}
          label={t.overlay}
          active={overlay}
          onPress={() => {
            setOverlay(!overlay);
            send({ type: 'overlay', show: !overlay });
          }}
        />
        <ToolButton icon="eraser" label={t.clear.split(' ')[0]} onPress={() => send({ type: 'clearMeasurements' })} />
        <ToolButton
          icon="restore"
          label={t.reset}
          onPress={() => {
            setBrightness(100);
            setContrast(100);
            send({ type: 'reset' });
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surface },
  title: { color: colors.text, fontSize: 15, fontWeight: '600' },
  sub: { color: colors.muted, fontSize: 12 },
  sliderRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, backgroundColor: colors.surface },
  panel: { backgroundColor: colors.surface2, flexGrow: 0 },
  bar: { backgroundColor: colors.surface, flexGrow: 0, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
