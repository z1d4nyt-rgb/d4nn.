/**
 * Generates a one-page placeholder CV at public/cv-d4nn.pdf.
 * Replace public/cv-d4nn.pdf with a real CV export when ready.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const target = path.resolve(__dirname, '..', 'public', 'cv-d4nn.pdf');

const esc = (value) => String(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

const lines = [];
const add = (text) => lines.push(text);

// Background + top bar
add('0.02 0.02 0.02 rg 0 0 595 842 re f');
add('0.957 0.957 0.945 rg 0 720 595 122 re f');
add('BT /F1 46 Tf 0.02 0.02 0.02 rg 48 774 Td (D4NN) Tj ET');
add('BT /F2 13 Tf 0.02 0.02 0.02 rg 50 752 Td (FULL STACK DEVELOPER & CREATIVE ENGINEER) Tj ET');
add('BT /F2 10 Tf 0.02 0.02 0.02 rg 400 774 Td (CV - PLACEHOLDER) Tj ET');

// Body
add('BT /F1 20 Tf 0.957 0.957 0.945 rg 48 660 Td (Curriculum Vitae) Tj ET');
add('BT /F2 12 Tf 0.62 0.62 0.6 rg 48 632 Td (This PDF is a placeholder shipped with the portfolio template.) Tj ET');
add('BT /F2 12 Tf 0.62 0.62 0.6 rg 48 612 Td (Replace public/cv-d4nn.pdf with your real CV before publishing.) Tj ET');

add('0.32 0.32 0.3 RG 0.8 w 48 585 m 547 585 l S');

const rows = [
  ['Name', 'D4NN'],
  ['Role', 'Full Stack Developer & Creative Engineer'],
  ['Location', 'Indonesia - Remote Worldwide (GMT+7)'],
  ['Email', 'hello@d4nn.dev'],
  ['Website', 'https://d4nn.dev'],
  ['Focus', 'Web Apps, SaaS, AI Integration, Creative Development'],
];

let y = 550;
for (const [label, value] of rows) {
  add(`BT /F2 9 Tf 0.45 0.45 0.43 rg 48 ${y} Td (${esc(label.toUpperCase())}) Tj ET`);
  add(`BT /F1 13 Tf 0.957 0.957 0.945 rg 180 ${y} Td (${esc(value)}) Tj ET`);
  y -= 34;
}

add('0.32 0.32 0.3 RG 0.8 w 48 340 m 547 340 l S');
add('BT /F1 15 Tf 0.957 0.957 0.945 rg 48 308 Td (Checklist before publishing) Tj ET');
const checklist = [
  '1. Replace this placeholder with a real PDF (max ~2 MB).',
  '2. Update identity, socials, and project links in shared/site-content.json.',
  '3. Replace testimonial, service package, and pricing placeholders in src/lib/site.ts.',
  '4. Set ADMIN_KEY, SITE_URL, and cookie security env vars for production.',
];
let cy = 278;
for (const item of checklist) {
  add(`BT /F2 11 Tf 0.62 0.62 0.6 rg 48 ${cy} Td (${esc(item)}) Tj ET`);
  cy -= 26;
}

add('BT /F2 9 Tf 0.4 0.4 0.38 rg 48 60 Td (D4NN - PORTFOLIO TEMPLATE / GENERATED PLACEHOLDER) Tj ET');

const stream = lines.join('\n');
const objects = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`,
];

let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
const offsets = [0];
objects.forEach((body, index) => {
  offsets.push(Buffer.byteLength(pdf, 'latin1'));
  pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
});
const xrefOffset = Buffer.byteLength(pdf, 'latin1');
pdf += `xref\n0 ${objects.length + 1}\n`;
pdf += '0000000000 65535 f \n';
for (let i = 1; i <= objects.length; i += 1) {
  pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
}
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, Buffer.from(pdf, 'latin1'));
console.log(`[cv] placeholder ditulis: ${target} (${fs.statSync(target).size} bytes)`);
