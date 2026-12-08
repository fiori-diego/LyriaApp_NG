/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Carregador de imagens para o esquema "lyria:".
 *
 * O carregador "wadouri" do Cornerstone rejeita respostas XHR com status 0,
 * que é exatamente o que a WebView do Android devolve ao ler file://.
 * Aqui lemos o arquivo com XHR (aceitando status 0), registramos o Part 10
 * no provedor de metadados e delegamos a decodificação ao Cornerstone.
 */
import { registerImageLoader, metaData } from '@cornerstonejs/core';
import dicomImageLoader from '@cornerstonejs/dicom-image-loader';
import { utilities as mdUtilities, Enums as MdEnums } from '@cornerstonejs/metadata';

const NATURALIZED = MdEnums.MetadataModules.NATURALIZED;
const inFlight = new Map<string, Promise<void>>();

export const SCHEME = 'lyria';

export function makeImageId(url: string, frame?: number): string {
  const base = `${SCHEME}:${url}`;
  return frame ? `${base}?frame=${frame}` : base;
}

function baseOf(imageId: string): { base: string; url: string } {
  const withoutScheme = imageId.substring(SCHEME.length + 1);
  const q = withoutScheme.search(/[?&]frame=/);
  const url = q >= 0 ? withoutScheme.substring(0, q) : withoutScheme;
  return { base: `${SCHEME}:${url}`, url };
}

function readArrayBuffer(url: string): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.responseType = 'arraybuffer';
    xhr.onload = () => {
      // status 0 = file:// na WebView Android; 200 = http(s)/blob.
      if ((xhr.status === 0 || xhr.status === 200) && xhr.response && xhr.response.byteLength > 0) {
        resolve(xhr.response as ArrayBuffer);
      } else {
        reject(new Error(`Falha ao ler ${url} (status ${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error(`Falha ao ler ${url}`));
    xhr.send();
  });
}

function ensurePart10(imageId: string): Promise<void> {
  const { base, url } = baseOf(imageId);
  if (metaData.get(NATURALIZED, imageId)) return Promise.resolve();
  let p = inFlight.get(base);
  if (!p) {
    p = readArrayBuffer(url).then((buf) => mdUtilities.addDicomPart10Instance(base, buf) as Promise<unknown>).then(() => undefined);
    p.catch(() => inFlight.delete(base));
    inFlight.set(base, p);
  }
  return p;
}

export function registerLyriaLoader(): void {
  registerImageLoader(SCHEME, (imageId: string, options?: Record<string, unknown>) => {
    const promise = ensurePart10(imageId).then(
      () => dicomImageLoader.wadouri.loadImageFromNaturalizedMetadata(imageId, options ?? {}).promise,
    );
    return { promise } as never;
  });
}

/** Libera os buffers carregados (ao trocar de série). */
export function forgetLoaded(): void {
  inFlight.clear();
}
