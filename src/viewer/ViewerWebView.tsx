/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * WebView que hospeda o motor Cornerstone3D (assets/viewer/viewer.html).
 * A página é local (file://) e não acessa a internet.
 */
import { Asset } from 'expo-asset';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import type { FromViewer, ToViewer } from '../../shared/protocol';
import { colors } from '../components/ui';

const VIEWER_HTML = require('../../assets/viewer/viewer.html');

export interface ViewerHandle {
  send(msg: ToViewer): void;
}

interface Props {
  onMessage(msg: FromViewer): void;
  loadingText: string;
}

let cachedUri: string | null = null;
async function viewerUri(): Promise<string> {
  if (cachedUri) return cachedUri;
  const asset = Asset.fromModule(VIEWER_HTML);
  await asset.downloadAsync();
  cachedUri = asset.localUri ?? asset.uri;
  return cachedUri;
}

export const ViewerWebView = forwardRef<ViewerHandle, Props>(function ViewerWebView({ onMessage, loadingText }, ref) {
  const web = useRef<{ injectJavaScript(js: string): void } | null>(null);
  const [uri, setUri] = useState<string | null>(cachedUri);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uri) viewerUri().then(setUri, (e) => setError(String(e)));
  }, [uri]);

  useImperativeHandle(ref, () => ({
    send(msg) {
      const js = `window.__lyria && window.__lyria.receive(${JSON.stringify(JSON.stringify(msg))}); true;`;
      web.current?.injectJavaScript(js);
    },
  }));

  const handle = useCallback(
    (e: WebViewMessageEvent) => {
      try {
        onMessage(JSON.parse(e.nativeEvent.data) as FromViewer);
      } catch {
        /* mensagem inválida: ignora */
      }
    },
    [onMessage],
  );

  if (error) {
    return (
      <View style={s.center}>
        <Text style={{ color: colors.danger }}>{error}</Text>
      </View>
    );
  }
  if (!uri) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={colors.accent} />
        <Text style={{ color: colors.muted, marginTop: 8 }}>{loadingText}</Text>
      </View>
    );
  }
  return (
    <WebView
      ref={web as never}
      source={{ uri }}
      style={s.web}
      containerStyle={s.web}
      originWhitelist={['file://*']}
      // Leitura dos exames (file://) a partir da página local do visualizador.
      allowFileAccess
      allowFileAccessFromFileURLs
      // Necessário para os workers de decodificação (blob:) numa página file://.
      allowUniversalAccessFromFileURLs
      javaScriptEnabled
      domStorageEnabled={false}
      cacheEnabled={false}
      setSupportMultipleWindows={false}
      mixedContentMode="never"
      overScrollMode="never"
      bounces={false}
      scrollEnabled={false}
      setBuiltInZoomControls={false}
      androidLayerType="hardware"
      onMessage={handle}
      onShouldStartLoadWithRequest={(req: ShouldStartLoadRequest) => req.url.startsWith('file://') || req.url.startsWith('about:') || req.url.startsWith('blob:') || req.url.startsWith('data:')}
      startInLoadingState
      renderLoading={() => (
        <View style={s.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      )}
    />
  );
});

const s = StyleSheet.create({
  web: { flex: 1, backgroundColor: '#000' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
});
