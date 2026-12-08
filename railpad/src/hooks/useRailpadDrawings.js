import { useEffect, useState } from 'react';
import { railpadDrawingService } from '../services/railpadDrawingService';
import { toDrawingData } from '../utils/railpadDrawingData';

// One fetch shared by every screen; kept 30 minutes. Admin edits show after this time or a page reload.
const CACHE_MS = 30 * 60 * 1000;
let cache = null;
let cachedAt = 0;
let inflight = null;

const load = () => {
  if (cache && Date.now() - cachedAt < CACHE_MS) return Promise.resolve(cache);
  if (!inflight) {
    inflight = railpadDrawingService.getAll()
      .then((api) => {
        cache = toDrawingData(api);
        cachedAt = Date.now();
        return cache;
      })
      .finally(() => { inflight = null; });
  }
  return inflight;
};

/**
 * Rail Pad drawing masters from the backend in today's shapes:
 * { padTypes, drawingMapping, ncrgrspDrawings, ncrgrspCatalog, productionDrawings, weightByKey }.
 * null while loading or if the call fails – screens then keep their bundled list (fallback for one release).
 */
export default function useRailpadDrawings() {
  const [data, setData] = useState(() => (cache && Date.now() - cachedAt < CACHE_MS ? cache : null));

  useEffect(() => {
    let alive = true;
    load()
      .then((d) => { if (alive) setData(d); })
      .catch((e) => console.warn('Rail Pad drawings not loaded, using bundled lists:', e?.message));
    return () => { alive = false; };
  }, []);

  return data;
}
