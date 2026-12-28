import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { PageChrome } from '../components/PageChrome';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { notFoundMeta } from '../lib/meta';
import type { Availability } from '../types';

interface NotFoundPageProps {
  availability: Availability;
}

export default function NotFoundPage({ availability }: NotFoundPageProps) {
  useDocumentMeta(notFoundMeta('Halaman tidak ditemukan'));

  return (
    <PageChrome availability={availability}>
      <section className="not-found" aria-labelledby="not-found-title">
        <div className="container not-found__inner">
          <span className="not-found__eyebrow">Error 404 — Halaman hilang</span>
          <div className="not-found__code" aria-hidden="true">
            <span>4</span>
            <span className="not-found__zero" />
            <span>4</span>
          </div>
          <h1 id="not-found-title" className="not-found__title">
            Sepertinya Anda <em>tersesat.</em>
          </h1>
          <p className="not-found__lead">
            Halaman yang Anda cari tidak tersedia, sudah dipindahkan, atau mungkin belum pernah
            ada. Tenang — masih banyak karya menarik untuk dijelajahi.
          </p>
          <div className="not-found__actions">
            <a href="/" className="btn btn--solid" data-cursor="hover">
              <ArrowLeft size={15} strokeWidth={2} />
              Kembali ke beranda
            </a>
            <a href="/#work" className="btn btn--ghost" data-cursor="hover">
              Lihat karya
              <ArrowUpRight size={15} strokeWidth={2} />
            </a>
          </div>
        </div>
      </section>
    </PageChrome>
  );
}
