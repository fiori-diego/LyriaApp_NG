# Arquitetura — LyriaApp NG

## Visão geral

| Camada | Pasta | Tecnologia |
|---|---|---|
| App (telas, importação, biblioteca) | `src/` | React Native 0.88, Expo SDK 58, Expo Router, TypeScript |
| Núcleo DICOM, sem dependência de RN e testável no Node | `src/dicom/` | dicom-parser |
| Protocolo app ↔ visualizador | `shared/protocol.ts` | tipos TS compartilhados |
| Motor de visualização | `viewer/` | Cornerstone3D 5.x, Vite 8, gerado como **um único HTML** |
| Scripts | `scripts/` | geração de exames sintéticos, cópia do visualizador |

## Fluxo de importação

1. O usuário escolhe uma pasta (`Directory.pickDirectoryAsync`, via SAF) ou arquivos (`File.pickFileAsync`), ambos do `expo-file-system`.
2. Os arquivos são **copiados** para `files/library/imp_<timestamp>/`:
   - se a pasta tem `DICOMDIR`, copia só os arquivos referenciados;
   - um `.zip` é descompactado com `react-native-zip-archive`.
3. Indexação: para cada arquivo, lê só os primeiros 64 KB (até 1 MB, ou o arquivo inteiro, se necessário). O `dicom-parser` faz o parse até `(7FE0,0010)` e são extraídos os campos de organização (`InstanceInfo`).
4. O que não é imagem DICOM é apagado da cópia; o índice vai para `files/library/index.json`.
5. `buildTree()` monta Paciente → Estudo → Série e ordena as imagens.

## Visualizador (WebView)

- `viewer/` é compilado pelo Vite num **único `index.html`** autocontido, copiado para `assets/viewer/viewer.html` e empacotado como asset do app.
- Motivo: a WebView carrega a página por `file://`, onde não é possível buscar módulos ES, workers nem `.wasm` por URL. Por isso:
  - o plugin `inlineCodecWasm` (em `viewer/vite.config.ts`) troca cada `.wasm` dos codecs por um `data:` URI;
  - o worker de decodificação é importado com `?worker&inline` (blob URL, com data URL como alternativa);
  - o plugin `inlineIntoHtml` embute o JS e o CSS no HTML.
- Leitura dos exames: o loader `wadouri` do Cornerstone rejeita XHR com status 0, que é o que `file://` retorna no Android. O esquema próprio `lyria:` (`viewer/src/loader.ts`) lê o arquivo por XHR aceitando status 0, registra o Part 10 no provedor de metadados (`addDicomPart10Instance`) e delega a decodificação a `loadImageFromNaturalizedMetadata`.
- Ferramentas: um dedo usa a ferramenta escolhida; pinça faz zoom e move; três dedos movem. No navegador, o botão direito faz zoom, o do meio move e a roda rola as imagens.
- Brilho e contraste são um filtro CSS no canvas: alteram só a exibição, não os valores de pixel nem as medidas.

## Protocolo de mensagens

Definido em `shared/protocol.ts`:
- **App → visualizador**: `injectJavaScript("window.__lyria.receive(<json>)")`. Comandos: `load`, `tool`, `voi`, `voiDefault`, `invert`, `rotate`, `flip`, `reset`, `filter`, `index`, `cine`, `overlay`, `clearMeasurements`, `lang`.
- **Visualizador → app**: `ReactNativeWebView.postMessage(json)`. Eventos: `ready`, `loaded`, `image`, `voi`, `cine`, `error`.

## Testes

- `npm test`: testes do núcleo DICOM (`tests/dicom-core.test.ts`) com exames sintéticos (TC de 40 cortes com nomes embaralhados, RX MONOCHROME1, US RGB multiframe e DICOMDIR).
- Visualizador: `cd viewer && npm run samples && npm run dev`, depois abrir `?set=CT|CR|US`.

## Pontos a validar em aparelho

- XHR `file://` e workers `blob:` numa página `file://` da WebView, com `allowFileAccessFromFileURLs` e `allowUniversalAccessFromFileURLs`.
- Memória em séries grandes (> 500 imagens) e mamografias de 50 MB ou mais em aparelhos de entrada.

## Exame embutido (build pessoal)

Um paciente pode gerar um APK só para si com o próprio exame já importado:

1. Crie `local-assets/` com o exame em `exame.zip` (DICOMDIR + pastas) e
   `embedded.js` contendo `export default require('./exame.zip');`.
2. `local-assets/` está no `.gitignore` (nunca vai para o GitHub), mas não no
   `.easignore`. Gere o APK com `EAS_NO_VCS=1 npx eas-cli@latest build -p android --profile preview`.
3. O `metro.config.js` resolve `lyria-embedded-exam` para esse arquivo; sem
   ele, para `src/embedded/none.js` (nulo). Na 1ª abertura o app importa o
   exame uma única vez (marca `embedded-imported` fora da biblioteca).

Quem receber esse APK verá o exame: não o distribua.
