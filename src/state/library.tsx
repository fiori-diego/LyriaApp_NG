/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Estado da biblioteca de exames (árvore Paciente → Estudo → Série).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { buildTree } from '../dicom/group';
import type { InstanceInfo, Patient, Series, Study } from '../dicom/types';
import * as lib from '../storage/library';
// Resolvido pelo metro.config.js (exame embutido opcional).
// eslint-disable-next-line import/no-unresolved
import embeddedExam from 'lyria-embedded-exam';

interface Ctx {
  patients: Patient[];
  loading: boolean;
  importing: lib.ImportProgress | null;
  importFolder(): Promise<lib.ImportResult | null>;
  importFiles(): Promise<lib.ImportResult | null>;
  removeStudy(studyUid: string): Promise<void>;
  clearAll(): Promise<void>;
  findStudy(studyUid: string): { patient: Patient; study: Study } | undefined;
  findSeries(seriesUid: string): { patient: Patient; study: Study; series: Series } | undefined;
}

const LibraryContext = createContext<Ctx | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [instances, setInstances] = useState<InstanceInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState<lib.ImportProgress | null>(null);

  const reload = useCallback(async () => setInstances(await lib.loadIndex()), []);

  useEffect(() => {
    // Carrega o índice salvo no disco (sistema externo) ao abrir o app.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload().finally(() => setLoading(false));
  }, [reload]);

  const patients = useMemo(() => buildTree(instances), [instances]);
  const lookup = useMemo(() => {
    const studies = new Map<string, { patient: Patient; study: Study }>();
    const series = new Map<string, { patient: Patient; study: Study; series: Series }>();
    for (const patient of patients)
      for (const study of patient.studies) {
        studies.set(study.studyInstanceUid, { patient, study });
        for (const s of study.series) series.set(s.seriesInstanceUid, { patient, study, series: s });
      }
    return { studies, series };
  }, [patients]);

  const run = useCallback(
    async (fn: (p: (x: lib.ImportProgress) => void) => Promise<lib.ImportResult | null>) => {
      let last = 0;
      try {
        setImporting({ phase: 'copy', done: 0 });
        const res = await fn((p) => {
          // Limita a frequência de re-renderização.
          const now = Date.now();
          if (now - last > 120) {
            last = now;
            setImporting(p);
          }
        });
        await reload();
        return res;
      } finally {
        setImporting(null);
      }
    },
    [reload],
  );

  // Exame embutido no APK (somente builds pessoais): importa na 1ª abertura.
  useEffect(() => {
    if (embeddedExam == null) return;
    run((p) => lib.importEmbedded(embeddedExam, p)).catch(() => undefined);
  }, [run]);

  const value = useMemo<Ctx>(
    () => ({
      patients,
      loading,
      importing,
      importFolder: () => run(lib.importFolder),
      importFiles: () => run(lib.importFiles),
      async removeStudy(studyUid) {
        setInstances(await lib.removeInstances((i) => i.studyInstanceUid === studyUid));
      },
      async clearAll() {
        await lib.clearLibrary();
        setInstances([]);
      },
      // Objetos estáveis entre renders (dependências de useMemo/useEffect).
      findStudy: (studyUid) => lookup.studies.get(studyUid),
      findSeries: (seriesUid) => lookup.series.get(seriesUid),
    }),
    [patients, lookup, loading, importing, run],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): Ctx {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary fora do LibraryProvider');
  return ctx;
}
