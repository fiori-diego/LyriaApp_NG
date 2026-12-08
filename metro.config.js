// LyriaApp_NG — SPDX-License-Identifier: GPL-3.0-or-later
const { getDefaultConfig } = require('expo/metro-config');
const fs = require('fs');
const path = require('path');

const config = getDefaultConfig(__dirname);

// O visualizador (assets/viewer/viewer.html) é empacotado como asset.
config.resolver.assetExts.push('html', 'zip');

// O projeto do visualizador web (viewer/) tem node_modules próprio:
// o Metro não deve indexá-lo.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const viewerDir = escape(path.resolve(__dirname, 'viewer')).replace(/\\\\|\//g, '[\\\\/]');
config.resolver.blockList = [new RegExp(`^${viewerDir}[\\\\/].*`)];

// Exame pessoal embutido (opcional): 'lyria-embedded-exam' aponta para
// local-assets/embedded.js se existir (fora do Git), senão para um módulo nulo.
const embedded = path.resolve(__dirname, 'local-assets', 'embedded.js');
const noEmbedded = path.resolve(__dirname, 'src', 'embedded', 'none.js');
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'lyria-embedded-exam') {
    return { type: 'sourceFile', filePath: fs.existsSync(embedded) ? embedded : noEmbedded };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
