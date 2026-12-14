"use client";

import { useCallback } from "react";

type AuthFetchInit = RequestInit & { skipCache?: boolean };

// Seja je v piškotku (httpOnly), zato zadošča navaden fetch.
export function useAuthFetch() {
  return useCallback(async (input: RequestInfo | URL, init?: AuthFetchInit) => {
    const { skipCache: _skip, ...fetchInit } = init ?? {};
    void _skip;
    return fetch(input, { ...fetchInit, credentials: "same-origin", cache: "no-store" });
  }, []);
}
