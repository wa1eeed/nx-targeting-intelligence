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
  title: { default: "iSales", template: "%s · iSales" },
  description: "منصة الاستهداف والتسويق والمبيعات الذكية — بحث وتأهيل ومراسلات وأتمتة.",
  applicationName: "iSales",
  icons: { icon: "/nx-logo.png", apple: "/nx-logo.png" },
  openGraph: {
    title: "iSales",
    description: "منصة الاستهداف والتسويق والمبيعات الذكية.",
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
