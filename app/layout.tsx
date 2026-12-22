import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { FeedbackProvider } from "@/views/components/fleeca/feedback";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Fleeca Security | Plataforma institucional", template: "%s · Fleeca Security" },
  description: "Centro administrativo interno de Fleeca Security.",
  robots: { index: false, follow: false },
};

// Aplica el tema guardado antes del primer pintado para evitar parpadeos.
const themeScript = `try{var t=localStorage.getItem("fleeca-theme");if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)){document.documentElement.classList.add("dark")}}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <FeedbackProvider>{children}</FeedbackProvider>
      </body>
    </html>
  );
}
