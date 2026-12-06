import { Check } from 'lucide-react';
import { FILTERS } from '../lib/edits.js';
import Slider from './Slider.jsx';

export default function FilterGrid({ value, intensity, thumbs, onSelect, onIntensity, onIntensityReset }) {
  return (
    <div className="filters">
      <div className={`filters__intensity${value === 'none' ? ' is-hidden' : ''}`}>
        <Slider
          label="Intensity"
          value={intensity}
          min={0}
          max={100}
          defaultValue={100}
          format={(v) => `${v}%`}
          onChange={onIntensity}
          onReset={onIntensityReset}
        />
      </div>
      <div className="filters__grid" role="radiogroup" aria-label="Filters">
        {FILTERS.map((f) => {
          const active = f.id === value;
          return (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={`filter${active ? ' is-active' : ''}`}
              onClick={() => onSelect(f.id)}
            >
              <span className="filter__thumb">
                {thumbs[f.id] ? <img src={thumbs[f.id]} alt="" /> : <span className="skeleton" />}
                {active && (
                  <span className="filter__check" aria-hidden="true">
                    <Check size={14} strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="filter__name">{f.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
