import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { CommandPalette } from "@/components/command-palette";
import { Toaster } from "@/components/toaster";
import { readFlash } from "@/lib/flash";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const flash = readFlash();
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 p-5 md:p-8 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
      <CommandPalette />
      <Toaster flash={flash} />
    </div>
  );
}
