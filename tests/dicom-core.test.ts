/*
 * LyriaApp_NG — SPDX-License-Identifier: GPL-3.0-or-later
 * Testes do núcleo DICOM (sem React Native). Execute: npm test
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseHeader, extractInstance, isPart10, dumpDataSet } from '../src/dicom/parse';
import { referencedFiles, matchReferenced } from '../src/dicom/dicomdir';
import { buildTree, seriesImages } from '../src/dicom/group';
import { formatName, formatDate, formatAge } from '../src/dicom/format';
import type { InstanceInfo } from '../src/dicom/types';

let dir = '';
const walk = (d: string, base = d): string[] =>
  readdirSync(d).flatMap((n: string) => {
    const full = path.join(d, n);
    return statSync(full).isDirectory() ? walk(full, base) : [path.relative(base, full).split(path.sep).join('/')];
  });

before(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'lyria-test-'));
  execFileSync(process.execPath, [path.join(process.cwd(), 'scripts', 'generate-samples.mjs'), dir]);
});

test('lê cabeçalho parcial (64 KB) sem os pixels', () => {
  const bytes = new Uint8Array(readFileSync(path.join(dir, 'CR/RX0001.dcm')));
  assert.ok(isPart10(bytes));
  const ds = parseHeader(bytes.subarray(0, 64 * 1024));
  const inst = extractInstance(ds, 'CR/RX0001.dcm');
  assert.ok(inst);
  if (!inst) return;
  assert.equal(inst.modality, 'CR');
  assert.equal(inst.rows, 512);
  assert.equal(inst.patientName, 'SINTÉTICO^JOÃO DA SILVA');
});

test('DICOMDIR referencia todos os arquivos de imagem', () => {
  const ref = referencedFiles(new Uint8Array(readFileSync(path.join(dir, 'DICOMDIR'))));
  const files = walk(dir).filter((f) => f !== 'DICOMDIR' && f !== 'manifest.json');
  const matched = matchReferenced(ref.map((r) => r.toUpperCase()), files);
  assert.equal(ref.length, 42);
  assert.equal(matched.length, 42);
});

test('DICOMDIR não é tratado como imagem', () => {
  const ds = parseHeader(new Uint8Array(readFileSync(path.join(dir, 'DICOMDIR'))));
  assert.equal(extractInstance(ds, 'DICOMDIR'), null);
});

test('agrupa Paciente → Estudo → Série e ordena os cortes', () => {
  const instances: InstanceInfo[] = [];
  for (const f of walk(dir)) {
    if (f === 'DICOMDIR' || f.endsWith('.json')) continue;
    const inst = extractInstance(parseHeader(new Uint8Array(readFileSync(path.join(dir, f)))), f);
    if (inst) instances.push(inst);
  }
  const tree = buildTree(instances);
  assert.equal(tree.length, 1);
  const [p] = tree;
  assert.equal(p.studies.length, 3);
  assert.deepEqual(p.studies.map((s) => s.modalities[0]), ['US', 'CT', 'CR']); // mais recente primeiro
  const ct = p.studies.find((s) => s.modalities[0] === 'CT')!.series[0];
  assert.equal(ct.imageCount, 40);
  const z = ct.instances.map((i) => i.imagePosition![2]);
  assert.deepEqual(z, [...z].sort((a, b) => b - a), 'cortes ordenados por posição');
  const us = p.studies.find((s) => s.modalities[0] === 'US')!.series[0];
  assert.equal(us.imageCount, 12);
  assert.equal(seriesImages(us).length, 12);
  assert.equal(seriesImages(us)[0].frame, 1);
});

test('lista de tags para a tela de metadados', () => {
  const ds = parseHeader(new Uint8Array(readFileSync(path.join(dir, 'CR/RX0001.dcm'))), false);
  const rows = dumpDataSet(ds);
  const name = rows.find((r) => r.tag === '(0010,0010)');
  assert.equal(name?.name, 'PatientName');
  assert.equal(name?.value, 'SINTÉTICO^JOÃO DA SILVA');
  assert.match(rows.find((r) => r.tag === '(7FE0,0010)')!.value, /bytes/);
});

test('formatação', () => {
  assert.equal(formatName('SILVA^JOAO^CARLOS'), 'JOAO CARLOS SILVA');
  assert.equal(formatDate('20260310', 'pt'), '10/03/2026');
  assert.equal(formatAge('046Y', 'pt'), '46 anos');
});
