import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: {
    default: "Rap Battle Archives",
    template: "%s | Rap Battle Archives",
  },
  description: "An archive of battle rap matches, emcees, and events.",
  keywords: [
    "Rap Battle",
    "Battle Rap",
    "Emcees",
    "Hip Hop",
    "Rap Archive",
    "Rap League",
    "Rap Event",
    "Acapella Rap",
  ],
  authors: [{ name: "Rap Battle Archives" }],
  creator: "Rap Battle Archives",
  publisher: "Rap Battle Archives",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: defaultUrl,
    title: "Rap Battle Archives",
    description: "An archive of battle rap matches, emcees, and events.",
    siteName: "Rap Battle Archives",
  },
  twitter: {
    card: "summary_large_image",
    title: "Rap Battle Archives",
    description: "An archive of battle rap matches, emcees, and events.",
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
      <body className={`${geistSans.className} antialiased`} suppressHydrationWarning>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
