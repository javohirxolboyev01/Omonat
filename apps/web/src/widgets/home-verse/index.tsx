import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HOME_VERSE, type Language, pickLocalized } from '@topdim/constants';

const CHAR_DELAY_MS = 45;

// Type the verse once per app session; coming back to the home page shows it in full.
let typedThisSession = false;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function useTypewriter(text: string): { shown: string; done: boolean } {
  const chars = Array.from(text);
  const skip = typedThisSession || prefersReducedMotion();
  const [count, setCount] = useState(skip ? chars.length : 0);

  useEffect(() => {
    if (count >= chars.length) {
      typedThisSession = true;
      return;
    }
    const id = window.setTimeout(() => setCount((c) => c + 1), CHAR_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [count, chars.length]);

  return { shown: chars.slice(0, count).join(''), done: count >= chars.length };
}

export function HomeVerse() {
  const { i18n } = useTranslation();
  const lang = i18n.language as Language;
  const text = `«${pickLocalized(HOME_VERSE.text, lang)}»`;
  const source = pickLocalized(HOME_VERSE.source, lang);
  const { shown, done } = useTypewriter(text);

  return (
    <figure
      className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#10935f] via-[#0b7350] to-[#064e3b] p-[1.5px] shadow-[0_18px_40px_-20px_rgba(6,78,59,0.8)]"
      aria-label={`${text} — ${source}`}
    >
      {/* Gold hairline frame inside the card. */}
      <div className="relative overflow-hidden rounded-[26.5px] px-5 pt-5 pb-4 text-white">
        <span aria-hidden className="bg-girih-light pointer-events-none absolute inset-0 opacity-[0.07]" />
        <span aria-hidden className="pointer-events-none absolute inset-2 rounded-[22px] border border-[#e2c27a]/35" />
        <span aria-hidden className="pointer-events-none absolute -top-16 -right-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" />

        <div aria-hidden className="relative mb-3 flex items-center justify-center gap-3 text-[#e2c27a]">
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#e2c27a]/70" />
          <svg width="18" height="18" viewBox="0 0 24 24">
            <path fill="currentColor" d="M12 1.5 22.5 12 12 22.5 1.5 12z" />
            <path fill="currentColor" d="M4.6 4.6h14.8v14.8H4.6z" />
            <circle cx="12" cy="12" r="2.6" fill="#0b7350" />
          </svg>
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#e2c27a]/70" />
        </div>

        {/* The invisible full text reserves the final height, so nothing below jumps while typing. */}
        <blockquote aria-hidden className="relative grid text-center font-serif text-[18px] leading-relaxed font-medium italic">
          <span className="invisible col-start-1 row-start-1">{text}</span>
          <span className="col-start-1 row-start-1">
            {shown}
            {!done ? <span className="animate-caret ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] bg-[#e2c27a]" /> : null}
          </span>
        </blockquote>

        <figcaption
          aria-hidden
          className={`relative mt-3 text-center text-[12px] font-semibold tracking-[0.08em] text-[#e2c27a] transition-opacity duration-500 ${done ? 'opacity-100' : 'opacity-0'}`}
        >
          {source}
        </figcaption>
      </div>
    </figure>
  );
}
