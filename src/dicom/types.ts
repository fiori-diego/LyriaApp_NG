/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

/** Campos de um arquivo DICOM necessários para organizar e exibir o exame. */
export interface InstanceInfo {
  /** Caminho relativo à pasta da biblioteca (sem file://). */
  path: string;
  sopInstanceUid: string;
  sopClassUid?: string;
  instanceNumber?: number;
  numberOfFrames: number;
  imagePosition?: [number, number, number];
  imageOrientation?: [number, number, number, number, number, number];
  sliceLocation?: number;
  acquisitionNumber?: number;
  rows: number;
  columns: number;

  patientName: string;
  patientId: string;
  birthDate?: string;
  sex?: string;
  age?: string;

  studyInstanceUid: string;
  studyDate?: string;
  studyTime?: string;
  studyDescription?: string;
  accessionNumber?: string;
  institutionName?: string;

  seriesInstanceUid: string;
  seriesNumber?: number;
  seriesDescription?: string;
  modality: string;
  bodyPart?: string;
  transferSyntax?: string;
}

export interface Series {
  seriesInstanceUid: string;
  seriesNumber?: number;
  seriesDescription?: string;
  modality: string;
  bodyPart?: string;
  /** Instâncias já ordenadas para exibição. */
  instances: InstanceInfo[];
  /** Número total de imagens (somando quadros de arquivos multiframe). */
  imageCount: number;
}

export interface Study {
  studyInstanceUid: string;
  studyDate?: string;
  studyTime?: string;
  studyDescription?: string;
  accessionNumber?: string;
  institutionName?: string;
  modalities: string[];
  series: Series[];
}

export interface Patient {
  key: string;
  patientName: string;
  patientId: string;
  birthDate?: string;
  sex?: string;
  age?: string;
  studies: Study[];
}
