import { useCallback, useState } from 'react';
import { flushSync } from 'react-dom';
import Landing from './components/Landing.jsx';
import Editor from './components/Editor.jsx';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Swap views with a cross-fade (View Transitions where supported). */
function transition(update) {
  if (!document.startViewTransition || reduceMotion()) {
    update();
    return;
  }
  document.startViewTransition(() => flushSync(update));
}

export default function App() {
  const [photo, setPhoto] = useState(null);

  const open = useCallback((p) => {
    transition(() => setPhoto(p));
    window.scrollTo(0, 0);
  }, []);

  const close = useCallback(() => {
    transition(() =>
      setPhoto((p) => {
        p?.bitmap.close?.();
        return null;
      }),
    );
  }, []);

  return photo ? <Editor photo={photo} onClose={close} /> : <Landing onOpen={open} />;
}
