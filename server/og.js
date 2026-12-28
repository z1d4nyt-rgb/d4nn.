import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { SITE_CONTENT } from './content.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONT_FILES = [
  path.join(__dirname, 'assets', 'fonts', 'Syne-Variable.ttf'),
  path.join(__dirname, 'assets', 'fonts', 'SpaceGrotesk-Variable.ttf'),
];

const WIDTH = 1200;
const HEIGHT = 630;

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function displayHost(siteUrl) {
  try {
    const url = new URL(siteUrl);
    return url.host.replace(/^www\./, '');
  } catch {
    return 'd4nn.dev';
  }
}

function wrapLines(text, maxChars, maxLines) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1];
  kept[maxLines - 1] = last.length > maxChars - 1 ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
  return kept;
}

function baseSvg() {
  return `
  <defs>
    <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
      <path d="M 60 0 L 0 0 0 60" fill="none" stroke="rgba(255,255,255,0.055)" stroke-width="1"/>
    </pattern>
    <radialGradient id="glow" cx="78%" cy="16%" r="68%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.16)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="rgba(5,5,5,0)"/>
      <stop offset="100%" stop-color="rgba(5,5,5,0.92)"/>
    </linearGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#050505"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#grid)"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)"/>
  <rect x="0" y="0" width="${WIDTH}" height="${HEIGHT}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
  `;
}

function cornerMarks() {
  const m = 34;
  const l = 26;
  return `
  <g stroke="rgba(255,255,255,0.55)" stroke-width="2">
    <path d="M ${m} ${m + l} V ${m} H ${m + l}"/>
    <path d="M ${WIDTH - m - l} ${m} H ${WIDTH - m} V ${m + l}"/>
    <path d="M ${WIDTH - m} ${HEIGHT - m - l} V ${HEIGHT - m} H ${WIDTH - m - l}"/>
    <path d="M ${m + l} ${HEIGHT - m} H ${m} V ${HEIGHT - m - l}"/>
  </g>`;
}

function topBar(rightLabel) {
  return `
  <text x="72" y="88" font-family="Syne" font-weight="800" font-size="32" fill="#f4f4f1" letter-spacing="1">D4NN<tspan fill="#f4f4f1" font-size="18" dy="-12">®</tspan></text>
  <text x="186" y="87" font-family="Space Grotesk" font-weight="500" font-size="17" fill="rgba(244,244,241,0.5)" letter-spacing="3">/ PORTOFOLIO</text>
  <text x="${WIDTH - 72}" y="87" text-anchor="end" font-family="Space Grotesk" font-weight="500" font-size="17" fill="rgba(244,244,241,0.62)" letter-spacing="3">${esc(rightLabel)}</text>
  <line x1="72" y1="116" x2="${WIDTH - 72}" y2="116" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>`;
}

function renderPng(svg) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: WIDTH },
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: 'Space Grotesk',
    },
  });
  const rendered = resvg.render();
  return rendered.asPng();
}

export function renderDefaultOgPng({ siteUrl = 'http://localhost:8787' } = {}) {
  const host = displayHost(siteUrl);
  const availability = SITE_CONTENT.availability;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  ${baseSvg()}
  <text x="760" y="520" font-family="Syne" font-weight="800" font-size="360" fill="rgba(255,255,255,0.035)" letter-spacing="-8">04</text>
  ${cornerMarks()}
  ${topBar('FULL STACK DEVELOPER')}

  <text x="72" y="196" font-family="Space Grotesk" font-weight="500" font-size="19" fill="rgba(244,244,241,0.58)" letter-spacing="4">PORTFOLIO — VOL. 04 / 2026</text>

  <text x="68" y="340" font-family="Syne" font-weight="800" font-size="176" fill="#f4f4f1" letter-spacing="-5">D4NN<tspan font-size="72" dy="-94">®</tspan></text>
  <text x="72" y="432" font-family="Syne" font-weight="800" font-size="76" fill="none" stroke="#f4f4f1" stroke-width="2.4" letter-spacing="1">FULL STACK</text>
  <text x="620" y="432" font-family="Syne" font-weight="600" font-size="50" fill="rgba(244,244,241,0.82)">developer</text>
  <text x="882" y="432" font-family="Syne" font-weight="800" font-size="50" fill="#f4f4f1">&amp;</text>
  <text x="72" y="488" font-family="Space Grotesk" font-weight="400" font-size="27" fill="rgba(244,244,241,0.66)">creative engineer — dari pixel sampai production.</text>

  <line x1="72" y1="530" x2="${WIDTH - 72}" y2="530" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
  <circle cx="82" cy="568" r="5" fill="#f4f4f1"/>
  <text x="102" y="575" font-family="Space Grotesk" font-weight="500" font-size="20" fill="rgba(244,244,241,0.78)">${esc(availability.label)}</text>
  <text x="${WIDTH - 72}" y="575" text-anchor="end" font-family="Space Grotesk" font-weight="500" font-size="20" fill="rgba(244,244,241,0.6)" letter-spacing="1">${esc(host)}</text>
</svg>`;
  return renderPng(svg);
}

export function renderProjectOgPng(project, { siteUrl = 'http://localhost:8787' } = {}) {
  const title = String(project.title || 'Proyek').trim();
  const titleSize = title.length <= 14 ? 122 : title.length <= 24 ? 98 : 78;
  const maxChars = Math.max(10, Math.floor(1050 / (titleSize * 0.66)));
  const titleLines = wrapLines(title, maxChars, 3);
  const lineHeight = Math.round(titleSize * 1.02);
  const startY = Math.max(250, 330 - (titleLines.length - 1) * 34);
  const titleSvg = titleLines
    .map(
      (line, index) =>
        `<text x="68" y="${startY + index * lineHeight}" font-family="Syne" font-weight="800" font-size="${titleSize}" fill="#f4f4f1" letter-spacing="-3">${esc(line)}</text>`,
    )
    .join('\n  ');

  const subtitle = wrapLines(project.subtitle || project.summary || '', 84, 2);
  const subtitleY = startY + titleLines.length * lineHeight + 6;
  const subtitleSvg = subtitle
    .map(
      (line, index) =>
        `<text x="72" y="${subtitleY + index * 35}" font-family="Space Grotesk" font-weight="400" font-size="27" fill="rgba(244,244,241,0.66)">${esc(line)}</text>`,
    )
    .join('\n  ');

  const metrics = Array.isArray(project.metrics) ? project.metrics.slice(0, 3) : [];
  const metricsSvg = metrics
    .map((metric, index) => {
      const x = 72 + index * 210;
      return `
    <text x="${x}" y="532" font-family="Syne" font-weight="800" font-size="34" fill="#f4f4f1">${esc(metric.value)}</text>
    <text x="${x}" y="560" font-family="Space Grotesk" font-weight="500" font-size="15" fill="rgba(244,244,241,0.55)" letter-spacing="1.2">${esc(String(metric.label).toUpperCase().slice(0, 26))}</text>`;
    })
    .join('');

  const host = displayHost(siteUrl);
  const footerRight = `${host}/work/${project.slug}`;
  const eyebrow = `${String(project.category || '').toUpperCase()} — ${project.year || ''}`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  ${baseSvg()}
  <text x="760" y="560" font-family="Syne" font-weight="800" font-size="330" fill="rgba(255,255,255,0.035)" letter-spacing="-8">${esc(String(project.year || '20').slice(-2))}</text>
  ${cornerMarks()}
  ${topBar('STUDI KASUS')}

  <text x="72" y="182" font-family="Space Grotesk" font-weight="500" font-size="19" fill="rgba(244,244,241,0.62)" letter-spacing="4">${esc(eyebrow)}</text>
  ${titleSvg}
  ${subtitleSvg}

  <rect x="0" y="380" width="${WIDTH}" height="250" fill="url(#fade)"/>
  <line x1="72" y1="482" x2="${WIDTH - 72}" y2="482" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
  ${metricsSvg}
  <text x="${WIDTH - 72}" y="577" text-anchor="end" font-family="Space Grotesk" font-weight="500" font-size="17" fill="rgba(244,244,241,0.55)" letter-spacing="0.5">${esc(footerRight)}</text>
  <text x="${WIDTH - 72}" y="208" text-anchor="end" font-family="Space Grotesk" font-weight="500" font-size="17" fill="rgba(244,244,241,0.5)" letter-spacing="2">D4NN®</text>
</svg>`;
  return renderPng(svg);
}

const cache = new Map();
const MAX_CACHE = 64;

export function renderProjectOgCached(project, options = {}) {
  const key = `${project.slug}|${project.updatedAt || ''}|${project.title}|${project.subtitle}|${project.year}|${project.category}|${options.siteUrl || ''}`;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const png = renderProjectOgPng(project, options);
  cache.set(key, png);
  while (cache.size > MAX_CACHE) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  return png;
}
