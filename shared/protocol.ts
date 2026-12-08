/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Protocolo de mensagens entre o app React Native e o motor de visualização
 * (WebView + Cornerstone3D). Este arquivo é compartilhado pelos dois lados.
 */

export type Lang = 'pt' | 'en';

export type ToolName =
  | 'WindowLevel'
  | 'Pan'
  | 'Zoom'
  | 'StackScroll'
  | 'Length'
  | 'Angle'
  | 'CobbAngle'
  | 'EllipticalROI'
  | 'RectangleROI'
  | 'Probe';

/** Informações textuais exibidas nos cantos da imagem (opcionais). */
export interface OverlayInfo {
  patientName?: string;
  patientId?: string;
  birthDate?: string;
  sex?: string;
  age?: string;
  institution?: string;
  studyDate?: string;
  studyTime?: string;
  studyDescription?: string;
  seriesNumber?: string;
  seriesDescription?: string;
  modality?: string;
}

export interface SeriesPayload {
  /** URLs (file://, http:// ou blob:) de cada imagem, já ordenadas. */
  images: { url: string; frame?: number }[];
  overlay: OverlayInfo;
  initialIndex?: number;
}

/** Mensagens React Native → visualizador. */
export type ToViewer =
  | { type: 'load'; series: SeriesPayload; showOverlay: boolean; lang: Lang }
  | { type: 'tool'; tool: ToolName }
  | { type: 'voi'; ww: number; wl: number }
  | { type: 'voiDefault' }
  | { type: 'invert' }
  | { type: 'rotate'; degrees: number }
  | { type: 'flip'; axis: 'h' | 'v' }
  | { type: 'reset' }
  | { type: 'filter'; brightness: number; contrast: number }
  | { type: 'index'; index: number }
  | { type: 'cine'; play: boolean; fps: number }
  | { type: 'overlay'; show: boolean }
  | { type: 'clearMeasurements' }
  | { type: 'lang'; lang: Lang };

/** Mensagens visualizador → React Native. */
export type FromViewer =
  | { type: 'ready' }
  | { type: 'loaded'; total: number }
  | { type: 'image'; index: number; total: number }
  | { type: 'voi'; ww: number; wl: number }
  | { type: 'cine'; playing: boolean }
  | { type: 'error'; message: string }
  | { type: 'log'; message: string };
