// LyriaApp_NG — SPDX-License-Identifier: GPL-3.0-or-later
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// O visualizador (assets/viewer/viewer.html) é empacotado como asset.
config.resolver.assetExts.push('html');

// O projeto do visualizador web (viewer/) tem node_modules próprio:
// o Metro não deve indexá-lo.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const viewerDir = escape(path.resolve(__dirname, 'viewer')).replace(/\\\\|\//g, '[\\\\/]');
config.resolver.blockList = [new RegExp(`^${viewerDir}[\\\\/].*`)];

module.exports = config;
