/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Motor de visualização: Cornerstone3D (StackViewport) + ferramentas.
 */
import {
  RenderingEngine,
  Enums,
  init as csInit,
  getWebWorkerManager,
  metaData,
  cache,
  type Types,
} from '@cornerstonejs/core';
import dicomImageLoader from '@cornerstonejs/dicom-image-loader';
import * as csTools from '@cornerstonejs/tools';
import DecodeWorker from '../node_modules/@cornerstonejs/dicom-image-loader/dist/esm/decodeImageFrameWorker.js?worker&inline';
import { registerLyriaLoader, makeImageId, forgetLoaded } from './loader';
import type { SeriesPayload, ToolName } from '../../shared/protocol';

const {
  ToolGroupManager,
  WindowLevelTool,
  PanTool,
  ZoomTool,
  StackScrollTool,
  LengthTool,
  AngleTool,
  CobbAngleTool,
  EllipticalROITool,
  RectangleROITool,
  ProbeTool,
  Enums: ToolEnums,
} = csTools;
const { MouseBindings } = ToolEnums;

const RENDERING_ENGINE_ID = 'lyria-re';
const VIEWPORT_ID = 'lyria-main';
const TOOL_GROUP_ID = 'lyria-tools';

const TOOL_CLASSES = {
  WindowLevel: WindowLevelTool,
  Pan: PanTool,
  Zoom: ZoomTool,
  StackScroll: StackScrollTool,
  Length: LengthTool,
  Angle: AngleTool,
  CobbAngle: CobbAngleTool,
  EllipticalROI: EllipticalROITool,
  RectangleROI: RectangleROITool,
  Probe: ProbeTool,
} as const;

const ANNOTATION_TOOLS: ToolName[] = ['Length', 'Angle', 'CobbAngle', 'EllipticalROI', 'RectangleROI', 'Probe'];

export interface EngineEvents {
  onImage(index: number, total: number): void;
  onVoi(ww: number, wl: number): void;
  onCamera(zoom: number): void;
  onCine(playing: boolean): void;
  onError(message: string): void;
}

export class ViewerEngine {
  private renderingEngine!: RenderingEngine;
  private viewport!: Types.IStackViewport;
  private toolGroup!: NonNullable<ReturnType<typeof ToolGroupManager.createToolGroup>>;
  private primaryTool: ToolName = 'WindowLevel';
  private imageIds: string[] = [];
  private playing = false;

  constructor(private element: HTMLDivElement, private events: EngineEvents) {}

  async init(): Promise<void> {
    await csInit();

    // Worker de decodificação embutido (funciona a partir de file://).
    const workers = Math.max(1, Math.min(2, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
    getWebWorkerManager().registerWorker('dicomImageLoader', () => new DecodeWorker(), {
      maxWorkerInstances: workers,
    });
    // Registra os loaders e provedores padrão (o registro do worker acima é mantido).
    dicomImageLoader.init({ maxWebWorkers: workers });
    registerLyriaLoader();

    csTools.init();
    Object.values(TOOL_CLASSES).forEach((cls) => csTools.addTool(cls));

    this.renderingEngine = new RenderingEngine(RENDERING_ENGINE_ID);
    this.renderingEngine.enableElement({
      viewportId: VIEWPORT_ID,
      type: Enums.ViewportType.STACK,
      element: this.element,
      defaultOptions: { background: [0, 0, 0] as Types.Point3 },
    });
    this.viewport = this.renderingEngine.getViewport(VIEWPORT_ID) as Types.IStackViewport;

    const tg = ToolGroupManager.createToolGroup(TOOL_GROUP_ID);
    if (!tg) throw new Error('Falha ao criar grupo de ferramentas');
    this.toolGroup = tg;
    for (const name of Object.keys(TOOL_CLASSES) as ToolName[]) {
      const toolName = TOOL_CLASSES[name].toolName;
      if (name === 'Zoom') tg.addTool(toolName, { pinchToZoom: true, pan: true });
      else tg.addTool(toolName);
    }
    tg.addViewport(VIEWPORT_ID, RENDERING_ENGINE_ID);
    this.applyBindings();

    this.element.addEventListener(Enums.Events.STACK_NEW_IMAGE, ((evt: CustomEvent) => {
      this.events.onImage(evt.detail.imageIdIndex, this.imageIds.length);
    }) as EventListener);
    this.element.addEventListener(Enums.Events.VOI_MODIFIED, ((evt: CustomEvent) => {
      const range = evt.detail.range;
      if (range) this.events.onVoi(range.upper - range.lower, (range.upper + range.lower) / 2);
    }) as EventListener);
    this.element.addEventListener(Enums.Events.CAMERA_MODIFIED, () => {
      this.events.onCamera(this.safeZoom());
    });

    // O contêiner pode mudar de tamanho (rotação do celular, barras de sistema).
    new ResizeObserver(() => this.renderingEngine.resize(true, true)).observe(this.element);
  }

  /** Vincula as ferramentas: ferramenta escolhida no 1º dedo/botão esquerdo, pinça = zoom+pan. */
  private applyBindings(): void {
    const tg = this.toolGroup;
    for (const name of Object.keys(TOOL_CLASSES) as ToolName[]) {
      const toolName = TOOL_CLASSES[name].toolName;
      if (ANNOTATION_TOOLS.includes(name)) tg.setToolPassive(toolName, { removeAllBindings: true });
      else tg.setToolDisabled(toolName);
    }
    tg.setToolActive(ZoomTool.toolName, {
      bindings: [{ numTouchPoints: 2 }, { mouseButton: MouseBindings.Secondary }],
    });
    tg.setToolActive(StackScrollTool.toolName, { bindings: [{ mouseButton: MouseBindings.Wheel }] });
    tg.setToolActive(PanTool.toolName, { bindings: [{ mouseButton: MouseBindings.Auxiliary }, { numTouchPoints: 3 }] });
    tg.setToolActive(TOOL_CLASSES[this.primaryTool].toolName, {
      bindings: [{ mouseButton: MouseBindings.Primary }],
    });
  }

  setTool(name: ToolName): void {
    this.primaryTool = name;
    this.applyBindings();
  }

  async load(series: SeriesPayload): Promise<number> {
    this.stopCine();
    csTools.annotation.state.removeAllAnnotations();
    cache.purgeCache();
    forgetLoaded();
    this.imageIds = series.images.map((img) => makeImageId(img.url, img.frame));
    if (this.imageIds.length === 0) throw new Error('Série sem imagens');
    const start = Math.min(Math.max(series.initialIndex ?? 0, 0), this.imageIds.length - 1);
    await this.viewport.setStack(this.imageIds, start);
    // Pré-carrega os demais cortes em segundo plano: rolagem fluida.
    try {
      csTools.utilities.stackPrefetch.enable(this.viewport.element);
    } catch {
      /* sem pré-carga: carrega sob demanda */
    }
    this.viewport.resetCamera();
    this.viewport.render();
    this.events.onImage(start, this.imageIds.length);
    return this.imageIds.length;
  }

  currentImageId(): string | undefined {
    return this.imageIds[this.viewport.getCurrentImageIdIndex()];
  }

  sliceInfo(): { location?: number; thickness?: number } {
    const id = this.currentImageId();
    if (!id) return {};
    const plane = metaData.get('imagePlaneModule', id) as { sliceLocation?: number; sliceThickness?: number } | undefined;
    return { location: plane?.sliceLocation, thickness: plane?.sliceThickness };
  }

  setVoi(ww: number, wl: number): void {
    this.viewport.setProperties({ voiRange: { lower: wl - ww / 2, upper: wl + ww / 2 } });
    this.viewport.render();
  }

  resetVoi(): void {
    const invert = this.viewport.getProperties().invert;
    this.viewport.resetProperties();
    if (invert) this.viewport.setProperties({ invert });
    this.viewport.render();
    const range = this.viewport.getProperties().voiRange;
    if (range) this.events.onVoi(range.upper - range.lower, (range.upper + range.lower) / 2);
  }

  invert(): void {
    const { invert } = this.viewport.getProperties();
    this.viewport.setProperties({ invert: !invert });
    this.viewport.render();
  }

  rotate(degrees: number): void {
    const current = this.viewport.getViewPresentation().rotation ?? 0;
    this.viewport.setViewPresentation({ rotation: (((current + degrees) % 360) + 360) % 360 });
    this.viewport.render();
  }

  flip(axis: 'h' | 'v'): void {
    const pres = this.viewport.getViewPresentation();
    if (axis === 'h') this.viewport.setViewPresentation({ flipHorizontal: !pres.flipHorizontal });
    else this.viewport.setViewPresentation({ flipVertical: !pres.flipVertical });
    this.viewport.render();
  }

  reset(): void {
    this.viewport.setViewPresentation({ rotation: 0, flipHorizontal: false, flipVertical: false });
    this.viewport.resetCamera();
    this.resetVoi();
    this.viewport.setProperties({ invert: false });
    this.setFilter(100, 100);
    this.viewport.render();
  }

  /** Brilho/contraste de exibição (não altera os valores de pixel nem as medidas). */
  setFilter(brightness: number, contrast: number): void {
    const canvas = this.element.querySelector('canvas');
    if (canvas) canvas.style.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
  }

  async setIndex(index: number): Promise<void> {
    if (!this.imageIds.length) return;
    const clamped = Math.min(Math.max(Math.round(index), 0), this.imageIds.length - 1);
    if (clamped !== this.viewport.getCurrentImageIdIndex()) await this.viewport.setImageIdIndex(clamped);
  }

  cine(play: boolean, fps: number): void {
    if (play && this.imageIds.length > 1) {
      csTools.utilities.cine.playClip(this.element, { framesPerSecond: fps, loop: true });
      this.playing = true;
    } else {
      this.stopCine();
    }
    this.events.onCine(this.playing);
  }

  private stopCine(): void {
    if (this.playing) csTools.utilities.cine.stopClip(this.element);
    this.playing = false;
  }

  clearMeasurements(): void {
    csTools.annotation.state.removeAllAnnotations();
    this.viewport.render();
  }

  safeZoom(): number {
    try {
      return this.viewport.getZoom();
    } catch {
      return 1;
    }
  }
}
