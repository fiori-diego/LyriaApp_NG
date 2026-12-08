# Requisitos — LyriaApp NG

Versão 0.1 · dezembro de 2026

## 1. Objetivo

Permitir que o **paciente** visualize, no próprio celular Android e **sem servidor nem internet**, as imagens DICOM dos exames que recebeu (CD/DVD, pendrive, download, WhatsApp/e-mail em .zip). O app oferece resolução adequada e ferramentas básicas de visualização.

## 2. Escopo e premissas

| Item | Decisão |
|---|---|
| Plataforma | Android (minSdk 26 / Android 8.0). O iOS fica para depois. |
| Tecnologia | React Native (Expo SDK 58) e motor Cornerstone3D numa WebView local |
| Licença | GPL-3.0-or-later (Free Software Foundation) |
| Público | Pacientes. **Uso não diagnóstico.** |
| Dados | Os dados são do próprio paciente: **sem anonimização**, nada sai do aparelho |
| Idiomas | Português e inglês |
| MPR/3D | Fora do escopo |

## 3. Requisitos funcionais

### RF-01 Importação
- RF-01.1 Importar uma **pasta inteira**, recursivamente, pelo seletor do sistema (SAF), sem pedir permissão de armazenamento.
- RF-01.2 Importar **arquivos avulsos**: `.dcm`, arquivos sem extensão e `.zip`.
- RF-01.3 **DICOMDIR**: quando presente, copiar e indexar apenas os arquivos referenciados (nomes comparados sem diferenciar maiúsculas e sem o sufixo `;1` de ISO 9660).
- RF-01.4 Arquivos `.zip`, inclusive os que trazem DICOMDIR dentro, são descompactados automaticamente.
- RF-01.5 Ignorar arquivos que não são imagem DICOM (SR, PDF, apresentação etc.) e duplicatas (mesmo SOP Instance UID).
- RF-01.6 Mostrar o progresso (copiando, descompactando, lendo) e um resumo ao final.

### RF-02 Organização
- RF-02.1 Hierarquia **Paciente → Estudo → Série → Imagem**, como nos PACS hospitalares.
- RF-02.2 Estudos do mais recente para o mais antigo; séries pelo número da série.
- RF-02.3 Imagens ordenadas pela posição ao longo da normal do corte (IPP/IOP). Na falta dela, pelo número da instância e depois pelo nome do arquivo.
- RF-02.4 Arquivos multiframe (US, XA etc.) são expandidos em quadros.
- RF-02.5 Biblioteca persistente: os exames continuam disponíveis depois de fechar o app. É possível remover um estudo ou todos.

### RF-03 Visualização
- RF-03.1 Modalidades CT, CR, DR, DX, MG, US, MR, PT, NM, XA, RF, SC e OT, em MONOCHROME1/2, RGB, YBR e paleta.
- RF-03.2 Sintaxes não comprimidas, JPEG Baseline e Lossless, JPEG-LS, JPEG 2000, HTJ2K, RLE e Deflate.
- RF-03.3 **Rolagem**: arrastar (ferramenta Rolar), barra deslizante e roda do mouse no modo web.
- RF-03.4 **Janelamento** (WW/WL) por arrasto, padrão do DICOM e presets (CT: partes moles, pulmão, mediastino, abdome, fígado, osso, cérebro, subdural, AVC; PET: SUV).
- RF-03.5 **Brilho e contraste** de exibição, sem alterar valores nem medidas.
- RF-03.6 Zoom (pinça), mover, inverter, girar 90°, espelhar e restaurar.
- RF-03.7 **Cine** com velocidade configurável.
- RF-03.8 **Metadados sobre a imagem** (paciente, estudo, série, imagem n/N, espessura, posição, W/L, zoom), que podem ser ligados ou desligados.
- RF-03.9 Navegação entre séries do mesmo estudo.

### RF-04 Medidas
- Régua (mm, com PixelSpacing ou ImagerPixelSpacing), **ângulo**, ângulo de Cobb, ROI elíptica e retangular (área, média, desvio, mín./máx. em HU ou SUV) e ponto. As medidas podem ser apagadas.

### RF-05 Metadados
- Lista completa das tags da imagem atual, incluindo sequências, com busca por tag, nome ou valor.
- Textos em UTF-8 (ISO_IR 192) e Latin-1 (ISO_IR 100) exibidos com acentuação correta.

### RF-06 Aviso e licença
- Aviso de "uso não diagnóstico" no primeiro acesso, que o usuário precisa aceitar.
- Tela "Sobre" com a licença GPL, o link para o código-fonte, os componentes de terceiros e a arte do projeto.

## 4. Requisitos não funcionais

- RNF-01 **Offline**: nenhuma chamada de rede. O visualizador roda em `file://` e bloqueia navegação externa.
- RNF-02 **Privacidade**: os exames ficam só na área privada do app e são apagados ao desinstalar.
- RNF-03 **Desempenho**: indexação lendo só o cabeçalho (64 KB a 1 MB por arquivo), decodificação em Web Workers e GPU (WebGL).
- RNF-04 **Licenciamento**: apenas dependências compatíveis com a GPLv3 (veja NOTICE.md).
- RNF-05 **Acessibilidade**: rótulos de acessibilidade nos botões e tema escuro adequado à leitura de imagens.

## 5. Roteiro (próximas versões)

- Miniaturas das séries.
- Marcadores de orientação (A/P/D/E) nas bordas.
- Comparação lado a lado (2 viewports).
- Exportar a imagem atual (PNG) para compartilhar com o médico.
- Abrir arquivos DICOM/zip recebidos por "Compartilhar com…" (intent do Android).
- iOS.
