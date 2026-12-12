import { useEffect, useState, useCallback } from "react";
import { errorMessage } from "../api/client";
import type { Page } from "../types";

// Reuses pagination, loading and error behavior across slot and booking screens. The active
// flag prevents an older request from updating state after the page or filter changes.
export function usePage<T>(load: (page: number) => Promise<Page<T>>) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<T>>({ items: [], hasMore: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    load(page)
      .then((value) => {
        if (active) setData(value);
      })
      .catch((err) => {
        if (active) {
          setError(errorMessage(err));
          setData({ items: [], hasMore: false });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, page, revision]);
  return { page, setPage, data, loading, error, refresh };
}
