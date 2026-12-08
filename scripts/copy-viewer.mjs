#!/usr/bin/env node
/*
 * LyriaApp_NG — SPDX-License-Identifier: GPL-3.0-or-later
 * Copia o visualizador gerado (viewer/dist/index.html) para assets/viewer/viewer.html,
 * de onde o app React Native o empacota como asset.
 */
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'viewer', 'dist', 'index.html');
const dstDir = path.join(root, 'assets', 'viewer');
mkdirSync(dstDir, { recursive: true });
const dst = path.join(dstDir, 'viewer.html');
copyFileSync(src, dst);
console.log(`Visualizador copiado para ${path.relative(root, dst)} (${(statSync(dst).size / 1024 / 1024).toFixed(1)} MB)`);
