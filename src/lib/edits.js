// Edit model: manual adjustments, curated filters, and their defaults.

export const ADJUSTMENT_GROUPS = [
  {
    title: 'Light',
    items: [
      { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
      { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
      { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
    ],
  },
  {
    title: 'Color',
    items: [
      { key: 'temperature', label: 'Temperature', min: -100, max: 100, track: 'temperature', hint: ['Cool', 'Warm'] },
      { key: 'saturation', label: 'Saturation', min: -100, max: 100, track: 'saturation' },
    ],
  },
  {
    title: 'Detail',
    items: [{ key: 'sharpness', label: 'Sharpness', min: 0, max: 100 }],
  },
];

export const DEFAULT_ADJUST = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  temperature: 0,
  saturation: 0,
  sharpness: 0,
};

export const DEFAULT_EDITS = {
  adjust: DEFAULT_ADJUST,
  filter: 'none',
  intensity: 100,
};

const BASE = {
  exposure: 0,
  contrast: 1,
  sat: 1,
  mono: 0,
  mul: [1, 1, 1],
  shadow: [0, 0, 0],
  high: [0, 0, 0],
  fade: 0,
  vignette: 0,
  grain: 0,
};

const f = (id, name, params) => ({ id, name, params: { ...BASE, ...params } });

export const FILTERS = [
  f('none', 'Original', {}),
  f('verdant', 'Verdant', {
    sat: 0.95, contrast: 1.08, fade: 0.04, mul: [0.98, 1.03, 0.98],
    shadow: [-0.02, 0.03, 0.02], high: [0.04, 0.03, -0.01], vignette: 0.2,
  }),
  f('cinematic', 'Cinematic', {
    sat: 0.85, contrast: 1.18, fade: 0.03,
    shadow: [-0.04, 0.03, 0.07], high: [0.07, 0.03, -0.04], vignette: 0.3,
  }),
  f('golden', 'Golden', {
    sat: 1.05, contrast: 1.04, mul: [1.06, 1.01, 0.9], fade: 0.07,
    high: [0.03, 0.02, -0.02], grain: 0.07, vignette: 0.15,
  }),
  f('vivid', 'Vivid', { sat: 1.35, contrast: 1.12, exposure: 0.03 }),
  f('moody', 'Moody', {
    sat: 0.72, contrast: 1.12, exposure: -0.18,
    shadow: [-0.02, 0.01, 0.05], high: [0.01, 0, -0.01], vignette: 0.4,
  }),
  f('nordic', 'Nordic', {
    sat: 0.75, contrast: 0.94, fade: 0.06, exposure: 0.08,
    mul: [0.96, 1.0, 1.05], high: [-0.01, 0, 0.02],
  }),
  f('dusk', 'Dusk', {
    contrast: 1.06, mul: [1.02, 0.97, 1.02],
    shadow: [0, -0.01, 0.06], high: [0.07, 0, 0.04], vignette: 0.2,
  }),
  f('vintage', 'Vintage', {
    sat: 0.78, contrast: 0.9, fade: 0.12, mul: [1.07, 1.0, 0.86],
    shadow: [0.03, 0.01, -0.02], grain: 0.1, vignette: 0.3,
  }),
  f('matte', 'Matte', { sat: 0.88, contrast: 0.9, fade: 0.1 }),
  f('noir', 'Noir', { mono: 1, contrast: 1.35, exposure: -0.05, vignette: 0.45, grain: 0.05 }),
  f('silver', 'Silver', { mono: 1, contrast: 0.92, fade: 0.1, mul: [0.98, 1.0, 1.03], grain: 0.09 }),
];

export const FILTER_BY_ID = Object.fromEntries(FILTERS.map((x) => [x.id, x]));

export const sameEdits = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const isDefault = (edits) => sameEdits(edits, DEFAULT_EDITS);
