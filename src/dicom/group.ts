/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Organização hospitalar: Paciente → Estudo → Série → Imagens ordenadas.
 */
import type { InstanceInfo, Patient, Series, Study } from './types';

const naturalCompare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

function sliceNormal(iop: NonNullable<InstanceInfo['imageOrientation']>): [number, number, number] {
  const [rx, ry, rz, cx, cy, cz] = iop;
  return [ry * cz - rz * cy, rz * cx - rx * cz, rx * cy - ry * cx];
}

/**
 * Ordena as imagens de uma série:
 *   1. pela posição espacial ao longo da normal do corte (TC/RM/PET), quando
 *      todas têm ImagePosition/ImageOrientation;
 *   2. senão, pelo InstanceNumber;
 *   3. por fim, pelo nome do arquivo.
 */
export function sortInstances(instances: InstanceInfo[]): InstanceInfo[] {
  const list = [...instances];
  const geo = list.every((i) => i.imagePosition && i.imageOrientation) && list.length > 1;
  if (geo) {
    const n = sliceNormal(list[0].imageOrientation!);
    const dist = (i: InstanceInfo) => i.imagePosition![0] * n[0] + i.imagePosition![1] * n[1] + i.imagePosition![2] * n[2];
    const distinct = new Set(list.map((i) => dist(i).toFixed(3)));
    if (distinct.size === list.length) {
      // Ordem do "topo" para a "base" (convenção usual de leitura: z decrescente).
      return list.sort((a, b) => dist(b) - dist(a));
    }
  }
  return list.sort((a, b) => {
    const an = a.instanceNumber ?? Number.MAX_SAFE_INTEGER;
    const bn = b.instanceNumber ?? Number.MAX_SAFE_INTEGER;
    if (an !== bn) return an - bn;
    return naturalCompare(a.path, b.path);
  });
}

export function buildTree(instances: InstanceInfo[]): Patient[] {
  // Remove duplicatas (mesmo SOPInstanceUID importado duas vezes).
  const unique = new Map<string, InstanceInfo>();
  for (const i of instances) if (!unique.has(i.sopInstanceUid)) unique.set(i.sopInstanceUid, i);

  const patients = new Map<string, Patient>();
  const studies = new Map<string, Study>();
  const series = new Map<string, Series>();

  for (const inst of unique.values()) {
    const pKey = `${inst.patientId}|${inst.patientName}`;
    let p = patients.get(pKey);
    if (!p) {
      p = { key: pKey, patientName: inst.patientName, patientId: inst.patientId, birthDate: inst.birthDate, sex: inst.sex, age: inst.age, studies: [] };
      patients.set(pKey, p);
    }
    let st = studies.get(inst.studyInstanceUid);
    if (!st) {
      st = {
        studyInstanceUid: inst.studyInstanceUid,
        studyDate: inst.studyDate,
        studyTime: inst.studyTime,
        studyDescription: inst.studyDescription,
        accessionNumber: inst.accessionNumber,
        institutionName: inst.institutionName,
        modalities: [],
        series: [],
      };
      studies.set(inst.studyInstanceUid, st);
      p.studies.push(st);
    }
    let se = series.get(inst.seriesInstanceUid);
    if (!se) {
      se = {
        seriesInstanceUid: inst.seriesInstanceUid,
        seriesNumber: inst.seriesNumber,
        seriesDescription: inst.seriesDescription,
        modality: inst.modality,
        bodyPart: inst.bodyPart,
        instances: [],
        imageCount: 0,
      };
      series.set(inst.seriesInstanceUid, se);
      st.series.push(se);
    }
    se.instances.push(inst);
    se.imageCount += inst.numberOfFrames;
    if (!st.modalities.includes(inst.modality)) st.modalities.push(inst.modality);
  }

  for (const se of series.values()) se.instances = sortInstances(se.instances);
  for (const st of studies.values()) {
    st.series.sort((a, b) => (a.seriesNumber ?? 1e9) - (b.seriesNumber ?? 1e9) || naturalCompare(a.seriesDescription ?? '', b.seriesDescription ?? ''));
  }
  const result = [...patients.values()];
  for (const p of result) {
    // Estudos mais recentes primeiro.
    p.studies.sort((a, b) => `${b.studyDate ?? ''}${b.studyTime ?? ''}`.localeCompare(`${a.studyDate ?? ''}${a.studyTime ?? ''}`));
  }
  return result.sort((a, b) => naturalCompare(a.patientName, b.patientName));
}

/** Lista de imagens (arquivo + quadro) para o visualizador. */
export function seriesImages(s: Series): { path: string; frame?: number }[] {
  const out: { path: string; frame?: number }[] = [];
  for (const inst of s.instances) {
    if (inst.numberOfFrames > 1) for (let f = 1; f <= inst.numberOfFrames; f++) out.push({ path: inst.path, frame: f });
    else out.push({ path: inst.path });
  }
  return out;
}
