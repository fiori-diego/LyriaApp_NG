/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Leitura de DICOMDIR (CDs/DVDs/pendrives de exames).
 * Usamos o DICOMDIR para saber QUAIS arquivos são imagens do exame,
 * ignorando visualizadores para Windows e outros arquivos que costumam
 * acompanhar a mídia.
 */
import * as dicomParser from 'dicom-parser';

/**
 * Retorna os caminhos referenciados (ReferencedFileID), relativos à pasta do
 * DICOMDIR, com "/" como separador.
 */
export function referencedFiles(bytes: Uint8Array): string[] {
  const ds = dicomParser.parseDicom(bytes);
  const seq = ds.elements['x00041220'];
  if (!seq?.items) return [];
  const out: string[] = [];
  for (const item of seq.items) {
    const rec = item.dataSet;
    if (!rec) continue;
    const id = rec.string('x00041500');
    if (!id) continue;
    out.push(
      id
        .split('\\')
        .map((p) => p.trim())
        .filter(Boolean)
        .join('/'),
    );
  }
  return out;
}

/**
 * Casa os caminhos do DICOMDIR com os arquivos existentes, ignorando
 * maiúsculas/minúsculas e o sufixo ";1" de mídias ISO 9660.
 */
export function matchReferenced(referenced: string[], existing: string[]): string[] {
  const norm = (p: string) => p.toLowerCase().replace(/;1$/, '').replace(/\.$/, '');
  const byNorm = new Map(existing.map((p) => [norm(p), p]));
  const out: string[] = [];
  for (const r of referenced) {
    const hit = byNorm.get(norm(r));
    if (hit) out.push(hit);
  }
  return out;
}
