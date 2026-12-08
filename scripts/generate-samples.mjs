#!/usr/bin/env node
/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Gera exames DICOM SINTÉTICOS (fantomas matemáticos, sem dados de pessoas)
 * para desenvolvimento e testes:
 *   - CT: série axial de 40 cortes, 256x256, 16 bits com sinal, HU
 *   - CR: radiografia 512x512, MONOCHROME1
 *   - US: cine multiframe RGB, 12 quadros
 *   - DICOMDIR referenciando todos os arquivos
 *
 * Uso: node scripts/generate-samples.mjs <pasta-destino>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const out = path.resolve(process.argv[2] ?? 'samples');
mkdirSync(out, { recursive: true });

const LONG_VR = new Set(['OB', 'OW', 'OF', 'SQ', 'UT', 'UN', 'UC', 'UR']);
const EXPLICIT_LE = '1.2.840.10008.1.2.1';
let uidCounter = 0;
const uid = (kind) => `2.25.${(BigInt(Date.now()) * 1000n + BigInt(++uidCounter)).toString()}${kind}`;

function tagBytes(tag) {
  const b = Buffer.alloc(4);
  b.writeUInt16LE(tag >>> 16, 0);
  b.writeUInt16LE(tag & 0xffff, 2);
  return b;
}

function encodeValue(vr, value) {
  if (Buffer.isBuffer(value)) return value;
  if (vr === 'US') {
    const vals = [].concat(value);
    const b = Buffer.alloc(2 * vals.length);
    vals.forEach((v, i) => b.writeUInt16LE(v, i * 2));
    return b;
  }
  if (vr === 'UL') {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(value, 0);
    return b;
  }
  let s = Buffer.from(String(value), 'utf8');
  if (s.length % 2) s = Buffer.concat([s, Buffer.from(vr === 'UI' ? [0] : [0x20])]);
  return s;
}

function element(tag, vr, value) {
  const v = encodeValue(vr, value);
  const header = [tagBytes(tag), Buffer.from(vr, 'ascii')];
  if (LONG_VR.has(vr)) {
    const len = Buffer.alloc(6);
    len.writeUInt32LE(v.length, 2);
    header.push(len);
  } else {
    const len = Buffer.alloc(2);
    len.writeUInt16LE(v.length, 0);
    header.push(len);
  }
  return Buffer.concat([...header, v]);
}

/** Sequência com comprimento definido (itens com comprimento definido). */
function sequence(tag, items) {
  const encodedItems = items.map((itemElements) => {
    const body = Buffer.concat(itemElements);
    const h = Buffer.alloc(8);
    h.writeUInt16LE(0xfffe, 0);
    h.writeUInt16LE(0xe000, 2);
    h.writeUInt32LE(body.length, 4);
    return Buffer.concat([h, body]);
  });
  return element(tag, 'SQ', Buffer.concat(encodedItems));
}

function part10(sopClass, sopInstance, elements) {
  const meta = Buffer.concat([
    element(0x00020001, 'OB', Buffer.from([0, 1])),
    element(0x00020002, 'UI', sopClass),
    element(0x00020003, 'UI', sopInstance),
    element(0x00020010, 'UI', EXPLICIT_LE),
    element(0x00020012, 'UI', '2.25.1234567890'),
    element(0x00020013, 'SH', 'LYRIA_SAMPLES'),
  ]);
  const groupLength = element(0x00020000, 'UL', meta.length);
  const sorted = [...elements].sort((a, b) => a.tag - b.tag || 0);
  return Buffer.concat([Buffer.alloc(128), Buffer.from('DICM'), groupLength, meta, ...sorted.map((e) => e.buf)]);
}

const E = (tag, vr, value) => ({ tag, buf: element(tag, vr, value) });

const patient = [
  E(0x00080005, 'CS', 'ISO_IR 192'),
  E(0x00100010, 'PN', 'SINTÉTICO^JOÃO DA SILVA'),
  E(0x00100020, 'LO', 'LYRIA-0001'),
  E(0x00100030, 'DA', '19800115'),
  E(0x00100040, 'CS', 'M'),
  E(0x00101010, 'AS', '046Y'),
];
const study = (studyUid, desc, date) => [
  E(0x0020000d, 'UI', studyUid),
  E(0x00080020, 'DA', date),
  E(0x00080030, 'TM', '093000'),
  E(0x00081030, 'LO', desc),
  E(0x00080080, 'LO', 'Hospital Exemplo (dados sintéticos)'),
  E(0x00200010, 'SH', '1'),
  E(0x00080050, 'SH', 'ACC123'),
];

const files = [];
function save(rel, buf, record) {
  const full = path.join(out, rel);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, buf);
  files.push({ rel, ...record });
}

// ---------------------------------------------------------------- CT
{
  const studyUid = uid('1');
  const seriesUid = uid('2');
  const N = 40, R = 256, C = 256, spacing = 0.8, thick = 2.5;
  for (let z = 0; z < N; z++) {
    const px = Buffer.alloc(R * C * 2);
    const zc = (z - N / 2) / (N / 2);
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        const dx = (x - C / 2) / (C / 2), dy = (y - R / 2) / (R / 2);
        let hu = -1000; // ar
        const body = dx * dx / 0.8 + dy * dy / 0.6;
        if (body < 1) hu = 40; // tecido mole
        if (body < 1 && body > 0.85) hu = 700 + 300 * Math.sin(x / 7); // "osso" periférico
        const lungL = ((dx + 0.35) ** 2) / 0.06 + (dy ** 2) / 0.25;
        const lungR = ((dx - 0.35) ** 2) / 0.06 + (dy ** 2) / 0.25;
        if ((lungL < 1 || lungR < 1) && Math.abs(zc) < 0.8) hu = -850;
        const lesion = (dx - 0.1 - zc * 0.1) ** 2 + (dy + 0.2) ** 2;
        if (lesion < 0.004) hu = 60 + 20 * Math.cos(z);
        px.writeInt16LE(Math.round(hu + 1024), (y * C + x) * 2); // armazenado = HU + 1024
      }
    }
    const sop = uid(`3${z}`);
    const elements = [
      ...patient, ...study(studyUid, 'TC TÓRAX (FANTOMA)', '20260310'),
      E(0x00080016, 'UI', '1.2.840.10008.5.1.4.1.1.2'),
      E(0x00080018, 'UI', sop),
      E(0x00080060, 'CS', 'CT'),
      E(0x0008103e, 'LO', 'Axial 2.5mm'),
      E(0x0020000e, 'UI', seriesUid),
      E(0x00200011, 'IS', '2'),
      E(0x00200013, 'IS', String(z + 1)),
      E(0x00200032, 'DS', `-102.4\\-102.4\\${(z * thick).toFixed(1)}`),
      E(0x00200037, 'DS', '1\\0\\0\\0\\1\\0'),
      E(0x00201041, 'DS', (z * thick).toFixed(1)),
      E(0x00180050, 'DS', String(thick)),
      E(0x00280002, 'US', 1),
      E(0x00280004, 'CS', 'MONOCHROME2'),
      E(0x00280010, 'US', R),
      E(0x00280011, 'US', C),
      E(0x00280030, 'DS', `${spacing}\\${spacing}`),
      E(0x00280100, 'US', 16),
      E(0x00280101, 'US', 16),
      E(0x00280102, 'US', 15),
      E(0x00280103, 'US', 0),
      E(0x00281050, 'DS', '40'),
      E(0x00281051, 'DS', '400'),
      E(0x00281052, 'DS', '-1024'),
      E(0x00281053, 'DS', '1'),
      E(0x7fe00010, 'OW', px),
    ];
    // Nomes "embaralhados" para testar a ordenação por posição/instância.
    save(`CT/IM${String((z * 7) % N).padStart(4, '0')}`, part10('1.2.840.10008.5.1.4.1.1.2', sop, elements), { type: 'CT', studyUid, seriesUid, sop, sopClass: '1.2.840.10008.5.1.4.1.1.2', order: z });
  }
}

// ---------------------------------------------------------------- CR
{
  const studyUid = uid('4');
  const seriesUid = uid('5');
  const R = 512, C = 512;
  const px = Buffer.alloc(R * C * 2);
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < C; x++) {
      const dx = (x - C / 2) / C, dy = (y - R / 2) / R;
      let v = 3500; // MONOCHROME1: valores altos = escuro (fundo)
      if (Math.abs(dx) < 0.32 && Math.abs(dy) < 0.42) v = 2200;
      for (let k = -4; k <= 4; k++) if (Math.abs(dy - k * 0.08 - 0.05 * Math.sin(dx * 9)) < 0.012 && Math.abs(dx) < 0.3) v = 900; // "costelas"
      if (Math.abs(dx) < 0.025 && Math.abs(dy) < 0.42) v = 700; // "coluna"
      px.writeUInt16LE(v, (y * C + x) * 2);
    }
  }
  const sop = uid('6');
  const elements = [
    ...patient, ...study(studyUid, 'RX TÓRAX PA (FANTOMA)', '20250722'),
    E(0x00080016, 'UI', '1.2.840.10008.5.1.4.1.1.1'),
    E(0x00080018, 'UI', sop),
    E(0x00080060, 'CS', 'CR'),
    E(0x0008103e, 'LO', 'PA'),
    E(0x0020000e, 'UI', seriesUid),
    E(0x00200011, 'IS', '1'),
    E(0x00200013, 'IS', '1'),
    E(0x00280002, 'US', 1),
    E(0x00280004, 'CS', 'MONOCHROME1'),
    E(0x00280010, 'US', R),
    E(0x00280011, 'US', C),
    E(0x00181164, 'DS', '0.7\\0.7'),
    E(0x00280100, 'US', 16),
    E(0x00280101, 'US', 12),
    E(0x00280102, 'US', 11),
    E(0x00280103, 'US', 0),
    E(0x00281050, 'DS', '2000'),
    E(0x00281051, 'DS', '3500'),
    E(0x7fe00010, 'OW', px),
  ];
  save('CR/RX0001.dcm', part10('1.2.840.10008.5.1.4.1.1.1', sop, elements), { type: 'CR', studyUid, seriesUid, sop, sopClass: '1.2.840.10008.5.1.4.1.1.1' });
}

// ---------------------------------------------------------------- US (multiframe RGB)
{
  const studyUid = uid('7');
  const seriesUid = uid('8');
  const R = 240, C = 320, F = 12;
  const frameSize = R * C * 3;
  const px = Buffer.alloc(frameSize * F);
  for (let f = 0; f < F; f++) {
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        const dx = x - C / 2, dy = y;
        const ang = Math.atan2(dx, dy), r = Math.hypot(dx, dy);
        let g = 0;
        if (Math.abs(ang) < 0.6 && r < R - 5) {
          g = 40 + 60 * Math.abs(Math.sin(r / 6 + x / 13)) * Math.random();
          const cy = 120 + 15 * Math.sin((f / F) * 2 * Math.PI);
          if (Math.hypot(dx, y - cy) < 35) g = 10; // "vaso" pulsando
        }
        const o = f * frameSize + (y * C + x) * 3;
        px[o] = g; px[o + 1] = g; px[o + 2] = g;
        if (Math.hypot(dx, y - 120) < 20 && f % 4 < 2) { px[o] = 200; px[o + 1] = 30; px[o + 2] = 30; } // "Doppler"
      }
    }
  }
  const sop = uid('9');
  const elements = [
    ...patient, ...study(studyUid, 'US DOPPLER (FANTOMA)', '20261101'),
    E(0x00080016, 'UI', '1.2.840.10008.5.1.4.1.1.3.1'),
    E(0x00080018, 'UI', sop),
    E(0x00080060, 'CS', 'US'),
    E(0x0008103e, 'LO', 'Cine'),
    E(0x0020000e, 'UI', seriesUid),
    E(0x00200011, 'IS', '1'),
    E(0x00200013, 'IS', '1'),
    E(0x00280002, 'US', 3),
    E(0x00280004, 'CS', 'RGB'),
    E(0x00280006, 'US', 0),
    E(0x00280008, 'IS', String(F)),
    E(0x00280009, 'AT', Buffer.from([0x18, 0x00, 0x63, 0x10])),
    E(0x00181063, 'DS', '66.6'),
    E(0x00280010, 'US', R),
    E(0x00280011, 'US', C),
    E(0x00280100, 'US', 8),
    E(0x00280101, 'US', 8),
    E(0x00280102, 'US', 7),
    E(0x00280103, 'US', 0),
    E(0x7fe00010, 'OB', px),
  ];
  save('US/CINE0001', part10('1.2.840.10008.5.1.4.1.1.3.1', sop, elements), { type: 'US', studyUid, seriesUid, sop, sopClass: '1.2.840.10008.5.1.4.1.1.3.1' });
}

// ---------------------------------------------------------------- DICOMDIR (simplificado)
{
  const byStudy = new Map();
  for (const f of files) {
    if (!byStudy.has(f.studyUid)) byStudy.set(f.studyUid, new Map());
    const series = byStudy.get(f.studyUid);
    if (!series.has(f.seriesUid)) series.set(f.seriesUid, []);
    series.get(f.seriesUid).push(f);
  }
  const rec = (type, extra) => [element(0x00041400, 'UL', 0), element(0x00041410, 'US', 0xffff), element(0x00041420, 'UL', 0), element(0x00041430, 'CS', type), ...extra];
  const items = [rec('PATIENT', [element(0x00100010, 'PN', 'SINTÉTICO^JOÃO DA SILVA'), element(0x00100020, 'LO', 'LYRIA-0001')])];
  for (const [studyUid, series] of byStudy) {
    items.push(rec('STUDY', [element(0x0020000d, 'UI', studyUid)]));
    for (const [seriesUid, list] of series) {
      items.push(rec('SERIES', [element(0x0020000e, 'UI', seriesUid), element(0x00080060, 'CS', list[0].type)]));
      for (const f of list) {
        items.push(rec('IMAGE', [
          element(0x00041500, 'CS', f.rel.split('/').join('\\')),
          element(0x00041510, 'UI', f.sopClass),
          element(0x00041511, 'UI', f.sop),
          element(0x00041512, 'UI', EXPLICIT_LE),
        ]));
      }
    }
  }
  const elements = [
    { tag: 0x00041130, buf: element(0x00041130, 'CS', 'LYRIA') },
    { tag: 0x00041220, buf: sequence(0x00041220, items) },
  ];
  const sop = uid('0');
  writeFileSync(path.join(out, 'DICOMDIR'), part10('1.2.840.10008.1.3.10', sop, elements));
}

// Manifesto usado pelo modo demonstração do visualizador (CT ordenado por instância).
const manifest = { CT: [], CR: [], US: [] };
for (const f of files) {
  if (f.type === 'US') for (let i = 1; i <= 12; i++) manifest.US.push({ url: f.rel, frame: i });
  else manifest[f.type].push({ url: f.rel, order: f.order ?? 0 });
}
manifest.CT.sort((a, b) => a.order - b.order);
writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest));
console.log(`Gerados ${files.length} arquivos DICOM + DICOMDIR em ${out}`);
