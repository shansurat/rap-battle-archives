"use client";

import { createContext, useContext, useState } from "react";

const BattleViewContext = createContext<{
  expandedId: string | null;
  setExpandedId: (id: string | null) => void;
}>({ expandedId: null, setExpandedId: () => {} });

export function BattleViewProvider({ children }: { children: React.ReactNode }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  return (
    <BattleViewContext.Provider value={{ expandedId, setExpandedId }}>
      {children}
    </BattleViewContext.Provider>
  );
}

export function useBattleView() {
  return useContext(BattleViewContext);
}
