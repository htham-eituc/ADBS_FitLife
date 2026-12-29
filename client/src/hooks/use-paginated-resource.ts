import { useState } from 'react';
import { useResource } from './use-resource';

type Page<T> = { items: T[]; total: number; page: number; pageSize: number };

export function usePaginatedResource<T>(url: string) {
  const [pagination, setPagination] = useState({ url, page: 1 });
  const page = pagination.url === url ? pagination.page : 1;
  const resource = useResource<Page<T>>(`${url}&page=${page}&page_size=10`);
  const totalPages = Math.max(1, Math.ceil((resource.data?.total ?? 0) / 10));

  // A mutation can remove the last row on the current page.
  if (pagination.url !== url) {
    setPagination({ url, page: 1 });
  } else if (resource.data && page > totalPages) {
    setPagination({ url, page: totalPages });
  }

  return {
    ...resource,
    page,
    totalPages,
    setPage: (nextPage: number) => setPagination({ url, page: nextPage }),
  };
}
