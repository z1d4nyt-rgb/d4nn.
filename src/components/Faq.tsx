import { useState } from 'react';
import { ArrowUpRight, Plus } from 'lucide-react';
import { FAQ_ITEMS } from '../lib/site';

/**
 * FAQ accordion. Answers are mirrored in JSON-LD (FAQPage) by both the
 * Express renderer (server/seo.js) and the client head manager (src/lib/meta.ts).
 */
export function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (index: number) => {
    setOpenIndex((current) => (current === index ? null : index));
  };

  return (
    <section id="faq" className="section faq" aria-labelledby="faq-title">
      <div className="container">
        <div className="faq__layout">
          <div className="faq__intro">
            <header className="section-head" data-reveal>
              <div className="section-head__top">
                <span>07 / FAQ</span>
                <span>(Jawaban sebelum Anda bertanya)</span>
              </div>
              <div className="section-head__main">
                <h2 id="faq-title" className="section-title">
                  Masih ragu? <em>Cek dulu.</em>
                </h2>
                <p className="section-head__desc">
                  Pertanyaan yang paling sering muncul soal proses, biaya, dan cara kerja sama.
                </p>
              </div>
            </header>

            <div className="faq__cta" data-reveal="fade">
              <p>Pertanyaan Anda belum ada di daftar?</p>
              <a href="#contact" className="faq__cta-link" data-cursor="hover">
                <span>Tanya langsung ke D4NN</span>
                <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </a>
            </div>
          </div>

          <ul className="faq__list" data-reveal="fade">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = openIndex === index;
              const triggerId = `faq-trigger-${index}`;
              const panelId = `faq-panel-${index}`;
              return (
                <li key={item.question} className={`faq__item ${isOpen ? 'is-open' : ''}`}>
                  <h3 className="faq__question">
                    <button
                      type="button"
                      id={triggerId}
                      className="faq__trigger"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggle(index)}
                      data-cursor="hover"
                    >
                      <span className="faq__num">{String(index + 1).padStart(2, '0')}</span>
                      <span className="faq__label">{item.question}</span>
                      <span className="faq__icon" aria-hidden="true">
                        <Plus size={18} strokeWidth={1.75} />
                      </span>
                    </button>
                  </h3>
                  <div
                    id={panelId}
                    className="faq__answer"
                    role="region"
                    aria-labelledby={triggerId}
                    inert={!isOpen}
                  >
                    <div className="faq__answer-inner">
                      <p>{item.answer}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
