/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Ponto de entrada do visualizador. Recebe comandos do app React Native
 * (window.__lyria.receive) e responde via window.ReactNativeWebView.postMessage.
 * Fora do app (navegador comum) abre um modo de demonstração/testes.
 */
import './style.css';
import { ViewerEngine } from './engine';
import { Overlay } from './overlay';
import { startDemo } from './demo';
import type { FromViewer, ToViewer } from '../../shared/protocol';

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage(data: string): void };
    __lyria?: { receive(msg: ToViewer | string): void };
  }
}

const listeners: ((msg: FromViewer) => void)[] = [];

export function post(msg: FromViewer): void {
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
  listeners.forEach((l) => l(msg));
}

export function onPost(l: (msg: FromViewer) => void): void {
  listeners.push(l);
}

const element = document.getElementById('viewport') as HTMLDivElement;
const overlay = new Overlay(document.getElementById('overlay')!);
element.addEventListener('contextmenu', (e) => e.preventDefault());

const engine = new ViewerEngine(element, {
  onImage(index, total) {
    overlay.update({ index, total, ...prefixSlice(engine.sliceInfo()) });
    post({ type: 'image', index, total });
  },
  onVoi(ww, wl) {
    overlay.update({ ww, wl });
    post({ type: 'voi', ww, wl });
  },
  onCamera(zoom) {
    overlay.update({ zoom });
  },
  onCine(playing) {
    post({ type: 'cine', playing });
  },
  onError(message) {
    post({ type: 'error', message });
  },
});

function prefixSlice(s: { location?: number; thickness?: number }) {
  return { sliceLocation: s.location, sliceThickness: s.thickness };
}

function errorText(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'error' in e) return errorText((e as { error: unknown }).error);
  return String(e);
}

export async function receive(raw: ToViewer | string): Promise<void> {
  const msg: ToViewer = typeof raw === 'string' ? JSON.parse(raw) : raw;
  try {
    switch (msg.type) {
      case 'load': {
        overlay.setLang(msg.lang);
        overlay.setVisible(msg.showOverlay);
        overlay.setInfo(msg.series.overlay);
        const total = await engine.load(msg.series);
        overlay.update({ zoom: engine.safeZoom() });
        post({ type: 'loaded', total });
        break;
      }
      case 'tool':
        engine.setTool(msg.tool);
        break;
      case 'voi':
        engine.setVoi(msg.ww, msg.wl);
        break;
      case 'voiDefault':
        engine.resetVoi();
        break;
      case 'invert':
        engine.invert();
        break;
      case 'rotate':
        engine.rotate(msg.degrees);
        break;
      case 'flip':
        engine.flip(msg.axis);
        break;
      case 'reset':
        engine.reset();
        break;
      case 'filter':
        engine.setFilter(msg.brightness, msg.contrast);
        break;
      case 'index':
        await engine.setIndex(msg.index);
        break;
      case 'cine':
        engine.cine(msg.play, msg.fps);
        break;
      case 'overlay':
        overlay.setVisible(msg.show);
        break;
      case 'clearMeasurements':
        engine.clearMeasurements();
        break;
      case 'lang':
        overlay.setLang(msg.lang);
        break;
    }
  } catch (e) {
    console.error(e);
    post({ type: 'error', message: errorText(e) });
  }
}

window.__lyria = { receive: (m) => void receive(m) };

engine
  .init()
  .then(() => {
    post({ type: 'ready' });
    if (!window.ReactNativeWebView) startDemo(receive, onPost);
  })
  .catch((e) => {
    console.error(e);
    post({ type: 'error', message: errorText(e) });
  });
