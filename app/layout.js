import { Lexend, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { AppProviders } from "./providers";

const lexend = Lexend({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-lexend",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata = {
  title: "Pocket Book — Mulia Putri Agency",
  description:
    "Buku saku digital agen: produk asuransi, panduan penjualan, dan catatan aktivitas harian.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${lexend.variable} ${plexMono.variable}`}>
      <body className="font-body min-h-screen">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
