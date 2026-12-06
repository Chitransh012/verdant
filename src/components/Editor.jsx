import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Columns2, Download, Eye, Redo2, RotateCcw, SlidersHorizontal, Sparkles, Undo2,
} from 'lucide-react';
import Brand from './Brand.jsx';
import Slider from './Slider.jsx';
import FilterGrid from './FilterGrid.jsx';
import ExportDialog from './ExportDialog.jsx';
import Dialog from './Dialog.jsx';
import { Renderer } from '../lib/renderer.js';
import { scaleTo } from '../lib/image.js';
import { useHistory } from '../lib/useHistory.js';
import { ADJUSTMENT_GROUPS, DEFAULT_ADJUST, DEFAULT_EDITS, FILTERS, isDefault } from '../lib/edits.js';

const PREVIEW_EDGE = 2560;
const THUMB_EDGE = 220;
const isMac = typeof navigator !== 'undefined' && /Mac|iP(hone|ad)/.test(navigator.platform);
const MOD = isMac ? '⌘' : 'Ctrl';

const formatBytes = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`);

export default function Editor({ photo, onClose }) {
  const history = useHistory(DEFAULT_EDITS);
  const edits = history.present;

  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const rendererRef = useRef(null);
  const frame = useRef(0);

  const [tab, setTab] = useState('adjust');
  const [fit, setFit] = useState({ w: 0, h: 0 });
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(0.5);
  const [holdOriginal, setHoldOriginal] = useState(false);
  const [thumbs, setThumbs] = useState({});
  const [exportOpen, setExportOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [glError, setGlError] = useState('');

  const preview = useMemo(() => scaleTo(photo.bitmap, PREVIEW_EDGE), [photo]);

  // WebGL renderer bound to the stage canvas.
  useEffect(() => {
    try {
      const r = new Renderer(canvasRef.current);
      const src = Math.max(preview.width, preview.height) > r.maxTextureSize ? scaleTo(preview, r.maxTextureSize) : preview;
      r.setImage(src);
      rendererRef.current = r;
    } catch (e) {
      setGlError(e.message);
    }
    return () => {
      rendererRef.current?.dispose({ lose: false });
      rendererRef.current = null;
    };
  }, [preview]);

  // Fit the canvas inside the stage, keeping aspect ratio.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const measure = () => {
      const pad = window.innerWidth < 640 ? 16 : 40;
      const sw = Math.max(1, stage.clientWidth - pad * 2);
      const sh = Math.max(1, stage.clientHeight - pad * 2);
      const s = Math.min(sw / photo.width, sh / photo.height);
      setFit({ w: Math.floor(photo.width * s), h: Math.floor(photo.height * s) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [photo]);

  const effectiveSplit = holdOriginal ? 2 : compare ? split : -1;

  // Draw on the next frame whenever anything visible changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    const r = rendererRef.current;
    if (!r || !fit.w) return undefined;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.min(Math.round(fit.w * dpr), r.texW);
    const bh = Math.max(1, Math.round((bw * fit.h) / fit.w));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => r.render(edits, { split: effectiveSplit }));
    return () => cancelAnimationFrame(frame.current);
  }, [edits, effectiveSplit, fit]);

  // Live filter thumbnails, reflecting the current adjustments.
  const thumbSource = useMemo(() => scaleTo(preview, THUMB_EDGE), [preview]);
  const thumbRenderer = useRef(null);
  useEffect(() => {
    const c = document.createElement('canvas');
    c.width = thumbSource.width;
    c.height = thumbSource.height;
    try {
      const r = new Renderer(c, { preserve: true });
      r.setImage(thumbSource);
      thumbRenderer.current = r;
    } catch {
      thumbRenderer.current = null;
    }
    return () => {
      thumbRenderer.current?.dispose();
      thumbRenderer.current = null;
    };
  }, [thumbSource]);

  const adjustKey = JSON.stringify(edits.adjust);
  useEffect(() => {
    const t = setTimeout(() => {
      const r = thumbRenderer.current;
      if (!r) return;
      const adjust = JSON.parse(adjustKey);
      const next = {};
      for (const f of FILTERS) {
        r.render({ adjust, filter: f.id, intensity: 100 });
        next[f.id] = r.canvas.toDataURL('image/jpeg', 0.85);
      }
      setThumbs(next);
    }, 160);
    return () => clearTimeout(t);
  }, [adjustKey, thumbSource]);

  // Toast auto-dismiss.
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const setAdjust = useCallback(
    (key, value, commit = false) => history.set((s) => ({ ...s, adjust: { ...s.adjust, [key]: value } }), { commit }),
    [history],
  );

  const resetAll = () => {
    history.set(DEFAULT_EDITS, { commit: true });
    setToast('All edits reset. Press Undo to bring them back.');
  };

  const requestClose = () => {
    if (isDefault(edits)) onClose();
    else setConfirmOpen(true);
  };

  // Keyboard shortcuts.
  useEffect(() => {
    const typing = (el) => el && (el.tagName === 'INPUT' && el.type !== 'range' ? true : el.isContentEditable || el.tagName === 'TEXTAREA');
    const down = (e) => {
      if (exportOpen || confirmOpen) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) history.redo();
        else history.undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        history.redo();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setExportOpen(true);
      } else if (e.key === '\\' && !typing(document.activeElement)) {
        setHoldOriginal(true);
      }
    };
    const up = (e) => {
      if (e.key === '\\') setHoldOriginal(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [history, exportOpen, confirmOpen]);

  // Split-line dragging.
  const wrapRef = useRef(null);
  const dragSplit = (e) => {
    const rect = wrapRef.current.getBoundingClientRect();
    setSplit(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
  };

  const dims = `${photo.width} × ${photo.height}`;

  return (
    <div className="editor">
      <header className="toolbar">
        <div className="toolbar__group">
          <button type="button" className="icon-btn" onClick={requestClose} aria-label="Close photo" title="Close photo">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <Brand size="sm" />
          <span className="toolbar__divider" aria-hidden="true" />
          <p className="toolbar__file">
            <span className="toolbar__name" title={photo.name}>
              {photo.name}
            </span>
            <span className="toolbar__dims tabular">{dims}</span>
          </p>
        </div>

        <div className="toolbar__group toolbar__actions">
          <button
            type="button"
            className="icon-btn"
            onClick={history.undo}
            disabled={!history.canUndo}
            aria-label="Undo"
            title={`Undo (${MOD}+Z)`}
          >
            <Undo2 size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={history.redo}
            disabled={!history.canRedo}
            aria-label="Redo"
            title={`Redo (${MOD}+Shift+Z)`}
          >
            <Redo2 size={20} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn--ghost btn--sm hide-sm" onClick={resetAll} disabled={isDefault(edits)}>
            <RotateCcw size={16} aria-hidden="true" /> Reset all
          </button>
          <span className="toolbar__divider hide-sm" aria-hidden="true" />
          <button
            type="button"
            className="icon-btn"
            aria-label="Hold to view original"
            title="Hold to view original (\)"
            onPointerDown={() => setHoldOriginal(true)}
            onPointerUp={() => setHoldOriginal(false)}
            onPointerLeave={() => setHoldOriginal(false)}
            onPointerCancel={() => setHoldOriginal(false)}
            onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setHoldOriginal(true)}
            onKeyUp={() => setHoldOriginal(false)}
          >
            <Eye size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`btn btn--ghost btn--sm${compare ? ' is-on' : ''}`}
            aria-pressed={compare}
            onClick={() => setCompare((c) => !c)}
          >
            <Columns2 size={16} aria-hidden="true" /> <span className="hide-sm">Compare</span>
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setExportOpen(true)} title={`Export (${MOD}+S)`}>
            <Download size={16} aria-hidden="true" /> Export
          </button>
        </div>
      </header>

      <div className="workspace">
        <main className="stage" ref={stageRef} aria-label="Photo preview">
          {glError ? (
            <p className="stage__error" role="alert">
              {glError} Verdant needs WebGL to edit photos. Try an up-to-date Chrome, Edge, Firefox or Safari.
            </p>
          ) : (
            <div
              ref={wrapRef}
              className={`canvas-wrap${compare ? ' is-comparing' : ''}`}
              style={{ width: fit.w, height: fit.h }}
              onPointerDown={(e) => {
                if (!compare) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragSplit(e);
              }}
              onPointerMove={(e) => compare && e.buttons && dragSplit(e)}
            >
              <canvas ref={canvasRef} className="canvas" role="img" aria-label={`Edited preview of ${photo.name}`} />
              {compare && !holdOriginal && (
                <>
                  <span className="compare-tag compare-tag--before">Before</span>
                  <span className="compare-tag compare-tag--after">After</span>
                  <div
                    className="split"
                    style={{ left: `${split * 100}%` }}
                    role="slider"
                    tabIndex={0}
                    aria-label="Before and after divider"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(split * 100)}
                    aria-valuetext={`${Math.round(split * 100)}% original`}
                    onKeyDown={(e) => {
                      const step = e.shiftKey ? 0.1 : 0.02;
                      if (e.key === 'ArrowLeft') setSplit((s) => Math.max(0, s - step));
                      else if (e.key === 'ArrowRight') setSplit((s) => Math.min(1, s + step));
                      else if (e.key === 'Home') setSplit(0);
                      else if (e.key === 'End') setSplit(1);
                      else return;
                      e.preventDefault();
                    }}
                  >
                    <span className="split__handle" aria-hidden="true">
                      <Columns2 size={16} />
                    </span>
                  </div>
                </>
              )}
              {holdOriginal && <span className="compare-tag compare-tag--center">Original</span>}
            </div>
          )}
        </main>

        <aside className="panel" aria-label="Editing tools">
          <div className="tabs" role="tablist" aria-label="Tool sets">
            <button
              type="button"
              role="tab"
              id="tab-adjust"
              aria-selected={tab === 'adjust'}
              aria-controls="panel-adjust"
              className="tab"
              onClick={() => setTab('adjust')}
            >
              <SlidersHorizontal size={16} aria-hidden="true" /> Adjust
            </button>
            <button
              type="button"
              role="tab"
              id="tab-filters"
              aria-selected={tab === 'filters'}
              aria-controls="panel-filters"
              className="tab"
              onClick={() => setTab('filters')}
            >
              <Sparkles size={16} aria-hidden="true" /> Filters
            </button>
          </div>

          <div className="panel__scroll">
            <div id="panel-adjust" role="tabpanel" aria-labelledby="tab-adjust" hidden={tab !== 'adjust'}>
              {ADJUSTMENT_GROUPS.map((g) => (
                <section key={g.title} className="group" aria-labelledby={`group-${g.title}`}>
                  <h3 id={`group-${g.title}`} className="group__title">
                    {g.title}
                  </h3>
                  {g.items.map((item) => (
                    <Slider
                      key={item.key}
                      label={item.label}
                      min={item.min}
                      max={item.max}
                      track={item.track}
                      hint={item.hint}
                      value={edits.adjust[item.key]}
                      onChange={(v) => setAdjust(item.key, v)}
                      onReset={() => setAdjust(item.key, DEFAULT_ADJUST[item.key], true)}
                    />
                  ))}
                </section>
              ))}
            </div>

            <div id="panel-filters" role="tabpanel" aria-labelledby="tab-filters" hidden={tab !== 'filters'}>
              <FilterGrid
                value={edits.filter}
                intensity={edits.intensity}
                thumbs={thumbs}
                onSelect={(id) => history.set((s) => ({ ...s, filter: id, intensity: s.filter === id ? s.intensity : 100 }), { commit: true })}
                onIntensity={(v) => history.set((s) => ({ ...s, intensity: v }))}
                onIntensityReset={() => history.set((s) => ({ ...s, intensity: 100 }), { commit: true })}
              />
            </div>
          </div>

          <div className="panel__foot show-sm">
            <button type="button" className="btn btn--ghost btn--block" onClick={resetAll} disabled={isDefault(edits)}>
              <RotateCcw size={16} aria-hidden="true" /> Reset all
            </button>
          </div>
        </aside>
      </div>

      <ExportDialog
        open={exportOpen}
        photo={photo}
        edits={edits}
        onClose={() => setExportOpen(false)}
        onDone={(name, bytes) => setToast(`Saved ${name} (${formatBytes(bytes)}).`)}
      />

      <Dialog
        open={confirmOpen}
        title="Close this photo?"
        labelledBy="confirm-title"
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setConfirmOpen(false)}>
              Keep editing
            </button>
            <button type="button" className="btn btn--danger" onClick={onClose}>
              Discard edits
            </button>
          </>
        }
      >
        <p className="dialog__text">Your edits haven’t been exported. Closing will discard them.</p>
      </Dialog>

      <div className="toast-region" aria-live="polite">
        {toast && <div className="toast">{toast}</div>}
      </div>
    </div>
  );
}
