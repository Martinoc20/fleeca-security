import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/views/components/fleeca/app-shell";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#f6f9f7] text-[#202923] dark:bg-[#101a14] dark:text-[#e8f1eb]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-[#dff1e5] to-transparent dark:from-[#14301f]" />
      <header className="relative flex items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#087c45] text-white">
            <ShieldCheck size={22} />
          </div>
          <div>
            <p className="text-base font-extrabold tracking-[0.12em] text-[#087c45] dark:text-[#79d99e]">FLEECA</p>
            <p className="text-[9px] font-semibold tracking-[0.24em] text-gray-500">SECURITY</p>
          </div>
        </div>
        <ThemeToggle />
      </header>
      <main className="relative flex flex-1 items-center justify-center px-4 py-8">{children}</main>
      <footer className="relative py-5 text-center text-[10px] text-gray-400">Fleeca Security · Plataforma institucional privada · GTAHub / SAES</footer>
    </div>
  );
}
