/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Abertura escura em tela cheia. O Android 12+ só permite um ícone no splash
 * nativo, então a arte completa é mostrada aqui, logo em seguida, com fade.
 */
import { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet } from 'react-native';

const ART = require('../../assets/images/splash-dark.png');

export function SplashArt({ onDone, durationMs = 1600 }: { onDone(): void; durationMs?: number }) {
  const opacity = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    const t = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 350, useNativeDriver: true }).start(() => onDone());
    }, durationMs);
    return () => clearTimeout(t);
  }, [durationMs, onDone, opacity]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity }]} pointerEvents="none">
      <Image source={ART} style={styles.img} resizeMode="contain" accessibilityLabel="Lyria — Cross Platform DICOM Viewer" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#020205', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  img: { width: '100%', height: '100%' },
});
