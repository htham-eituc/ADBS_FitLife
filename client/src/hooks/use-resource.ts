import { useCallback, useEffect, useState } from 'react';
import { request } from '@/api/http';

type ResourceState<T> = {
  url: string;
  data: T | null;
  loading: boolean;
  error: string;
};

export function useResource<T>(url: string) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<ResourceState<T>>({ url, data: null, loading: true, error: '' });

  const reload = useCallback(() => {
    setState(current => ({ ...current, loading: true, error: '' }));
    setRevision(current => current + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    request<T>(url, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) {
          setState({ url, data, loading: false, error: '' });
        }
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setState({ url, data: null, loading: false,
            error: cause instanceof Error ? cause.message : 'Không tải được dữ liệu.' });
        }
      });
    return () => controller.abort();
  }, [url, revision]);

  useEffect(() => {
    window.addEventListener('fitlife:catalog-changed', reload);
    window.addEventListener('focus', reload);
    return () => {
      window.removeEventListener('fitlife:catalog-changed', reload);
      window.removeEventListener('focus', reload);
    };
  }, [reload]);

  return state.url === url
    ? { ...state, reload }
    : { data: null, loading: true, error: '', reload };
}
