"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Viewer } from "@/lib/supabase/server";

const SessionContext = createContext<Viewer>(null);

// The signed-in user (or null), loaded once on the server in the root layout.
export const useViewer = () => useContext(SessionContext);

export function SessionProvider({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  return <SessionContext.Provider value={viewer}>{children}</SessionContext.Provider>;
}
