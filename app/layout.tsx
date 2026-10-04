import "./globals.css";
import type { ReactNode } from "react";
import { LangProvider } from "@/lib/i18n/context";
import { AppShell } from "@/components/AppShell";

export const metadata = { title: "Workbrew" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LangProvider>
          <AppShell>{children}</AppShell>
        </LangProvider>
      </body>
    </html>
  );
}
