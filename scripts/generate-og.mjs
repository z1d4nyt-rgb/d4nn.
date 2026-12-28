import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderDefaultOgPng } from '../server/og.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..', 'public', 'og');
fs.mkdirSync(outDir, { recursive: true });

const siteUrl = (process.env.SITE_URL || 'http://localhost:8787').replace(/\/+$/, '');
const target = path.join(outDir, 'default.png');
fs.writeFileSync(target, renderDefaultOgPng({ siteUrl }));
console.log(`[og] default image ditulis: ${target} (${(fs.statSync(target).size / 1024).toFixed(1)} KB)`);
