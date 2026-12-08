/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Textos de metadados nos quatro cantos da imagem.
 */
import type { Lang, OverlayInfo } from '../../shared/protocol';

const LABELS = {
  pt: { image: 'Imagem', zoom: 'Zoom', thk: 'Esp.', loc: 'Pos.', series: 'Série', id: 'ID', dob: 'Nasc.' },
  en: { image: 'Image', zoom: 'Zoom', thk: 'Thk', loc: 'Loc', series: 'Series', id: 'ID', dob: 'DOB' },
};

export interface DynamicInfo {
  index: number;
  total: number;
  ww?: number;
  wl?: number;
  zoom?: number;
  sliceLocation?: number;
  sliceThickness?: number;
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function lines(values: (string | undefined | false)[]): string {
  return values.filter((v): v is string => !!v && v.trim().length > 0).map((v) => `<div>${esc(v)}</div>`).join('');
}

export class Overlay {
  private info: OverlayInfo = {};
  private dyn: DynamicInfo = { index: 0, total: 0 };
  private lang: Lang = 'pt';
  private visible = true;

  constructor(private root: HTMLElement) {}

  setInfo(info: OverlayInfo): void {
    this.info = info;
    this.render();
  }

  setLang(lang: Lang): void {
    this.lang = lang;
    this.render();
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.root.style.display = v ? 'block' : 'none';
  }

  update(partial: Partial<DynamicInfo>): void {
    this.dyn = { ...this.dyn, ...partial };
    if (this.visible) this.render();
  }

  private render(): void {
    const L = LABELS[this.lang];
    const i = this.info;
    const d = this.dyn;
    const sexAge = [i.sex, i.age].filter(Boolean).join(' ');
    const tl = lines([i.patientName, i.patientId && `${L.id}: ${i.patientId}`, i.birthDate && `${L.dob}: ${i.birthDate}${sexAge ? ` (${sexAge})` : ''}`]);
    const tr = lines([i.institution, [i.studyDate, i.studyTime].filter(Boolean).join(' '), i.studyDescription]);
    const bl = lines([
      [i.modality, i.seriesNumber && `${L.series} ${i.seriesNumber}`].filter(Boolean).join(' · '),
      i.seriesDescription,
      d.total ? `${L.image} ${d.index + 1}/${d.total}` : undefined,
      d.sliceThickness != null && `${L.thk} ${Number(d.sliceThickness).toFixed(1)} mm`,
      d.sliceLocation != null && `${L.loc} ${Number(d.sliceLocation).toFixed(1)} mm`,
    ]);
    const br = lines([
      d.ww != null && d.wl != null && `W ${Math.round(d.ww)} / L ${Math.round(d.wl)}`,
      d.zoom != null && `${L.zoom} ${(d.zoom * 100).toFixed(0)}%`,
    ]);
    this.root.innerHTML =
      `<div class="ovl tl">${tl}</div><div class="ovl tr">${tr}</div>` +
      `<div class="ovl bl">${bl}</div><div class="ovl br">${br}</div>`;
  }
}
