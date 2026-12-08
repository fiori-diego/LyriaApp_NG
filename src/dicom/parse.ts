/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Leitura do cabeçalho DICOM (sem os pixels) com dicom-parser.
 */
import * as dicomParser from 'dicom-parser';
import { decodeText } from './charset';
import { tagName } from './dictionary';
import type { InstanceInfo } from './types';

export type DataSet = dicomParser.DataSet;

const PIXEL_DATA = 'x7fe00010';

/** Indica se os bytes começam com o preâmbulo DICOM Part 10 ("DICM" no byte 128). */
export function isPart10(bytes: Uint8Array): boolean {
  return bytes.length >= 132 && bytes[128] === 0x44 && bytes[129] === 0x49 && bytes[130] === 0x43 && bytes[131] === 0x4d;
}

/** Faz o parse do cabeçalho; lança exceção se os bytes não bastarem. */
export function parseHeader(bytes: Uint8Array, untilPixelData = true): DataSet {
  return dicomParser.parseDicom(bytes, untilPixelData ? { untilTag: PIXEL_DATA } : {});
}

function text(ds: DataSet, tag: string): string | undefined {
  const el = ds.elements[tag];
  if (!el || !el.length) return undefined;
  const bytes = ds.byteArray.subarray(el.dataOffset, el.dataOffset + el.length);
  const cs = ds.string('x00080005');
  const value = decodeText(bytes, cs);
  return value.length ? value : undefined;
}

function num(ds: DataSet, tag: string): number | undefined {
  const s = ds.string(tag);
  if (s == null || s === '') return undefined;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : undefined;
}

function nums(ds: DataSet, tag: string, count: number): number[] | undefined {
  const s = ds.string(tag);
  if (!s) return undefined;
  const parts = s.split('\\').map((p) => parseFloat(p));
  return parts.length === count && parts.every(Number.isFinite) ? parts : undefined;
}

/** Extrai os campos de organização. Retorna null se o arquivo não contém imagem. */
export function extractInstance(ds: DataSet, path: string): InstanceInfo | null {
  const rows = ds.uint16('x00280010') ?? 0;
  const columns = ds.uint16('x00280011') ?? 0;
  const sopInstanceUid = ds.string('x00080018');
  // DICOMDIR, laudos estruturados (SR), PDFs encapsulados etc. não têm Rows/Columns.
  if (!rows || !columns || !sopInstanceUid) return null;
  const ipp = nums(ds, 'x00200032', 3);
  const iop = nums(ds, 'x00200037', 6);
  return {
    path,
    sopInstanceUid,
    sopClassUid: ds.string('x00080016'),
    instanceNumber: num(ds, 'x00200013'),
    numberOfFrames: Math.max(1, Math.round(num(ds, 'x00280008') ?? 1)),
    imagePosition: ipp as InstanceInfo['imagePosition'],
    imageOrientation: iop as InstanceInfo['imageOrientation'],
    sliceLocation: num(ds, 'x00201041'),
    acquisitionNumber: num(ds, 'x00200012'),
    rows,
    columns,
    patientName: text(ds, 'x00100010') ?? '',
    patientId: text(ds, 'x00100020') ?? '',
    birthDate: ds.string('x00100030') || undefined,
    sex: ds.string('x00100040') || undefined,
    age: ds.string('x00101010') || undefined,
    studyInstanceUid: ds.string('x0020000d') || `sem-estudo-${path}`,
    studyDate: ds.string('x00080020') || undefined,
    studyTime: ds.string('x00080030') || undefined,
    studyDescription: text(ds, 'x00081030'),
    accessionNumber: text(ds, 'x00080050'),
    institutionName: text(ds, 'x00080080'),
    seriesInstanceUid: ds.string('x0020000e') || `sem-serie-${path}`,
    seriesNumber: num(ds, 'x00200011'),
    seriesDescription: text(ds, 'x0008103e'),
    modality: (ds.string('x00080060') || 'OT').toUpperCase(),
    bodyPart: text(ds, 'x00180015'),
    transferSyntax: ds.string('x00020010') || undefined,
  };
}

// ---------------------------------------------------------------------------
// Listagem completa de tags (tela de metadados)

export interface TagRow {
  tag: string; // "(0010,0010)"
  name: string;
  vr: string;
  value: string;
  depth: number;
}

const BINARY_VR = new Set(['OB', 'OW', 'OF', 'OD', 'OL', 'OV', 'UN']);

function formatTag(t: string): string {
  return `(${t.substring(1, 5).toUpperCase()},${t.substring(5, 9).toUpperCase()})`;
}

function elementValue(ds: DataSet, el: dicomParser.Element, cs: string | undefined): string {
  const vr = el.vr ?? '';
  if (el.tag === PIXEL_DATA || BINARY_VR.has(vr)) return `<${el.length} bytes>`;
  if (vr === 'US') return Array.from({ length: el.length / 2 }, (_, i) => ds.uint16(el.tag, i)).join('\\');
  if (vr === 'SS') return Array.from({ length: el.length / 2 }, (_, i) => ds.int16(el.tag, i)).join('\\');
  if (vr === 'UL') return Array.from({ length: el.length / 4 }, (_, i) => ds.uint32(el.tag, i)).join('\\');
  if (vr === 'SL') return Array.from({ length: el.length / 4 }, (_, i) => ds.int32(el.tag, i)).join('\\');
  if (vr === 'FL') return Array.from({ length: el.length / 4 }, (_, i) => ds.float(el.tag, i)?.toPrecision(6)).join('\\');
  if (vr === 'FD') return Array.from({ length: el.length / 8 }, (_, i) => ds.double(el.tag, i)?.toPrecision(8)).join('\\');
  if (vr === 'AT') {
    const g = ds.uint16(el.tag, 0) ?? 0;
    const e = ds.uint16(el.tag, 1) ?? 0;
    return `(${g.toString(16).padStart(4, '0')},${e.toString(16).padStart(4, '0')})`.toUpperCase();
  }
  if (el.length > 1024) return `<${el.length} bytes>`;
  const bytes = ds.byteArray.subarray(el.dataOffset, el.dataOffset + el.length);
  // Sem VR explícito (sintaxe implícita): mostra como texto se for imprimível.
  const value = decodeText(bytes, cs);
  if (!vr && /[\x00-\x08\x0e-\x1f]/.test(value)) return `<${el.length} bytes>`;
  return value;
}

export function dumpDataSet(ds: DataSet, depth = 0, cs = ds.string('x00080005'), out: TagRow[] = []): TagRow[] {
  const tags = Object.keys(ds.elements).sort();
  for (const t of tags) {
    const el = ds.elements[t];
    const row: TagRow = { tag: formatTag(t), name: tagName(t), vr: el.vr ?? '', value: '', depth };
    if (el.items) {
      row.vr = 'SQ';
      row.value = `${el.items.length} item(s)`;
      out.push(row);
      el.items.forEach((item) => {
        if (item.dataSet) dumpDataSet(item.dataSet, depth + 1, cs, out);
      });
    } else {
      try {
        row.value = elementValue(ds, el, cs);
      } catch {
        row.value = '?';
      }
      out.push(row);
    }
  }
  return out;
}
