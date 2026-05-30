"use client";

import { createContext, useContext, useState } from "react";

const EmceeViewContext = createContext<{
  expandedId: string | null;
  setExpandedId: (id: string | null) => void;
}>({ expandedId: null, setExpandedId: () => {} });

export function EmceeViewProvider({ children }: { children: React.ReactNode }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  return (
    <EmceeViewContext.Provider value={{ expandedId, setExpandedId }}>
      {children}
    </EmceeViewContext.Provider>
  );
}

export function useEmceeView() {
  return useContext(EmceeViewContext);
}
