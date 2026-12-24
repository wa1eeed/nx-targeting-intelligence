import type { Metadata } from "next";
import { Tajawal } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "700", "800"],
  variable: "--font-tajawal",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "NX Targeting Intelligence", template: "%s · NX Targeting" },
  description: "منصة الاستهداف والتسويق والمبيعات الذكية لشركة NX Solutions — بحث وتأهيل ومراسلات وأتمتة.",
  applicationName: "NX Targeting",
  icons: { icon: "/nx-logo.png", apple: "/nx-logo.png" },
  openGraph: {
    title: "NX Targeting Intelligence",
    description: "منصة الاستهداف والتسويق والمبيعات الذكية لشركة NX Solutions.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className={`${tajawal.variable} font-sans antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
