import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { renderDefaultOgPng } from '../server/og.js';
import {
  buildRobots,
  buildSitemap,
  escapeHtml,
  normalizeSiteUrl,
  renderHtmlTemplate,
  truncateText,
} from '../server/seo.js';
import { validateProject } from '../server/validation.js';
import { ROOT_DIR, createTestContext, validProjectPayload } from './helpers.js';

let ctx;

beforeEach(() => {
  ctx = createTestContext();
});

afterEach(() => {
  ctx.cleanup();
});

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pngSize(buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function createDraft(overrides = {}) {
  const { data } = validateProject(
    validProjectPayload({
      title: 'Draft Tersembunyi',
      slug: 'draft-tersembunyi',
      published: false,
      ...overrides,
    }),
  );
  return ctx.store.createProject(data);
}

describe('SEO utilities', () => {
  it('truncateText collapses whitespace and cuts at the limit', () => {
    expect(truncateText('  halo   dunia  ', 20)).toBe('halo dunia');
    const long = 'a'.repeat(200);
    const cut = truncateText(long, 50);
    expect(cut.length).toBeLessThanOrEqual(50);
    expect(cut.endsWith('…')).toBe(true);
  });

  it('escapeHtml encodes special characters', () => {
    expect(escapeHtml(`<script>"x" & 'y'</script>`)).toBe(
      '&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;',
    );
  });

  it('normalizeSiteUrl trims whitespace and trailing slashes', () => {
    expect(normalizeSiteUrl(' https://d4nn.dev/// ')).toBe('https://d4nn.dev');
    expect(normalizeSiteUrl('')).toBe('http://localhost:8787');
    expect(normalizeSiteUrl(undefined)).toBe('http://localhost:8787');
  });

  it('renderHtmlTemplate replaces the seo block or falls back to </head>', () => {
    const template =
      '<head><!--seo:start--><title>lama</title><!--seo:end--></head>';
    expect(renderHtmlTemplate(template, '<title>baru</title>')).toBe(
      '<head><!--seo:start-->\n    <title>baru</title>\n    <!--seo:end--></head>',
    );

    const legacy = '<head><title>lama</title></head>';
    expect(renderHtmlTemplate(legacy, '<title>baru</title>')).toBe(
      '<head><title>lama</title>    <title>baru</title>\n  </head>',
    );
  });

  it('buildRobots and buildSitemap use the configured site URL', () => {
    const robots = buildRobots('https://d4nn.dev');
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain('Disallow: /api');
    expect(robots).toContain('Sitemap: https://d4nn.dev/sitemap.xml');

    const sitemap = buildSitemap('https://d4nn.dev', [
      {
        slug: 'mono-commerce',
        createdAt: '2026-01-02 03:04:05',
        updatedAt: '2026-02-03T04:05:06.000Z',
      },
      { slug: 'pulse-analytics', createdAt: '2026-01-01 00:00:00', updatedAt: null },
    ]);
    expect(sitemap).toContain('<loc>https://d4nn.dev/</loc>');
    expect(sitemap).toContain('<loc>https://d4nn.dev/work/mono-commerce</loc>');
    expect(sitemap).toContain('<lastmod>2026-02-03</lastmod>');
    expect(sitemap).toContain('<lastmod>2026-01-01</lastmod>');
    expect(sitemap).not.toContain('/admin');
  });
});

describe('robots.txt & sitemap.xml', () => {
  it('serves robots.txt with caching', async () => {
    const res = await request(ctx.app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/plain/);
    expect(res.headers['cache-control']).toBe('public, max-age=3600');
    expect(res.text).toContain('User-agent: *');
    expect(res.text).toContain('Sitemap: https://portfolio.test/sitemap.xml');
  });

  it('serves a sitemap with the home page and every published project', async () => {
    createDraft();
    const res = await request(ctx.app).get('/sitemap.xml');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/xml/);
    expect(res.headers['cache-control']).toBe('public, max-age=300');
    expect(res.text.match(/<url>/g)).toHaveLength(7);
    for (const slug of ['mono-commerce', 'pulse-analytics', 'echo-ai', 'ledger', 'orbit-cli', 'noir-studio']) {
      expect(res.text).toContain(`<loc>https://portfolio.test/work/${slug}</loc>`);
    }
    expect(res.text).not.toContain('draft-tersembunyi');
  });
});

describe('Server-rendered HTML metadata', () => {
  it('injects home meta, Open Graph tags and nonce-protected JSON-LD', async () => {
    const res = await request(ctx.app).get('/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.text.match(/<title>/g)).toHaveLength(1);
    expect(res.text).toContain('<title>D4NN® — Full Stack Developer &amp; Creative Engineer</title>');
    expect(res.text).toContain(
      '<link rel="canonical" href="https://portfolio.test/" />',
    );
    expect(res.text).toContain(
      '<meta property="og:image" content="https://portfolio.test/og/default.png" />',
    );
    expect(res.text).toContain('<meta name="robots" content="index, follow, max-image-preview:large" />');
    expect(res.text).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(res.text).toContain('"@type":"Person"');
    expect(res.text).toContain('"@type":"FAQPage"');
    expect(res.text).toContain('"@type":"WebSite"');
    expect(res.text).not.toContain('"@type":"CreativeWork"');

    const csp = res.headers['content-security-policy'];
    const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    expect(res.text).toContain(
      `<script type="application/ld+json" data-seo-jsonld="true" nonce="${nonce}">`,
    );
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("img-src 'self' data:");
  });

  it('injects project-specific meta and structured data for /work/:slug', async () => {
    const res = await request(ctx.app).get('/work/mono-commerce');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.text).toContain('<title>MONO Commerce — Studi Kasus | D4NN®</title>');
    expect(res.text).toContain(
      '<link rel="canonical" href="https://portfolio.test/work/mono-commerce" />',
    );
    expect(res.text).toContain('<meta property="og:type" content="article" />');
    expect(res.text).toContain(
      '<meta property="og:image" content="https://portfolio.test/og/mono-commerce.png" />',
    );
    expect(res.text).toContain('"@type":"CreativeWork"');
    expect(res.text).toContain('"@type":"BreadcrumbList"');
    expect(res.text).toContain('"@id":"https://portfolio.test/work/mono-commerce#case-study"');
    expect(res.text).not.toContain('"@type":"FAQPage"');
  });

  it('renders an HTML 404 for unknown projects, drafts and unknown pages', async () => {
    createDraft();

    const unknownProject = await request(ctx.app).get('/work/tidak-ada');
    expect(unknownProject.status).toBe(404);
    expect(unknownProject.headers['content-type']).toMatch(/text\/html/);
    expect(unknownProject.text).toContain('<title>Proyek tidak ditemukan — D4NN®</title>');
    expect(unknownProject.text).toContain('<meta name="robots" content="noindex, follow" />');
    expect(unknownProject.text).toContain('<div id="root"></div>');
    expect(unknownProject.text).not.toContain('rel="canonical"');
    expect(unknownProject.text).not.toContain('application/ld+json');

    const draft = await request(ctx.app).get('/work/draft-tersembunyi');
    expect(draft.status).toBe(404);
    expect(draft.text).toContain('Proyek tidak ditemukan — D4NN®');

    const missingPage = await request(ctx.app).get('/halaman-yang-tidak-ada');
    expect(missingPage.status).toBe(404);
    expect(missingPage.headers['content-type']).toMatch(/text\/html/);
    expect(missingPage.text).toContain('<title>Halaman tidak ditemukan — D4NN®</title>');
    expect(missingPage.text).toContain('noindex, follow');
  });

  it('serves the admin shell as noindex without structured data', async () => {
    const res = await request(ctx.app).get('/admin');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.text).toContain('<title>Admin — D4NN®</title>');
    expect(res.text).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(res.text).not.toContain('rel="canonical"');
    expect(res.text).not.toContain('application/ld+json');
    expect(res.text).toContain('<div id="root"></div>');
  });

  it('escapes project content in HTML and JSON-LD to prevent script injection', async () => {
    const { data } = validateProject(
      validProjectPayload({
        title: 'Uji </script><script>alert(1)</script>',
        slug: 'uji-escape',
        subtitle: 'Subjudul <b>aman</b> & terkendali',
      }),
    );
    ctx.store.createProject(data);

    const res = await request(ctx.app).get('/work/uji-escape');
    expect(res.status).toBe(200);
    expect(res.text).not.toContain('<script>alert(1)</script>');
    expect(res.text).toContain('&lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(res.text).toContain('\\u003c/script\\u003e\\u003cscript\\u003ealert(1)');
    expect(res.text.match(/application\/ld\+json/g)).toHaveLength(1);
    expect(res.text).toContain(
      '"name":"Uji \\u003c/script\\u003e\\u003cscript\\u003ealert(1)\\u003c/script\\u003e"',
    );
  });

  it('redirects /index.html to / permanently', async () => {
    const res = await request(ctx.app).get('/index.html');
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('/');
  });

  it('returns a plain 404 for missing static assets instead of the SPA shell', async () => {
    const asset = await request(ctx.app).get('/assets/missing-file.js');
    expect(asset.status).toBe(404);
    expect(asset.headers['content-type']).toMatch(/text\/plain/);
    expect(asset.text).toBe('Tidak ditemukan.');

    const icon = await request(ctx.app).get('/tidak-ada.png');
    expect(icon.status).toBe(404);
    expect(icon.headers['content-type']).toMatch(/text\/plain/);
  });
});

describe('Open Graph images', () => {
  it('serves the static default OG image', async () => {
    const res = await request(ctx.app).get('/og/default.png').buffer(true);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('public, max-age=86400');
    expect(Buffer.isBuffer(res.body)).toBe(true);
    expect(res.body.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
    expect(pngSize(res.body)).toEqual({ width: 1200, height: 630 });
  });

  it('renders a 1200×630 PNG for a published project and caches it', async () => {
    const first = await request(ctx.app).get('/og/mono-commerce.png').buffer(true);
    expect(first.status).toBe(200);
    expect(first.headers['content-type']).toBe('image/png');
    expect(first.headers['cache-control']).toBe('public, max-age=3600');
    expect(Buffer.isBuffer(first.body)).toBe(true);
    expect(first.body.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
    expect(pngSize(first.body)).toEqual({ width: 1200, height: 630 });
    expect(first.body.length).toBeGreaterThan(10_000);

    const second = await request(ctx.app).get('/og/mono-commerce.png').buffer(true);
    expect(second.status).toBe(200);
    expect(second.body.equals(first.body)).toBe(true);
  });

  it('returns 404 for OG images of unknown or draft projects', async () => {
    createDraft();
    for (const slug of ['tidak-ada', 'draft-tersembunyi']) {
      const res = await request(ctx.app).get(`/og/${slug}.png`);
      expect(res.status).toBe(404);
      expect(res.headers['content-type']).toMatch(/text\/plain/);
      expect(res.text).toBe('OG image tidak ditemukan.');
    }
  });

  it('has a dynamic fallback renderer and a committed default OG asset', () => {
    const buffer = renderDefaultOgPng({ siteUrl: 'https://d4nn.dev' });
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
    expect(pngSize(buffer)).toEqual({ width: 1200, height: 630 });

    const committed = path.join(ROOT_DIR, 'public', 'og', 'default.png');
    expect(fs.existsSync(committed)).toBe(true);
    expect(fs.statSync(committed).size).toBeGreaterThan(10_000);
  });
});
