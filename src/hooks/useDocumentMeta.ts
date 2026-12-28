import { useEffect } from 'react';
import { applyDocumentMeta, type DocumentMeta } from '../lib/meta';

/** Keep document head metadata in sync during client-side navigation. */
export function useDocumentMeta(meta: DocumentMeta | null): void {
  const key = meta
    ? `${meta.title}|${meta.description}|${meta.canonical}|${meta.robots}|${meta.ogType}|${meta.ogImage}|${JSON.stringify(meta.jsonLd)}`
    : '';

  useEffect(() => {
    if (!meta) return;
    applyDocumentMeta(meta);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
