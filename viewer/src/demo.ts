/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Modo demonstração: usado quando o visualizador é aberto num navegador comum
 * (desenvolvimento e testes). Simula os comandos que o app React Native envia.
 */
import type { FromViewer, ToolName, ToViewer } from '../../shared/protocol';

type Send = (m: ToViewer) => Promise<void>;

const TOOLS: ToolName[] = ['WindowLevel', 'Pan', 'Zoom', 'StackScroll', 'Length', 'Angle', 'CobbAngle', 'EllipticalROI', 'RectangleROI', 'Probe'];

export function startDemo(send: Send, onPost: (l: (m: FromViewer) => void) => void): void {
  const bar = document.createElement('div');
  bar.id = 'demo-bar';
  bar.innerHTML = `
    <label class="file">Abrir DICOM<input id="d-files" type="file" multiple accept=".dcm,application/dicom,*/*"></label>
    <select id="d-tool">${TOOLS.map((t) => `<option>${t}</option>`).join('')}</select>
    <button data-cmd="lung">Pulmão</button><button data-cmd="bone">Osso</button><button data-cmd="brain">Cérebro</button>
    <button data-cmd="def">Padrão</button><button data-cmd="inv">Inverter</button>
    <button data-cmd="rot">Girar</button><button data-cmd="fh">Espelhar</button><button data-cmd="reset">Reset</button>
    <button data-cmd="cine">Cine</button><button data-cmd="ovl">Metadados</button><button data-cmd="clear">Limpar medidas</button>
    <label>Brilho <input id="d-b" type="range" min="20" max="200" value="100"></label>
    <label>Contraste <input id="d-c" type="range" min="20" max="200" value="100"></label>
    <input id="d-idx" type="range" min="0" max="0" value="0">
    <span id="d-status"></span>`;
  document.getElementById('stage')!.appendChild(bar);
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const status = $<HTMLSpanElement>('d-status');
  const idx = $<HTMLInputElement>('d-idx');
  let playing = false;
  let showOverlay = true;

  onPost((m) => {
    if (m.type === 'image') {
      idx.max = String(m.total - 1);
      idx.value = String(m.index);
    } else if (m.type === 'error') status.textContent = `Erro: ${m.message}`;
    else if (m.type === 'loaded') status.textContent = `${m.total} imagens`;
    else if (m.type === 'cine') playing = m.playing;
  });

  const load = (urls: string[]) =>
    send({
      type: 'load',
      lang: 'pt',
      showOverlay,
      series: { images: urls.map((url) => ({ url })), overlay: { patientName: 'DEMO^PACIENTE', modality: 'CT', studyDescription: 'Demonstração' } },
    });

  $<HTMLInputElement>('d-files').addEventListener('change', (e) => {
    const files = [...((e.target as HTMLInputElement).files ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    void load(files.map((f) => URL.createObjectURL(f)));
  });
  $<HTMLSelectElement>('d-tool').addEventListener('change', (e) => void send({ type: 'tool', tool: (e.target as HTMLSelectElement).value as ToolName }));
  const filter = () => void send({ type: 'filter', brightness: +$<HTMLInputElement>('d-b').value, contrast: +$<HTMLInputElement>('d-c').value });
  $('d-b').addEventListener('input', filter);
  $('d-c').addEventListener('input', filter);
  idx.addEventListener('input', () => void send({ type: 'index', index: +idx.value }));
  bar.addEventListener('click', (e) => {
    const cmd = (e.target as HTMLElement).dataset.cmd;
    const map: Record<string, ToViewer> = {
      lung: { type: 'voi', ww: 1500, wl: -600 },
      bone: { type: 'voi', ww: 2000, wl: 300 },
      brain: { type: 'voi', ww: 80, wl: 40 },
      def: { type: 'voiDefault' },
      inv: { type: 'invert' },
      rot: { type: 'rotate', degrees: 90 },
      fh: { type: 'flip', axis: 'h' },
      reset: { type: 'reset' },
      clear: { type: 'clearMeasurements' },
    };
    if (cmd === 'cine') void send({ type: 'cine', play: !playing, fps: 15 });
    else if (cmd === 'ovl') {
      showOverlay = !showOverlay;
      void send({ type: 'overlay', show: showOverlay });
    } else if (cmd && map[cmd]) void send(map[cmd]);
  });

  // Amostras sintéticas (apenas em desenvolvimento: npm run samples && npm run dev).
  // ?set=CT|CR|US escolhe o conjunto.
  const set = new URLSearchParams(location.search).get('set') ?? 'CT';
  fetch('./samples/manifest.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((sets: Record<string, { url: string; frame?: number }[]> | null) => {
      const list = sets?.[set];
      if (!list?.length) return;
      void send({
        type: 'load',
        lang: 'pt',
        showOverlay,
        series: {
          images: list.map((i) => ({ url: new URL(`./samples/${i.url}`, location.href).href, frame: i.frame })),
          overlay: { patientName: 'SINTÉTICO^JOÃO DA SILVA', modality: set, studyDescription: `Amostra ${set}` },
        },
      });
    })
    .catch(() => undefined);
}
