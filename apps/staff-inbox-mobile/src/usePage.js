import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

export function mergeItems(first, second) {
  return [...new Map([...second, ...first].map((row) => [row.id, row])).values()]
    .sort((left, right) => Date.parse(right.sentAt ?? right.lastMessageAt) - Date.parse(left.sentAt ?? left.lastMessageAt)
      || right.id.localeCompare(left.id));
}

export function usePage(load) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const cache = useRef(null);
  const generation = useRef(0);
  const jobs = useRef({});

  const request = useCallback(async ({ more = false, manual = false } = {}) => {
    const existing = jobs.current;
    const key = more ? 'older' : 'head';
    const cursor = more ? cache.current?.nextCursor : undefined;
    if (more && !cursor) return;
    if (existing[key]) {
      if (!manual) return;
      await existing[key];
      if (existing !== jobs.current) return;
    }
    const version = generation.current;
    if (more) setLoadingMore(true);
    if (manual) setRefreshing(true);
    const job = (async () => {
      try {
        const result = await load(cursor);
        if (version !== generation.current) return;
        const previous = cache.current;
        const keepTail = more || previous?.hasTail;
        const next = {
          ...(more ? previous : result),
          items: keepTail ? mergeItems(result.items, previous?.items ?? []) : result.items,
          hasTail: Boolean(keepTail),
          nextCursor: !more && keepTail ? previous.nextCursor : result.nextCursor,
        };
        cache.current = next;
        setData(next);
        setError(null);
      } catch (err) {
        if (version === generation.current) setError(err);
      } finally {
        if (version === generation.current) {
          if (more) setLoadingMore(false);
          if (manual) setRefreshing(false);
        }
        delete existing[key];
      }
    })();
    existing[key] = job;
    return job;
  }, [load]);

  useEffect(() => {
    cache.current = null;
    jobs.current = {};
    setData(null);
    setError(null);
    setLoadingMore(false);
    setRefreshing(false);
    void request();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void request();
    }, 10_000);
    const listener = AppState.addEventListener('change', (status) => {
      if (status === 'active') void request({ manual: true });
    });
    return () => {
      generation.current += 1;
      clearInterval(timer);
      listener.remove();
    };
  }, [request]);

  return { data, error, request, refreshing, loadingMore };
}
