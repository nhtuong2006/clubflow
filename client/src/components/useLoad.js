import { useCallback, useEffect, useState } from 'react';

const isEmpty = (value) => value === null || (Array.isArray(value) && value.length === 0) || (Array.isArray(value?.items) && value.items.length === 0);

export function useLoad(fetcher, deps = []) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading', data: null, error: null });
    fetcher(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: isEmpty(data) ? 'empty' : 'ready', data, error: null });
      })
      .catch((error) => {
        if (error.name !== 'AbortError' && !controller.signal.aborted) setState({ status: 'error', data: null, error });
      });
    return () => controller.abort();
  }, [...deps, fetcher, version]);

  return { ...state, reload };
}
