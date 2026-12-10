import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

const empty = { data: null, error: null, refreshing: false, loadingMore: false };

export function usePagedList(load) {
  const [state, setState] = useState(empty);
  const version = useRef(0);
  const current = useRef(state);
  current.current = state;

  const refresh = useCallback(async ({ manual = false } = {}) => {
    const run = ++version.current;
    if (manual) setState((previous) => ({ ...previous, refreshing: true }));
    try {
      const data = await load(1);
      if (run === version.current) setState({ ...empty, data });
    } catch (error) {
      if (run === version.current) setState((previous) => ({ ...previous, error, refreshing: false }));
    }
  }, [load]);

  const more = useCallback(async () => {
    const { data, loadingMore } = current.current;
    if (!data?.nextPage || loadingMore) return;
    const run = version.current;
    setState((previous) => ({ ...previous, loadingMore: true }));
    try {
      const next = await load(data.nextPage);
      if (run !== version.current) return;
      setState((previous) => {
        const seen = new Set(previous.data.items.map((item) => item.id));
        return {
          ...previous, loadingMore: false, error: null,
          data: { ...next, items: [...previous.data.items, ...next.items.filter((item) => !seen.has(item.id))] },
        };
      });
    } catch (error) {
      if (run === version.current) setState((previous) => ({ ...previous, error, loadingMore: false }));
    }
  }, [load]);

  useEffect(() => {
    setState(empty);
    void refresh();
    const listener = AppState.addEventListener('change', (status) => {
      if (status === 'active') void refresh();
    });
    return () => {
      version.current += 1;
      listener.remove();
    };
  }, [refresh]);

  return { ...state, refresh: () => refresh({ manual: true }), more };
}
