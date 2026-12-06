import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import Dialog from './Dialog.jsx';
import Slider from './Slider.jsx';
import { downloadBlob, exportPhoto, exportSize } from '../lib/image.js';

const FORMATS = [
  { type: 'image/jpeg', label: 'JPG', ext: 'jpg', note: 'Smaller files, best for sharing' },
  { type: 'image/png', label: 'PNG', ext: 'png', note: 'Lossless, keeps transparency' },
  { type: 'image/webp', label: 'WebP', ext: 'webp', note: 'Modern, small and sharp' },
];

const SIZES = [
  { scale: 1, label: 'Original' },
  { scale: 0.5, label: 'Half' },
  { scale: 0.25, label: 'Quarter' },
];

const baseName = (name) => name.replace(/\.[^.]+$/, '') || 'photo';

export default function ExportDialog({ open, photo, edits, onClose, onDone }) {
  const [format, setFormat] = useState(FORMATS[0]);
  const [quality, setQuality] = useState(92);
  const [scale, setScale] = useState(1);
  const [name, setName] = useState(() => `${baseName(photo.name)}-verdant`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const size = exportSize(photo, scale);
  const lossy = format.type !== 'image/png';

  async function run() {
    setBusy(true);
    setError('');
    try {
      const blob = await exportPhoto(photo, edits, { type: format.type, quality: quality / 100, scale });
      const filename = `${(name.trim() || 'photo').replace(/[\\/:*?"<>|]+/g, '-')}.${format.ext}`;
      downloadBlob(blob, filename);
      onDone(filename, blob.size);
      onClose();
    } catch (e) {
      setError(`Export failed: ${e.message} Try a smaller size or another format.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      title="Export photo"
      labelledBy="export-title"
      onClose={() => !busy && onClose()}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={run} disabled={busy}>
            {busy ? <Loader2 className="spin" size={18} aria-hidden="true" /> : <Download size={18} aria-hidden="true" />}
            {busy ? 'Exporting…' : 'Download'}
          </button>
        </>
      }
    >
      <fieldset className="field">
        <legend className="field__label">Format</legend>
        <div className="segmented" role="radiogroup">
          {FORMATS.map((f) => (
            <label key={f.type} className={`segmented__opt${f === format ? ' is-active' : ''}`}>
              <input type="radio" name="format" checked={f === format} onChange={() => setFormat(f)} />
              {f.label}
            </label>
          ))}
        </div>
        <p className="field__help">{format.note}</p>
      </fieldset>

      {lossy && (
        <div className="field">
          <Slider
            label="Quality"
            value={quality}
            min={40}
            max={100}
            defaultValue={92}
            format={(v) => `${v}%`}
            onChange={setQuality}
            onReset={() => setQuality(92)}
          />
        </div>
      )}

      <fieldset className="field">
        <legend className="field__label">Size</legend>
        <div className="segmented" role="radiogroup">
          {SIZES.map((s) => (
            <label key={s.scale} className={`segmented__opt${s.scale === scale ? ' is-active' : ''}`}>
              <input type="radio" name="size" checked={s.scale === scale} onChange={() => setScale(s.scale)} />
              {s.label}
            </label>
          ))}
        </div>
        <p className="field__help tabular">
          {size.w} × {size.h} px
          {size.limited && ' (reduced to fit your device’s graphics limit)'}
        </p>
      </fieldset>

      <div className="field">
        <label className="field__label" htmlFor="export-name">
          File name
        </label>
        <div className="input-group">
          <input
            id="export-name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            spellCheck={false}
            autoComplete="off"
          />
          <span className="input-group__suffix">.{format.ext}</span>
        </div>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}
