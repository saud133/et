"use client";

import type { ComponentType, PropsWithChildren } from "react";
import { ThemeProvider } from "next-themes";

const Themed = ThemeProvider as ComponentType<
  PropsWithChildren<{
    attribute?: string;
    defaultTheme?: string;
    enableSystem?: boolean;
    disableTransitionOnChange?: boolean;
  }>
>;

export function Providers({ children }: PropsWithChildren) {
  return (
    <Themed attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </Themed>
  );
}
