import { FAQ_ITEMS, SITE_IDENTITY } from './content.js';

export function normalizeSiteUrl(raw) {
  const value = typeof raw === 'string' && raw.trim() ? raw.trim() : 'http://localhost:8787';
  return value.replace(/\/+$/, '');
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function truncateText(value, max = 155) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function personNode(siteUrl) {
  const sameAs = SITE_IDENTITY.socials
    .map((social) => social.href)
    .filter((href) => /^https?:\/\//i.test(href));
  return {
    '@type': 'Person',
    '@id': `${siteUrl}/#person`,
    name: SITE_IDENTITY.name,
    url: `${siteUrl}/`,
    email: `mailto:${SITE_IDENTITY.email}`,
    jobTitle: SITE_IDENTITY.role,
    description:
      'Full stack developer & creative engineer asal Indonesia yang membangun web app, SaaS, dan pengalaman digital yang cepat, indah, dan siap skala.',
    knowsAbout: [
      'Web Development',
      'Full Stack Engineering',
      'React',
      'TypeScript',
      'Node.js',
      'UI/UX Engineering',
      'Creative Development',
      'Cloud & DevOps',
    ],
    sameAs,
  };
}

export function buildHomeMeta(siteUrl) {
  const url = `${siteUrl}/`;
  const title = 'D4NN® — Full Stack Developer & Creative Engineer';
  const description =
    'Portofolio D4NN — full stack developer & creative engineer. Membangun web app, SaaS, dan pengalaman digital yang cepat, indah, dan siap skala.';
  const image = `${siteUrl}/og/default.png`;
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      personNode(siteUrl),
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url,
        name: 'D4NN® — Portfolio',
        description,
        inLanguage: 'id-ID',
        publisher: { '@id': `${siteUrl}/#person` },
      },
      {
        '@type': 'FAQPage',
        '@id': `${siteUrl}/#faq`,
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      },
    ],
  };
  return {
    title,
    description,
    canonical: url,
    robots: 'index, follow, max-image-preview:large',
    ogType: 'website',
    ogImage: image,
    ogImageAlt: 'D4NN® — Full Stack Developer & Creative Engineer',
    jsonLd: graph,
  };
}

export function buildProjectMeta(siteUrl, project) {
  const url = `${siteUrl}/work/${project.slug}`;
  const title = `${project.title} — Studi Kasus | D4NN®`;
  const description = truncateText(
    project.summary || project.subtitle || `${project.title} — studi kasus oleh D4NN.`,
  );
  const image = `${siteUrl}/og/${project.slug}.png`;
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CreativeWork',
        '@id': `${url}#case-study`,
        name: project.title,
        headline: `${project.title} — ${project.subtitle}`,
        description,
        url,
        image,
        genre: project.category,
        keywords: project.stack.join(', '),
        inLanguage: 'id-ID',
        creator: {
          '@type': 'Person',
          '@id': `${siteUrl}/#person`,
          name: SITE_IDENTITY.name,
          url: `${siteUrl}/`,
        },
        dateCreated: project.year,
        datePublished: project.createdAt || undefined,
        dateModified: project.updatedAt || undefined,
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Karya', item: `${siteUrl}/#work` },
          { '@type': 'ListItem', position: 3, name: project.title, item: url },
        ],
      },
    ],
  };
  return {
    title,
    description,
    canonical: url,
    robots: 'index, follow, max-image-preview:large',
    ogType: 'article',
    ogImage: image,
    ogImageAlt: `${project.title} — ${project.category} oleh D4NN`,
    jsonLd: graph,
  };
}

export function buildAdminMeta() {
  return {
    title: 'Admin — D4NN®',
    description: 'Panel admin portofolio D4NN.',
    canonical: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImage: null,
    ogImageAlt: null,
    jsonLd: null,
  };
}

export function buildNotFoundMeta(siteUrl, title = 'Halaman tidak ditemukan') {
  return {
    title: `${title} — D4NN®`,
    description: 'Halaman yang Anda cari tidak tersedia atau sudah dipindahkan.',
    canonical: null,
    robots: 'noindex, follow',
    ogType: 'website',
    ogImage: `${siteUrl}/og/default.png`,
    ogImageAlt: 'D4NN® — Full Stack Developer & Creative Engineer',
    jsonLd: null,
  };
}

/**
 * Render the route-specific <head> block, including CSP-nonce-aware JSON-LD.
 */
export function renderHead(meta, { siteUrl, nonce = '' }) {
  const tags = [];
  tags.push(`<title>${escapeHtml(meta.title)}</title>`);
  tags.push(`<meta name="description" content="${escapeHtml(meta.description)}" />`);
  if (meta.canonical) {
    tags.push(`<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`);
  }
  tags.push(`<meta name="robots" content="${escapeHtml(meta.robots)}" />`);
  tags.push(`<meta property="og:site_name" content="D4NN®" />`);
  tags.push(`<meta property="og:locale" content="id_ID" />`);
  tags.push(`<meta property="og:type" content="${escapeHtml(meta.ogType)}" />`);
  tags.push(`<meta property="og:title" content="${escapeHtml(meta.title)}" />`);
  tags.push(`<meta property="og:description" content="${escapeHtml(meta.description)}" />`);
  if (meta.canonical) {
    tags.push(`<meta property="og:url" content="${escapeHtml(meta.canonical)}" />`);
  }
  if (meta.ogImage) {
    tags.push(`<meta property="og:image" content="${escapeHtml(meta.ogImage)}" />`);
    tags.push('<meta property="og:image:width" content="1200" />');
    tags.push('<meta property="og:image:height" content="630" />');
    if (meta.ogImageAlt) {
      tags.push(`<meta property="og:image:alt" content="${escapeHtml(meta.ogImageAlt)}" />`);
    }
  }
  tags.push('<meta name="twitter:card" content="summary_large_image" />');
  tags.push(`<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`);
  tags.push(`<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`);
  if (meta.ogImage) {
    tags.push(`<meta name="twitter:image" content="${escapeHtml(meta.ogImage)}" />`);
  }
  if (meta.jsonLd) {
    const nonceAttr = nonce ? ` nonce="${escapeHtml(nonce)}"` : '';
    tags.push(
      `<script type="application/ld+json" data-seo-jsonld="true"${nonceAttr}>${jsonForScript(meta.jsonLd)}</script>`,
    );
  }
  return tags.join('\n    ');
}

const SEO_BLOCK_RE = /<!--seo:start-->[\s\S]*?<!--seo:end-->/;

export function renderHtmlTemplate(template, head) {
  if (SEO_BLOCK_RE.test(template)) {
    return template.replace(SEO_BLOCK_RE, `<!--seo:start-->\n    ${head}\n    <!--seo:end-->`);
  }
  return template.replace('</head>', `    ${head}\n  </head>`);
}

export function buildSitemap(siteUrl, projects) {
  const urls = [`${siteUrl}/`];
  const entries = [
    `  <url>\n    <loc>${escapeHtml(urls[0])}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>`,
  ];
  for (const project of projects) {
    const lastmod = (project.updatedAt || project.createdAt || '').slice(0, 10);
    entries.push(
      [
        '  <url>',
        `    <loc>${escapeHtml(`${siteUrl}/work/${project.slug}`)}</loc>`,
        lastmod ? `    <lastmod>${escapeHtml(lastmod)}</lastmod>` : null,
        '    <changefreq>monthly</changefreq>',
        '    <priority>0.8</priority>',
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

export function buildRobots(siteUrl) {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n');
}
