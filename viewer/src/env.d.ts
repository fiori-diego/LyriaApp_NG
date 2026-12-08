// LyriaApp_NG — SPDX-License-Identifier: GPL-3.0-or-later
declare module '*?worker&inline' {
  const WorkerFactory: new () => Worker;
  export default WorkerFactory;
}
