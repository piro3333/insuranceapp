"use client";

import React, { createContext, useContext, useMemo, useState } from "react";

type HPIContextValue = {
  // minimal placeholder state; extend with real fields when porting logic
  state: Record<string, unknown>;
  setState: React.Dispatch<React.SetStateAction<Record<string, unknown>>>;
};

const HPIContext = createContext<HPIContextValue | undefined>(undefined);

export function HPIProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Record<string, unknown>>({});
  const value = useMemo(() => ({ state, setState }), [state]);
  return <HPIContext.Provider value={value}>{children}</HPIContext.Provider>;
}

export function useHPI() {
  const ctx = useContext(HPIContext);
  if (!ctx) {
    throw new Error("useHPI must be used within an HPIProvider");
  }
  return ctx;
}


