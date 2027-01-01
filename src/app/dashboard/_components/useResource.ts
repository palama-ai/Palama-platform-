"use client";

import { useEffect, useState } from "react";

// Each dashboard panel loads independently. A refresh supersedes any earlier response.
export function useResource<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [state, setState] = useState<"loading" | "error" | "ready">("loading");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let active = true;
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(result => {
        if (active) {
          setData(result);
          setState("ready");
        }
      })
      .catch(() => {
        if (active) {
          setData(null);
          setState("error");
        }
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [url, revision]);

  function refresh() {
    setState("loading");
    setRevision(n => n + 1);
  }
  return { data, state, refresh };
}
