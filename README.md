# LyriaApp NG

**Leitor DICOM offline para Android, feito para pacientes verem os próprios exames de imagem.**
*Offline DICOM viewer for Android, made for patients to view their own imaging exams.* ([English below](#english))

![Licença: GPL v3+](https://img.shields.io/badge/licen%C3%A7a-GPL--3.0--or--later-blue)
![Plataforma: Android](https://img.shields.io/badge/plataforma-Android-green)

> ⚠️ **Não é um dispositivo médico.** O LyriaApp NG serve para que o paciente consulte as imagens dos seus exames. Ele não é homologado pela ANVISA nem por outro órgão regulador e **não deve ser usado para diagnóstico ou laudo**.

## Funcionalidades

- **100% offline e sem servidor**: os exames são lidos do próprio celular e nunca são enviados para a internet.
- **Importação**:
  - de uma **pasta inteira** (cartão SD, pendrive, pasta Downloads, CD/DVD copiado), **com ou sem DICOMDIR**;
  - de **arquivos soltos**: `.dcm`, arquivos sem extensão ou **`.zip`**;
  - quando há DICOMDIR, só os arquivos referenciados por ele são copiados. Os visualizadores para Windows que vêm nos CDs ficam de fora.
- **Organização hospitalar**: Paciente → Estudo → Série → Imagens. Os cortes são ordenados pela posição espacial; quando ela não existe, pelo número da instância.
- **Modalidades**: CT, CR, DR, DX, MG, US (inclusive cine multiframe e colorido), MR, PT, NM, XA, RF, SC e outras.
- **Sintaxes de transferência**: implícita/explícita little e big endian, JPEG Baseline, JPEG Lossless, JPEG-LS, JPEG 2000, HTJ2K, RLE e Deflate, todas com codecs WebAssembly embutidos.
- **Visualização**:
  - rolagem (deslizar ou barra) e janelamento (WW/WL) com presets por modalidade (pulmão, osso, cérebro etc.);
  - **brilho e contraste** de exibição;
  - zoom por pinça, mover, inverter, girar e espelhar;
  - **cine** para US e séries;
  - **sobreposição de metadados** nos cantos da imagem, que pode ser ligada ou desligada.
- **Medidas**: régua, **ângulo**, ângulo de Cobb, ROI elíptica e retangular (média e desvio em HU/SUV) e ponto (valor do pixel).
- **Metadados**: lista completa de tags DICOM da imagem atual, com busca.
- **Idiomas**: português e inglês.

## Arquitetura (resumo)

```
┌──────────────── App React Native (Expo SDK 58, TypeScript) ───────────────┐
│  Importação (SAF/pasta, arquivos, .zip, DICOMDIR) → cópia para área do app │
│  Indexação de cabeçalhos (dicom-parser) → Paciente/Estudo/Série            │
│  Telas: Início · Estudo · Visualizador · Metadados · Configurações         │
│                │  mensagens JSON (shared/protocol.ts)                      │
│  ┌─────────────▼──────── WebView (file://, sem rede) ───────────────────┐  │
│  │  viewer.html — Cornerstone3D + codecs WASM, num único arquivo HTML   │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
```

Os detalhes estão em [docs/ARQUITETURA.md](docs/ARQUITETURA.md) e os requisitos em [docs/REQUISITOS.md](docs/REQUISITOS.md).

## Como compilar

Pré-requisitos: Node.js 20 ou superior e, para gerar o APK localmente, o Android Studio (SDK e JDK 17). Também dá para gerar o APK na nuvem com o [EAS Build](https://docs.expo.dev/build/introduction/).

```bash
npm install                 # dependências do app
npm run viewer:install      # dependências do visualizador (viewer/)
npm run viewer:build        # gera assets/viewer/viewer.html
npm test                    # testes do núcleo DICOM
npx expo run:android        # compila e instala num aparelho/emulador
```

Para testar o visualizador no navegador com exames sintéticos:

```bash
cd viewer
npm run samples             # gera TC, RX, US e DICOMDIR sintéticos
npm run dev                 # abre http://localhost:5173/?set=CT  (ou CR, US)
```

## Licença

Copyright (C) 2026 Contribuidores do LyriaApp NG.

Este programa é software livre: você pode redistribuí-lo e/ou modificá-lo sob os termos da **GNU General Public License**, publicada pela Free Software Foundation, na versão 3 da licença ou, a seu critério, em qualquer versão posterior. O programa é distribuído na esperança de ser útil, mas **SEM QUALQUER GARANTIA**. Veja o arquivo [LICENSE](LICENSE).

Os componentes de terceiros e as artes estão listados em [NOTICE.md](NOTICE.md).

---

## English

**LyriaApp NG** is a free (GPL-3.0-or-later), fully offline DICOM viewer for Android, built with React Native (Expo) and Cornerstone3D. Patients can import whole folders (with or without DICOMDIR), single files or `.zip` archives stored on their phone. The app organizes them into Patient → Study → Series and displays them with:

- stack scrolling, window/level with presets, brightness and contrast;
- zoom, pan, invert, rotate and flip, plus cine for multiframe;
- length, angle, Cobb angle, elliptical/rectangular ROI and probe measurements;
- an optional metadata overlay and a full DICOM tag browser.

No server is involved and no data ever leaves the device.

**Not a medical device. Not for diagnostic use.**

Build: `npm install && npm run viewer:install && npm run viewer:build && npx expo run:android`.
