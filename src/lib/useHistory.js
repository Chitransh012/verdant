import { useCallback, useEffect, useReducer } from 'react';
import { sameEdits } from './edits.js';

// `anchor` is the last committed state; `present` may run ahead of it while a
// slider is being dragged. Idle changes are committed after a short pause so a
// single drag becomes one undo step.

function commitIfDirty(s) {
  if (sameEdits(s.present, s.anchor)) return s;
  return { past: [...s.past, s.anchor].slice(-100), anchor: s.present, present: s.present, future: [] };
}

function reducer(s, a) {
  switch (a.type) {
    case 'set': {
      const next = typeof a.value === 'function' ? a.value(s.present) : a.value;
      const moved = { ...s, present: next };
      return a.commit ? commitIfDirty(moved) : moved;
    }
    case 'commit':
      return commitIfDirty(s);
    case 'undo': {
      const c = commitIfDirty(s);
      if (!c.past.length) return c;
      const prev = c.past[c.past.length - 1];
      return { past: c.past.slice(0, -1), anchor: prev, present: prev, future: [c.anchor, ...c.future] };
    }
    case 'redo': {
      const c = commitIfDirty(s);
      if (!c.future.length) return c;
      const [next, ...rest] = c.future;
      return { past: [...c.past, c.anchor], anchor: next, present: next, future: rest };
    }
    case 'reset':
      return { past: [], anchor: a.value, present: a.value, future: [] };
    default:
      return s;
  }
}

export function useHistory(initial) {
  const [s, dispatch] = useReducer(reducer, { past: [], anchor: initial, present: initial, future: [] });

  useEffect(() => {
    if (sameEdits(s.present, s.anchor)) return undefined;
    const t = setTimeout(() => dispatch({ type: 'commit' }), 400);
    return () => clearTimeout(t);
  }, [s.present, s.anchor]);

  const set = useCallback((value, opts = {}) => dispatch({ type: 'set', value, commit: !!opts.commit }), []);
  const undo = useCallback(() => dispatch({ type: 'undo' }), []);
  const redo = useCallback(() => dispatch({ type: 'redo' }), []);
  const reset = useCallback((value) => dispatch({ type: 'reset', value }), []);

  const dirty = !sameEdits(s.present, s.anchor);
  return {
    present: s.present,
    set,
    undo,
    redo,
    reset,
    canUndo: s.past.length > 0 || dirty,
    canRedo: s.future.length > 0 && !dirty,
  };
}
