// LyriaApp_NG — SPDX-License-Identifier: GPL-3.0-or-later
declare module '*.html' {
  const asset: number;
  export default asset;
}

/** Exame embutido (local-assets/embedded.js) ou null (src/embedded/none.js). Ver metro.config.js. */
declare module 'lyria-embedded-exam' {
  const asset: number | null;
  export default asset;
}
