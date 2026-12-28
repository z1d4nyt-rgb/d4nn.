import { FAQ_ITEMS, SITE } from './site';
import type { Project } from '../types';

export interface DocumentMeta {
  title: string;
  description: string;
  canonical: string | null;
  robots: string;
  ogType: 'website' | 'article';
  ogImage: string | null;
  jsonLd: Record<string, unknown> | null;
}

const HOME_TITLE = 'D4NN® — Full Stack Developer & Creative Engineer';
const HOME_DESCRIPTION =
  'Portofolio D4NN — full stack developer & creative engineer. Membangun web app, SaaS, dan pengalaman digital yang cepat, indah, dan siap skala.';

function truncate(value: string, max = 155): string {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

function originFromWindow(): string {
  return typeof window === 'undefined' ? 'http://localhost:8787' : window.location.origin;
}

function personNode(origin: string) {
  const sameAs = SITE.socials
    .map((social) => social.href)
    .filter((href) => /^https?:\/\//i.test(href));
  return {
    '@type': 'Person',
    '@id': `${origin}/#person`,
    name: SITE.name,
    url: `${origin}/`,
    email: `mailto:${SITE.email}`,
    jobTitle: SITE.role,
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

export function homeMeta(origin = originFromWindow()): DocumentMeta {
  const url = `${origin}/`;
  return {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    canonical: url,
    robots: 'index, follow, max-image-preview:large',
    ogType: 'website',
    ogImage: `${origin}/og/default.png`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        personNode(origin),
        {
          '@type': 'WebSite',
          '@id': `${origin}/#website`,
          url,
          name: 'D4NN® — Portfolio',
          description: HOME_DESCRIPTION,
          inLanguage: 'id-ID',
          publisher: { '@id': `${origin}/#person` },
        },
        {
          '@type': 'FAQPage',
          '@id': `${origin}/#faq`,
          mainEntity: FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        },
      ],
    },
  };
}

export function projectMeta(project: Project, origin = originFromWindow()): DocumentMeta {
  const url = `${origin}/work/${project.slug}`;
  const description = truncate(
    project.summary || project.subtitle || `${project.title} — studi kasus oleh D4NN.`,
  );
  return {
    title: `${project.title} — Studi Kasus | D4NN®`,
    description,
    canonical: url,
    robots: 'index, follow, max-image-preview:large',
    ogType: 'article',
    ogImage: `${origin}/og/${project.slug}.png`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CreativeWork',
          '@id': `${url}#case-study`,
          name: project.title,
          headline: `${project.title} — ${project.subtitle}`,
          description,
          url,
          image: `${origin}/og/${project.slug}.png`,
          genre: project.category,
          keywords: project.stack.join(', '),
          inLanguage: 'id-ID',
          creator: {
            '@type': 'Person',
            '@id': `${origin}/#person`,
            name: SITE.name,
            url: `${origin}/`,
          },
          dateCreated: project.year,
          datePublished: project.createdAt || undefined,
          dateModified: project.updatedAt || undefined,
        },
        {
          '@type': 'BreadcrumbList',
          '@id': `${url}#breadcrumb`,
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Karya', item: `${origin}/#work` },
            { '@type': 'ListItem', position: 3, name: project.title, item: url },
          ],
        },
      ],
    },
  };
}

export function notFoundMeta(title = 'Halaman tidak ditemukan', origin = originFromWindow()): DocumentMeta {
  return {
    title: `${title} — D4NN®`,
    description: 'Halaman yang Anda cari tidak tersedia atau sudah dipindahkan.',
    canonical: null,
    robots: 'noindex, follow',
    ogType: 'website',
    ogImage: `${origin}/og/default.png`,
    jsonLd: null,
  };
}

export function adminMeta(): DocumentMeta {
  return {
    title: 'Admin — D4NN®',
    description: 'Panel admin portofolio D4NN.',
    canonical: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImage: null,
    jsonLd: null,
  };
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function removeMeta(attr: 'name' | 'property', key: string): void {
  document.head.querySelectorAll(`meta[${attr}="${key}"]`).forEach((element) => element.remove());
}

export function applyDocumentMeta(meta: DocumentMeta): void {
  document.title = meta.title;

  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', meta.robots);

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (meta.canonical) {
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = meta.canonical;
  } else if (canonical) {
    canonical.remove();
  }

  upsertMeta('property', 'og:site_name', 'D4NN®');
  upsertMeta('property', 'og:locale', 'id_ID');
  upsertMeta('property', 'og:type', meta.ogType);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  if (meta.canonical) {
    upsertMeta('property', 'og:url', meta.canonical);
  } else {
    removeMeta('property', 'og:url');
  }

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);

  if (meta.ogImage) {
    upsertMeta('property', 'og:image', meta.ogImage);
    upsertMeta('property', 'og:image:width', '1200');
    upsertMeta('property', 'og:image:height', '630');
    upsertMeta('name', 'twitter:image', meta.ogImage);
    upsertMeta('property', 'og:image:alt', meta.title);
  } else {
    removeMeta('property', 'og:image');
    removeMeta('property', 'og:image:width');
    removeMeta('property', 'og:image:height');
    removeMeta('property', 'og:image:alt');
    removeMeta('name', 'twitter:image');
  }

  const existingLd = document.head.querySelector<HTMLScriptElement>('script[data-seo-jsonld]');
  if (meta.jsonLd) {
    const script = existingLd ?? document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.seoJsonld = 'true';
    script.textContent = JSON.stringify(meta.jsonLd);
    if (!existingLd) document.head.appendChild(script);
  } else if (existingLd) {
    existingLd.remove();
  }
}
