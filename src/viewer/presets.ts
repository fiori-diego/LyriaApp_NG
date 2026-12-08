/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Janelas (largura/centro) pré-definidas por modalidade.
 */
import type { Lang } from '../../shared/protocol';

export interface Preset {
  id: string;
  label: Record<Lang, string>;
  ww: number;
  wl: number;
}

const CT: Preset[] = [
  { id: 'soft', label: { pt: 'Partes moles', en: 'Soft tissue' }, ww: 400, wl: 40 },
  { id: 'lung', label: { pt: 'Pulmão', en: 'Lung' }, ww: 1500, wl: -600 },
  { id: 'medi', label: { pt: 'Mediastino', en: 'Mediastinum' }, ww: 350, wl: 50 },
  { id: 'abd', label: { pt: 'Abdome', en: 'Abdomen' }, ww: 400, wl: 50 },
  { id: 'liver', label: { pt: 'Fígado', en: 'Liver' }, ww: 150, wl: 90 },
  { id: 'bone', label: { pt: 'Osso', en: 'Bone' }, ww: 2500, wl: 480 },
  { id: 'brain', label: { pt: 'Cérebro', en: 'Brain' }, ww: 80, wl: 40 },
  { id: 'subdural', label: { pt: 'Subdural', en: 'Subdural' }, ww: 200, wl: 75 },
  { id: 'stroke', label: { pt: 'AVC', en: 'Stroke' }, ww: 40, wl: 40 },
];

const PT: Preset[] = [
  { id: 'suv5', label: { pt: 'SUV 0–5', en: 'SUV 0–5' }, ww: 5, wl: 2.5 },
  { id: 'suv10', label: { pt: 'SUV 0–10', en: 'SUV 0–10' }, ww: 10, wl: 5 },
  { id: 'suv20', label: { pt: 'SUV 0–20', en: 'SUV 0–20' }, ww: 20, wl: 10 },
];

export function presetsFor(modality: string): Preset[] {
  if (modality === 'CT') return CT;
  if (modality === 'PT') return PT;
  return [];
}
