import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { CommandPalette } from "@/components/command-palette";
import { BottomNav } from "@/components/bottom-nav";
import { Toaster } from "@/components/toaster";
import { readFlash } from "@/lib/flash";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const flash = readFlash();
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 p-4 pb-24 sm:p-5 md:p-8 md:pb-8 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
      <CommandPalette />
      <BottomNav />
      <Toaster flash={flash} />
    </div>
  );
}
