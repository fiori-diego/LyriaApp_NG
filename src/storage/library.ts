/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Biblioteca local de exames.
 *
 * Os arquivos escolhidos pelo usuário (pasta inteira, arquivos soltos, .zip,
 * mídia com DICOMDIR) são COPIADOS para a área privada do app, de onde o
 * visualizador os lê por file://. Nada sai do aparelho.
 */
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import { unzip } from 'react-native-zip-archive';
import { extractInstance, isPart10, parseHeader } from '../dicom/parse';
import { matchReferenced, referencedFiles } from '../dicom/dicomdir';
import type { InstanceInfo } from '../dicom/types';

export interface ImportProgress {
  phase: 'copy' | 'unzip' | 'index';
  done: number;
  total?: number;
  current?: string;
}

export interface ImportResult {
  added: number;
  skipped: number;
  importId?: string;
}

type OnProgress = (p: ImportProgress) => void;

interface IndexFile {
  version: 1;
  instances: InstanceInfo[];
}

export const libraryDir = () => new Directory(Paths.document, 'library');
const indexFile = () => new File(libraryDir(), 'index.json');

function ensureDir(d: Directory): Directory {
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

/** Nome seguro para o sistema de arquivos e para URLs file:// (sem espaços/acentos). */
function safeName(name: string): string {
  const cleaned = name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]/g, '_');
  return cleaned.length ? cleaned : 'arquivo';
}

function nativePath(uri: string): string {
  return decodeURIComponent(uri.replace(/^file:\/\//, ''));
}

const isZip = (name: string) => /\.zip$/i.test(name);
const isDicomdir = (name: string) => /^dicomdir$/i.test(name);

// ---------------------------------------------------------------------------
// Índice persistente

export async function loadIndex(): Promise<InstanceInfo[]> {
  const f = indexFile();
  if (!f.exists) return [];
  try {
    const data = JSON.parse(await f.text()) as IndexFile;
    return data.instances ?? [];
  } catch {
    return [];
  }
}

async function saveIndex(instances: InstanceInfo[]): Promise<void> {
  ensureDir(libraryDir());
  const data: IndexFile = { version: 1, instances };
  indexFile().write(JSON.stringify(data));
}

export function imageUri(inst: Pick<InstanceInfo, 'path'>): string {
  return new File(libraryDir(), ...inst.path.split('/')).uri;
}

// ---------------------------------------------------------------------------
// Leitura de cabeçalho

async function readHeader(file: File, relPath: string): Promise<InstanceInfo | null> {
  const size = file.size ?? 0;
  if (size < 132) return null;
  const handle = file.open();
  try {
    let bytes = await handle.readBytes(Math.min(size, 64 * 1024));
    if (!isPart10(bytes)) return null;
    for (const limit of [64 * 1024, 1024 * 1024, size]) {
      if (limit > bytes.length) {
        handle.offset = 0;
        bytes = await handle.readBytes(Math.min(size, limit));
      }
      try {
        return extractInstance(parseHeader(bytes), relPath);
      } catch {
        if (bytes.length >= size) return null; // arquivo corrompido ou não suportado
      }
    }
    return null;
  } finally {
    handle.close();
  }
}

/** Lê a lista completa de tags de um arquivo (tela de metadados). */
export async function readFullHeader(inst: Pick<InstanceInfo, 'path'>) {
  const file = new File(libraryDir(), ...inst.path.split('/'));
  const bytes = await file.bytes();
  return parseHeader(bytes, true);
}

// ---------------------------------------------------------------------------
// Cópia (SAF → área do app)

function listRecursive(dir: Directory, prefix = ''): string[] {
  const out: string[] = [];
  for (const entry of dir.list()) {
    if (entry instanceof Directory) out.push(...listRecursive(entry, `${prefix}${entry.name}/`));
    else out.push(`${prefix}${entry.name}`);
  }
  return out;
}

/**
 * Reconhece .zip pelo conteúdo (assinatura "PK\x03\x04"): arquivos escolhidos
 * pelo seletor do Android muitas vezes chegam sem a extensão no nome.
 */
async function hasZipSignature(file: File): Promise<boolean> {
  if ((file.size ?? 0) < 4) return false;
  const handle = file.open();
  try {
    const b = await handle.readBytes(4);
    return b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
  } finally {
    handle.close();
  }
}

/** Arquivo de destino que não sobrescreve outro já copiado com o mesmo nome. */
function uniqueFile(dir: Directory, name: string): File {
  let f = new File(dir, name);
  for (let i = 1; f.exists; i++) f = new File(dir, `${i}_${name}`);
  return f;
}

async function copyFile(src: File, destDir: Directory, onProgress: OnProgress, counter: { n: number }): Promise<void> {
  const dest = uniqueFile(destDir, safeName(src.name));
  await src.copy(dest);
  if (isZip(src.name) || (await hasZipSignature(dest))) {
    onProgress({ phase: 'unzip', done: counter.n, current: src.name });
    const target = ensureDir(new Directory(destDir, `${dest.name}_conteudo`));
    await unzip(nativePath(dest.uri), nativePath(target.uri));
    dest.delete();
  }
  counter.n++;
  onProgress({ phase: 'copy', done: counter.n, current: src.name });
}

/**
 * Copia uma pasta recursivamente. Se a pasta tem DICOMDIR, copia apenas os
 * arquivos referenciados por ele (CDs costumam trazer visualizadores e outros
 * arquivos desnecessários).
 */
async function copyTree(src: Directory, dest: Directory, onProgress: OnProgress, counter: { n: number }, filter?: Set<string>, rel = ''): Promise<void> {
  ensureDir(dest);
  const entries = src.list();
  if (!filter) {
    const dicomdir = entries.find((e): e is File => e instanceof File && isDicomdir(e.name));
    if (dicomdir) {
      try {
        const refs = referencedFiles(await dicomdir.bytes());
        if (refs.length) {
          filter = new Set(refs.map((r) => r.toLowerCase().replace(/;1$/, '')));
          rel = '';
        }
      } catch {
        // DICOMDIR inválido: copia tudo e deixa a indexação decidir.
      }
    }
  }
  for (const entry of entries) {
    const childRel = `${rel}${entry.name}`;
    if (entry instanceof Directory) {
      if (filter && ![...filter].some((f) => f.startsWith(`${childRel.toLowerCase()}/`))) continue;
      await copyTree(entry, new Directory(dest, safeName(entry.name)), onProgress, counter, filter, `${childRel}/`);
    } else {
      if (filter && !filter.has(childRel.toLowerCase().replace(/;1$/, '')) && !isZip(entry.name)) continue;
      if (isDicomdir(entry.name)) continue;
      await copyFile(entry, dest, onProgress, counter);
    }
  }
}

// ---------------------------------------------------------------------------
// Indexação

async function indexDirectory(root: Directory, rootRel: string, onProgress: OnProgress): Promise<{ instances: InstanceInfo[]; skipped: number }> {
  const all = listRecursive(root);
  let candidates = all;
  // DICOMDIR dentro de .zip: usa-o para filtrar.
  const dicomdirs = all.filter((p) => isDicomdir(p.split('/').pop() ?? ''));
  if (dicomdirs.length) {
    const picked = new Set<string>();
    for (const dd of dicomdirs) {
      const base = dd.includes('/') ? dd.substring(0, dd.lastIndexOf('/') + 1) : '';
      try {
        const refs = referencedFiles(await new File(root, ...dd.split('/')).bytes()).map((r) => base + r);
        matchReferenced(refs, all).forEach((p) => picked.add(p));
      } catch {
        /* ignora */
      }
    }
    // Arquivos fora de qualquer DICOMDIR continuam candidatos.
    const covered = dicomdirs.map((dd) => (dd.includes('/') ? dd.substring(0, dd.lastIndexOf('/') + 1) : ''));
    candidates = all.filter((p) => picked.has(p) || !covered.some((c) => p.startsWith(c)));
  }
  candidates = candidates.filter((p) => !isDicomdir(p.split('/').pop() ?? ''));

  const instances: InstanceInfo[] = [];
  let skipped = 0;
  for (let i = 0; i < candidates.length; i++) {
    const rel = candidates[i];
    onProgress({ phase: 'index', done: i, total: candidates.length, current: rel });
    try {
      const inst = await readHeader(new File(root, ...rel.split('/')), `${rootRel}/${rel}`);
      if (inst) instances.push(inst);
      else skipped++;
    } catch {
      skipped++;
    }
  }
  // Remove o que não é imagem DICOM (economiza espaço).
  const keep = new Set(instances.map((i) => i.path));
  for (const rel of all) {
    if (!keep.has(`${rootRel}/${rel}`)) {
      try {
        new File(root, ...rel.split('/')).delete();
      } catch {
        /* ignora */
      }
    }
  }
  return { instances, skipped };
}

async function finishImport(dest: Directory, importId: string, onProgress: OnProgress): Promise<ImportResult> {
  const { instances, skipped } = await indexDirectory(dest, importId, onProgress);
  if (!instances.length) {
    dest.delete();
    return { added: 0, skipped };
  }
  const existing = await loadIndex();
  const known = new Set(existing.map((i) => i.sopInstanceUid));
  const fresh = instances.filter((i) => !known.has(i.sopInstanceUid));
  await saveIndex([...existing, ...fresh]);
  // Duplicatas já importadas antes: apaga a cópia nova.
  for (const dup of instances.filter((i) => known.has(i.sopInstanceUid))) {
    try {
      new File(libraryDir(), ...dup.path.split('/')).delete();
    } catch {
      /* ignora */
    }
  }
  return { added: fresh.length, skipped: skipped + (instances.length - fresh.length), importId };
}

function newImportDir(): { dir: Directory; id: string } {
  const id = `imp_${Date.now()}`;
  return { dir: ensureDir(new Directory(ensureDir(libraryDir()), id)), id };
}

/** Usuário escolhe uma pasta inteira (cartão SD, pendrive, Downloads, CD copiado...). */
export async function importFolder(onProgress: OnProgress): Promise<ImportResult | null> {
  let picked: Directory;
  try {
    picked = await Directory.pickDirectoryAsync();
  } catch {
    return null; // cancelado
  }
  if (!picked) return null;
  const { dir, id } = newImportDir();
  try {
    await copyTree(picked, dir, onProgress, { n: 0 });
    return await finishImport(dir, id, onProgress);
  } catch (e) {
    if (dir.exists) dir.delete();
    throw e;
  }
}

/** Usuário escolhe um ou mais arquivos (.dcm, sem extensão, ou .zip). */
export async function importFiles(onProgress: OnProgress): Promise<ImportResult | null> {
  const res = await File.pickFileAsync({ multipleFiles: true, mimeTypes: ['*/*'] });
  if (res.canceled || !res.result?.length) return null;
  const { dir, id } = newImportDir();
  try {
    const counter = { n: 0 };
    for (const f of res.result) await copyFile(f, dir, onProgress, counter);
    return await finishImport(dir, id, onProgress);
  } catch (e) {
    if (dir.exists) dir.delete();
    throw e;
  }
}

/**
 * Exame embutido no APK (build pessoal, ver metro.config.js): importa uma
 * única vez, na primeira abertura. A marca fica fora da biblioteca para que
 * "Apagar tudo" ou excluir o estudo não o traga de volta.
 */
export async function importEmbedded(assetModule: number | null, onProgress: OnProgress): Promise<ImportResult | null> {
  if (assetModule == null) return null;
  const marker = new File(Paths.document, 'embedded-imported');
  if (marker.exists) return null;
  const asset = await Asset.fromModule(assetModule).downloadAsync();
  if (!asset.localUri) return null;
  const { dir, id } = newImportDir();
  try {
    await copyFile(new File(asset.localUri), dir, onProgress, { n: 0 });
    const res = await finishImport(dir, id, onProgress);
    marker.write('1');
    return res;
  } catch (e) {
    if (dir.exists) dir.delete();
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Remoção

export async function removeInstances(predicate: (i: InstanceInfo) => boolean): Promise<InstanceInfo[]> {
  const all = await loadIndex();
  const keep: InstanceInfo[] = [];
  for (const inst of all) {
    if (predicate(inst)) {
      try {
        new File(libraryDir(), ...inst.path.split('/')).delete();
      } catch {
        /* ignora */
      }
    } else keep.push(inst);
  }
  await saveIndex(keep);
  return keep;
}

export async function clearLibrary(): Promise<void> {
  const d = libraryDir();
  if (d.exists) d.delete();
}

export function librarySizeBytes(): number {
  const d = libraryDir();
  return d.exists ? (d.size ?? 0) : 0;
}
