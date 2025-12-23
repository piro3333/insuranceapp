"use client";

import React from "react";
import { SessionProvider } from "next-auth/react";
import { HPIProvider } from "@/contexts/HPIContext";

// Azure App Insights is initialized lazily in lib/analytics when a connection string is present

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <HPIProvider>{children}</HPIProvider>
    </SessionProvider>
  );
}


