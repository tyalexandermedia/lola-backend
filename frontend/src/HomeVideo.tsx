/**
 * The 60-second video, with the real Get my price button on it.
 *
 * Dec 29 (v7): Ty found the old video blurry and its words hard to read. The
 * old site files were 720 px wide at about half a megabit, shown 275 px wide on
 * a phone. This is one 4:5 cut, 1080x1350, that fills a phone's width at its
 * full sharpness and sits beside the headline on a computer. The bottom of the
 * picture is left empty for the button and the top right for the sound button,
 * so nothing covers the words. A tap on the picture turns the sound on, then
 * pauses and plays.
 *
 * Fast on a phone: nothing downloads until the video scrolls into view
 * (preload="none" plus a poster). It never autoplays for people who ask for
 * reduced motion or data saving; they get the poster and a play button.
 *
 * The /for/<company> pages (scripts/price-pages.mjs) use the same file. Source
 * and build notes: tell whoever re-cuts it to keep those two areas clear.
 */
import { useEffect, useRef, useState } from 'react';

import { track } from './analytics';

const SRC = '/video/coach-ty-leads-home.mp4';
const POSTER = '/video/coach-ty-leads-home-poster.webp';

const LINES: ReadonlyArray<string> = [
  'My first soft wash client got 20 paid jobs, $15,109 in 10 weeks. All through the website I built.',
  'Homeowners want a price tonight, not a callback tomorrow.',
  'They pick the job, see your price and book a day. The job lands on your phone.',
  "While you're on a roof, missed calls get a text back, every lead goes to your phone, and reviews get asked for.",
  "What's one more job a month worth to you? My first client's average paid job: $755.",
  "I won't promise a number of leads. I promise the work gets done.",
  'You do the jobs. I run the marketing that brings them in. From $497 a month plus setup.',
];

export default function HomeVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const heard = useRef(false); // sound was turned on once: it has already restarted
  const stopped = useRef(false); // paused by the viewer: don't restart on scroll

  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === 'undefined') return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (reduce || saveData) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (!stopped.current && !v.ended) v.play().catch(() => { /* autoplay refused: the play button stays */ });
        } else {
          v.pause();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  function log(action: string) {
    try { track('home_video', { action }); } catch { /* noop */ }
  }

  function setMuted(muted: boolean) {
    const v = ref.current;
    if (!v) return;
    v.muted = muted;
    setSound(!muted);
    if (!muted) {
      v.loop = false;
      if (!heard.current) { heard.current = true; v.currentTime = 0; log('sound_on'); }
      stopped.current = false;
      v.play().catch(() => { /* noop */ });
    }
  }

  function tapPicture() {
    const v = ref.current;
    if (!v) return;
    if (!heard.current) { setMuted(false); return; }
    if (v.paused) { stopped.current = false; v.play().catch(() => { /* noop */ }); } else { stopped.current = true; v.pause(); }
  }

  return (
    <div className="mx-auto w-full max-w-[460px]">
      <div id="home-video" className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-[#F4D47C]/30 bg-[#0C0D12] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]">
        <video
          ref={ref}
          src={SRC}
          poster={POSTER}
          width={1080}
          height={1350}
          muted
          loop
          playsInline
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => log('finished')}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (bar.current && v.duration) bar.current.style.transform = `scaleX(${v.currentTime / v.duration})`;
          }}
          aria-label="Coach Ty Leads in 60 seconds: how the website gets soft wash owners paid jobs"
          className="block h-full w-full object-cover"
        />

        <button
          type="button"
          onClick={tapPicture}
          aria-label={playing ? (sound ? 'Pause the video' : 'Play the video with sound') : 'Play the video'}
          className="absolute inset-0 flex cursor-pointer items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#F4D47C]"
        >
          {!playing && (
            <span aria-hidden className="mb-[22%] flex h-[76px] w-[76px] items-center justify-center rounded-full bg-black/70 ring-2 ring-[#F4D47C]">
              <svg viewBox="0 0 24 24" className="ml-1 h-8 w-8" fill="#F4D47C"><path d="M7 4.5v15l12.5-7.5z" /></svg>
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setMuted(sound)}
          className="absolute right-3 top-3 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-black/75 px-4 text-[14px] font-semibold text-[#FFFFFF] ring-1 ring-[#F4D47C]/50 transition hover:bg-black/90"
        >
          <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="#F4D47C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 5 6 9H3v6h3l5 4V5z" />
            {sound ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></>}
          </svg>
          {sound ? 'Sound off' : 'Tap for sound'}
        </button>

        <a
          href="/price"
          onClick={() => { try { track('home_cta_click', { location: 'video', cta: 'price' }); } catch { /* noop */ } }}
          className="group absolute inset-x-4 bottom-5 inline-flex min-h-[54px] items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-gold via-gold-bright to-gold text-[16px] font-bold uppercase tracking-[0.04em] text-on-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_20px_rgba(212,175,55,0.28)] transition active:scale-[0.99]"
        >
          Get my price
          <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
        </a>

        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
          <span ref={bar} className="block h-full origin-left bg-[#F4D47C]" style={{ transform: 'scaleX(0)' }} />
        </span>
      </div>

      <details className="mt-3 text-center">
        <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center text-[14px] text-[#AEB5C2] underline decoration-[#AEB5C2]/40 underline-offset-4 hover:text-[#FFFFFF] [&::-webkit-details-marker]:hidden">
          Read it instead
        </summary>
        <div className="space-y-2.5 pt-2 text-left">
          {LINES.map((l) => (
            <p key={l} className="text-[15px] leading-[1.6] text-[#C9CED8]">{l}</p>
          ))}
        </div>
      </details>
    </div>
  );
}
