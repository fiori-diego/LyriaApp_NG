/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Decodificação de textos DICOM conforme Specific Character Set (0008,0005).
 * Suporta UTF-8 (ISO_IR 192) e Latin-1 (padrão / ISO_IR 100), que cobrem
 * os exames brasileiros e a maioria dos ocidentais.
 */

export function decodeUtf8(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    let cp: number;
    if (b0 < 0x80) cp = b0;
    else if (b0 >= 0xc0 && b0 < 0xe0 && i < bytes.length) cp = ((b0 & 0x1f) << 6) | (bytes[i++] & 0x3f);
    else if (b0 >= 0xe0 && b0 < 0xf0 && i + 1 < bytes.length) {
      cp = ((b0 & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
    } else if (b0 >= 0xf0 && i + 2 < bytes.length) {
      cp = ((b0 & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
    } else cp = 0xfffd;
    out += String.fromCodePoint(cp);
  }
  return out;
}

export function decodeLatin1(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

export function decodeText(bytes: Uint8Array, specificCharacterSet: string | undefined): string {
  const cs = (specificCharacterSet ?? '').toUpperCase();
  const text = cs.includes('ISO_IR 192') ? decodeUtf8(bytes) : decodeLatin1(bytes);
  // Remove preenchimento (espaços/nulos) no fim.
  return text.replace(/[\0\s]+$/, '').replace(/^\s+/, '');
}
