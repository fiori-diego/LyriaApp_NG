/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Tema escuro (padrão de estações de laudo) e componentes básicos.
 */
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

export const colors = {
  bg: '#0d0f13',
  surface: '#171a21',
  surface2: '#20242d',
  border: '#2c313c',
  text: '#eef0f4',
  muted: '#9aa3b2',
  accent: '#4fb3ff',
  accentDim: '#1f4f75',
  danger: '#ff6b6b',
  warn: '#ffc857',
};

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

export function BigButton({ icon, title, hint, onPress, disabled }: { icon: IconName; title: string; hint?: string; onPress(): void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.big, pressed && styles.pressed, disabled && { opacity: 0.5 }]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <Icon name={icon} size={30} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={styles.bigTitle}>{title}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

export function ToolButton({ icon, label, active, onPress, onLongPress }: { icon: IconName; label: string; active?: boolean; onPress(): void; onLongPress?(): void }) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.tool, active && styles.toolActive, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={label}
    >
      <Icon name={icon} size={22} color={active ? colors.accent : colors.text} />
      <Text style={[styles.toolLabel, active && { color: colors.accent }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Card({ children, onPress, onLongPress, style }: { children: ReactNode; onPress?(): void; onLongPress?(): void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} disabled={!onPress && !onLongPress} style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}>
      {children}
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress(): void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, active && styles.toolActive, pressed && styles.pressed]}>
      <Text style={[styles.chipText, active && { color: colors.accent }]}>{label}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  big: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  bigTitle: { color: colors.text, fontSize: 17, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 13, marginTop: 2 },
  pressed: { opacity: 0.7 },
  tool: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6, minWidth: 62, borderRadius: 10 },
  toolActive: { backgroundColor: colors.accentDim },
  toolLabel: { color: colors.text, fontSize: 11, marginTop: 2 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  chipText: { color: colors.text, fontSize: 13 },
  h1: { color: colors.text, fontSize: 22, fontWeight: '700' },
  h2: { color: colors.text, fontSize: 16, fontWeight: '600' },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.muted, fontSize: 13 },
});
