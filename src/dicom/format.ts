/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Formatação de valores DICOM para exibição.
 */
import type { Lang } from '../../shared/protocol';

/** "SILVA^JOAO^^^" → "JOAO SILVA" (nome próprio antes do sobrenome). */
export function formatName(pn: string | undefined): string {
  if (!pn) return '';
  const alpha = pn.split('=')[0];
  const [family = '', given = '', middle = '', prefix = '', suffix = ''] = alpha.split('^');
  return [prefix, given, middle, family, suffix].map((s) => s.trim()).filter(Boolean).join(' ') || pn;
}

/** "20260310" → "10/03/2026" (pt) ou "2026-03-10" (en). */
export function formatDate(da: string | undefined, lang: Lang): string {
  if (!da || da.length < 8) return da ?? '';
  const y = da.substring(0, 4), m = da.substring(4, 6), d = da.substring(6, 8);
  return lang === 'pt' ? `${d}/${m}/${y}` : `${y}-${m}-${d}`;
}

/** "093015.123" → "09:30". */
export function formatTime(tm: string | undefined): string {
  if (!tm || tm.length < 4) return tm ?? '';
  const clean = tm.replace(/:/g, '');
  return `${clean.substring(0, 2)}:${clean.substring(2, 4)}`;
}

/** "046Y" → "46 anos" / "46 y". */
export function formatAge(as: string | undefined, lang: Lang): string {
  if (!as) return '';
  const m = /^(\d{1,3})([DWMY])$/.exec(as.trim());
  if (!m) return as;
  const n = parseInt(m[1], 10);
  const units = lang === 'pt' ? { D: 'd', W: 'sem', M: 'm', Y: 'anos' } : { D: 'd', W: 'w', M: 'mo', Y: 'y' };
  return `${n} ${units[m[2] as 'D' | 'W' | 'M' | 'Y']}`;
}

export const MODALITY_NAMES: Record<string, { pt: string; en: string }> = {
  CT: { pt: 'Tomografia', en: 'CT' },
  MR: { pt: 'Ressonância', en: 'MRI' },
  CR: { pt: 'Radiografia', en: 'Radiography' },
  DX: { pt: 'Radiografia digital', en: 'Digital X-ray' },
  DR: { pt: 'Radiografia digital', en: 'Digital X-ray' },
  MG: { pt: 'Mamografia', en: 'Mammography' },
  US: { pt: 'Ultrassom', en: 'Ultrasound' },
  PT: { pt: 'PET', en: 'PET' },
  NM: { pt: 'Medicina nuclear', en: 'Nuclear medicine' },
  XA: { pt: 'Angiografia', en: 'Angiography' },
  RF: { pt: 'Fluoroscopia', en: 'Fluoroscopy' },
  OT: { pt: 'Outro', en: 'Other' },
  SC: { pt: 'Captura secundária', en: 'Secondary capture' },
};

export function modalityName(mod: string, lang: Lang): string {
  return MODALITY_NAMES[mod]?.[lang] ?? mod;
}
