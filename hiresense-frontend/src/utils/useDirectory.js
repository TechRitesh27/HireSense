import { useCallback, useEffect, useState } from 'react';
import api from '../api/axiosInstance';
import { friendlyError } from './friendlyError';

// Keep the search input responsive and only load the current page. The key also
// prevents a late request for a previous drive or filter from replacing this one.
export default function useDirectory(path, params = {}, initialSize = 10) {
  const key = JSON.stringify({ path, params });
  const [position, setPosition] = useState({ key, index: 0 });
  const [size, setSize] = useState(initialSize);
  const [response, setResponse] = useState(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const index = position.key === key ? position.index : 0;
  const current = response?.key === key && response.index === index && response.size === size;
  const reload = useCallback(() => setVersion(n => n + 1), []);
  const setPage = page => setPosition({ key, index: page });

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const { params: filters } = JSON.parse(key);
    setBusy(true);
    setError('');
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(path, {
          params: { ...filters, page: index, size }, signal: controller.signal, timeout: 15000,
        });
        if (controller.signal.aborted) return;
        if (!Array.isArray(data?.items) || !Number.isFinite(data.total) ||
            !Number.isInteger(data.page) || data.page < 0 || data.size !== size) throw new Error();
        setResponse({ ...data, key, index: data.page });
        setPosition({ key, index: data.page });
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(friendlyError(err, 'We could not load these results. Please try again.'));
          setResponse(null);
        }
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, filters.q ? 300 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, path, index, size, version]);

  const total = current ? response.total : 0;
  return {
    summary: response?.summary,
    items: current ? response.items : [], total, error, reload,
    loading: Boolean(path) && !current && (busy || !error),
    pagination: {
      count: total, page: index, rowsPerPage: size,
      onPageChange: setPage, onRowsPerPageChange: value => { setPage(0); setSize(value); },
      rowsPerPageOptions: initialSize === 12 ? [12, 24, 48] : [10, 25, 50],
    },
  };
}
