import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, Columns2, Download, ImagePlus, Loader2, Pause, Play, ShieldCheck, SlidersHorizontal, Sparkles,
} from 'lucide-react';
import Brand from './Brand.jsx';
import { ACCEPT_ATTR, loadPhoto } from '../lib/image.js';

const FEATURES = [
  {
    icon: SlidersHorizontal,
    title: 'Precise adjustments',
    body: 'Exposure, brightness, contrast, temperature, saturation and sharpness, each with a one-tap reset.',
  },
  {
    icon: Sparkles,
    title: 'Curated looks',
    body: 'Eleven film- and cinema-inspired filters, previewed live on your own photo and blended to taste.',
  },
  {
    icon: Columns2,
    title: 'Before & after',
    body: 'Drag a split line across the photo to compare against the original, with unlimited undo.',
  },
  {
    icon: Download,
    title: 'Full-resolution export',
    body: 'Download as JPG, PNG or WebP at the original size, with control over quality.',
  },
];

export default function Landing({ onOpen }) {
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const heroRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [playing, setPlaying] = useState(false);
  const userPaused = useRef(false);

  async function handleFile(file) {
    if (!file || busy) return;
    setError('');
    setBusy(true);
    try {
      onOpen(await loadPhoto(file));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  async function trySample() {
    const v = videoRef.current;
    if (!v || v.readyState < 2) {
      setError('The sample is still loading. Try again in a moment.');
      return;
    }
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95));
    handleFile(new File([blob], 'verdant-sample.jpg', { type: 'image/jpeg' }));
  }

  const handleFileRef = useRef(handleFile);
  handleFileRef.current = handleFile;

  // Whole-page drag and drop.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
    const enter = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth += 1;
      setDragging(true);
    };
    const over = (e) => hasFiles(e) && e.preventDefault();
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const drop = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      handleFileRef.current(e.dataTransfer.files[0]);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, []);

  // Hero video: honour reduced motion, pause when offscreen or the tab is hidden.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) userPaused.current = true;
    let visible = true;
    const sync = () => {
      const shouldPlay = visible && !document.hidden && !userPaused.current;
      if (shouldPlay) v.play().catch(() => {});
      else v.pause();
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    io.observe(heroRef.current);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  function toggleVideo() {
    const v = videoRef.current;
    userPaused.current = !v.paused;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }

  const pick = () => inputRef.current?.click();

  return (
    <div className="landing">
      <a className="skip-link" href="#upload">Skip to upload</a>
      <header className="nav">
        <div className="container nav__inner">
          <a href="#top" className="nav__brand" aria-label="Verdant home">
            <Brand />
          </a>
          <nav className="nav__links" aria-label="Main">
            <a href="#features">Features</a>
            <button type="button" className="btn btn--ghost btn--sm" onClick={pick}>
              Open a photo
            </button>
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="hero" ref={heroRef} aria-labelledby="hero-title">
          <div className="hero__media" aria-hidden="true">
            <video
              ref={videoRef}
              className="hero__video"
              src="/video.mp4"
              muted
              loop
              playsInline
              preload="auto"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onLoadedData={(e) => {
                if (e.currentTarget.paused && e.currentTarget.currentTime === 0) e.currentTarget.currentTime = 2.4;
              }}
            />
            <div className="hero__scrim" />
          </div>

          <div className="container hero__inner">
            <div className="hero__copy">
              <p className="eyebrow">
                <ShieldCheck size={16} aria-hidden="true" /> Private by design · runs in your browser
              </p>
              <h1 id="hero-title" className="hero__title">
                Edit photos that <em>feel alive.</em>
              </h1>
              <p className="hero__lede">
                Verdant is a fast, focused photo editor. Shape light and color, try film-inspired looks and export in
                full quality. Your photos never leave your device.
              </p>
              <div className="hero__actions">
                <button type="button" className="btn btn--primary btn--lg" onClick={pick} disabled={busy}>
                  {busy ? <Loader2 className="spin" size={20} aria-hidden="true" /> : <ImagePlus size={20} aria-hidden="true" />}
                  {busy ? 'Opening…' : 'Upload a photo'}
                </button>
                <button type="button" className="btn btn--ghost btn--lg" onClick={trySample} disabled={busy}>
                  Try a sample <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              id="upload"
              className={`dropzone${dragging ? ' is-dragging' : ''}${error ? ' has-error' : ''}`}
              role="button"
              tabIndex={0}
              aria-describedby="dropzone-help dropzone-error"
              aria-busy={busy}
              onClick={pick}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  pick();
                }
              }}
            >
              <div className="dropzone__icon" aria-hidden="true">
                {busy ? <Loader2 className="spin" size={28} /> : <ImagePlus size={28} />}
              </div>
              <p className="dropzone__title">{busy ? 'Preparing your photo…' : 'Drop a photo here'}</p>
              <p id="dropzone-help" className="dropzone__help">
                or <span className="link-like">browse your files</span>. JPG, PNG or WebP.
              </p>
              <p id="dropzone-error" className="dropzone__error" role="alert">
                {error}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="video-toggle"
            onClick={toggleVideo}
            aria-label={playing ? 'Pause background video' : 'Play background video'}
          >
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          </button>
        </section>

        <section id="features" className="features" aria-labelledby="features-title">
          <div className="container">
            <h2 id="features-title" className="section-title">
              Everything you need, nothing in the way.
            </h2>
            <ul className="features__grid">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <li key={title} className="feature">
                  <span className="feature__icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3 className="feature__title">{title}</h3>
                  <p className="feature__body">{body}</p>
                </li>
              ))}
            </ul>
            <div className="cta">
              <p className="cta__text">Ready when you are.</p>
              <button type="button" className="btn btn--primary btn--lg" onClick={pick} disabled={busy}>
                <ImagePlus size={20} aria-hidden="true" /> Upload a photo
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer__inner">
          <Brand size="sm" />
          <p>Edits happen on your device. Nothing is uploaded.</p>
        </div>
      </footer>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        hidden
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {dragging && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-overlay__inner">
            <ImagePlus size={40} />
            <p>Drop to start editing</p>
          </div>
        </div>
      )}
    </div>
  );
}
