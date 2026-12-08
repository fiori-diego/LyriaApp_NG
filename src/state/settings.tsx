/*
 * LyriaApp_NG — leitor DICOM offline para pacientes
 * Copyright (C) 2026 Contribuidores do LyriaApp_NG
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Preferências do usuário (idioma, aviso aceito, sobreposição, cine),
 * gravadas em settings.json na área privada do app.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { File, Paths } from 'expo-file-system';
import { getLocales } from 'expo-localization';
import { STRINGS, type Strings } from '../i18n/strings';
import type { Lang } from '../../shared/protocol';

export interface Settings {
  language: 'system' | Lang;
  disclaimerAccepted: boolean;
  showOverlay: boolean;
  cineFps: number;
}

const DEFAULTS: Settings = { language: 'system', disclaimerAccepted: false, showOverlay: true, cineFps: 15 };

interface Ctx {
  settings: Settings;
  loaded: boolean;
  lang: Lang;
  t: Strings;
  update(patch: Partial<Settings>): void;
}

const SettingsContext = createContext<Ctx | null>(null);
const file = () => new File(Paths.document, 'settings.json');

function systemLang(): Lang {
  const code = getLocales()[0]?.languageCode ?? 'pt';
  return code === 'pt' ? 'pt' : 'en';
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const f = file();
        if (f.exists) setSettings({ ...DEFAULTS, ...JSON.parse(await f.text()) });
      } catch {
        /* usa padrões */
      }
      setLoaded(true);
    })();
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        file().write(JSON.stringify(next));
      } catch {
        /* ignora */
      }
      return next;
    });
  }, []);

  const value = useMemo<Ctx>(() => {
    const lang = settings.language === 'system' ? systemLang() : settings.language;
    return { settings, loaded, lang, t: STRINGS[lang], update };
  }, [settings, loaded, update]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings fora do SettingsProvider');
  return ctx;
}
