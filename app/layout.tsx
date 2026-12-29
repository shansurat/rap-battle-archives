import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { getBaseUrl } from "@/lib/utils";
import { ARCHIVE_VIEW_INIT_SCRIPT } from "@/lib/utils/archive-view-cookie";
import { HeaderWrapper } from "@/components/global/header-wrapper";
import { FooterWrapper } from "@/components/global/footer-wrapper";
import { ServerSiteHeader } from "@/components/global/server-site-header";
import { SiteFooter } from "@/components/global/site-footer";

const defaultUrl = getBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: {
    default: "Home · Bersus",
    template: "%s · Bersus",
  },
  description: "Bersus — The archive and database of battle rap matches, emcees, and events.",
  keywords: [
    "Bersus",
    "Rap Battle",
    "Battle Rap",
    "Emcees",
    "Hip Hop",
    "Rap Archive",
    "Rap League",
    "Rap Event",
    "Acapella Rap",
  ],
  authors: [{ name: "Bersus" }],
  creator: "Bersus",
  publisher: "Bersus",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: defaultUrl,
    title: "Bersus",
    description: "Bersus — The archive and database of battle rap matches, emcees, and events.",
    siteName: "Bersus",
  },
  twitter: {
    card: "summary_large_image",
    title: "Bersus",
    description: "Bersus — The archive and database of battle rap matches, emcees, and events.",
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  display: "swap",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: ARCHIVE_VIEW_INIT_SCRIPT }}
        />
      </head>
      <body className={`${geistSans.className} antialiased min-h-[100dvh] flex flex-col bg-background text-foreground selection:bg-muted selection:text-foreground`} suppressHydrationWarning>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Suspense>
            <HeaderWrapper>
              <ServerSiteHeader />
            </HeaderWrapper>
          </Suspense>
          <div className="flex-1 flex flex-col">
            {children}
          </div>
          <Suspense fallback={null}>
            <FooterWrapper>
              <SiteFooter />
            </FooterWrapper>
          </Suspense>
          <Toaster richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
