import { useId } from 'react';
import { RotateCcw } from 'lucide-react';

export default function Slider({ label, value, min, max, defaultValue = 0, track, hint, onChange, onReset, format }) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  // Bipolar sliders fill from their centre, the rest from the left edge.
  const origin = min < 0 ? ((defaultValue - min) / (max - min)) * 100 : 0;
  const changed = value !== defaultValue;
  const shown = format ? format(value) : value > 0 && min < 0 ? `+${value}` : `${value}`;

  return (
    <div className={`slider${changed ? ' is-changed' : ''}`}>
      <div className="slider__head">
        <label htmlFor={id} className="slider__label">
          {label}
        </label>
        <div className="slider__meta">
          <output htmlFor={id} className="slider__value">
            {shown}
          </output>
          <button
            type="button"
            className="icon-btn icon-btn--xs"
            onClick={onReset}
            disabled={!changed}
            aria-label={`Reset ${label}`}
            title={`Reset ${label}`}
          >
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      <input
        id={id}
        type="range"
        className={`range${track ? ` range--${track}` : ''}`}
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={onReset}
        style={{ '--from': `${Math.min(pct, origin)}%`, '--to': `${Math.max(pct, origin)}%` }}
      />
      {hint && (
        <div className="slider__hint" aria-hidden="true">
          <span>{hint[0]}</span>
          <span>{hint[1]}</span>
        </div>
      )}
    </div>
  );
}
