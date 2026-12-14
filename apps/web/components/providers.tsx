"use client";

import {
  QueryClient,
  QueryClientProvider,
  type QueryClientProviderProps,
} from "@tanstack/react-query";
import { useState } from "react";

export function Providers({
  children,
}: {
  // Use the exact children type expected by QueryClientProvider.
  children: QueryClientProviderProps["children"];
}) {
  // Create one QueryClient for this mounted provider.
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}