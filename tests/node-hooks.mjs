// For tests that take modules of the page into plain node: `file.js?worker&inline` is Vite's way to a worker, node gets a stand-in that does nothing. Import this first, the page's modules after it with
// `await import(…)` (node links all plain imports before it runs any).
import { registerHooks } from 'node:module';
registerHooks({ load: (url, ctx, next) => (/\?worker/.test(url) ? { format: 'module', shortCircuit: true, source: 'export default class { postMessage() {} terminate() {} addEventListener() {} }' } : next(url, ctx)) });
