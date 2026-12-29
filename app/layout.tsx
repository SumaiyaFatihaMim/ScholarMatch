import type { Metadata,Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ScholarMatch | Find your research fit",
  description:
    "Discover live research opportunities, match academic supervisors, track graduate applications, and send user-approved outreach emails via Gmail.",
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION.trim() } }
    : {}),
};

export const viewport:Viewport={
  themeColor:"#f7f9fc",
  viewportFit:"cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-scroll-behavior="smooth"><body>{children}</body></html>;
}
