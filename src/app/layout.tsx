import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { clerkAppearance, clerkLocalization } from "@/lib/clerk-appearance";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: { default: "Marginalia — quizzes grounded in your course material", template: "%s · Marginalia" },
  description:
    "A learning platform where instructors turn their own PDFs and documents into reviewed, timed quizzes — and students see exactly where each question came from.",
  openGraph: { type: "website", siteName: "Marginalia", title: "Marginalia — quizzes grounded in your course material", description: "Instructors turn their own PDFs and documents into reviewed, timed quizzes. Students see where each question came from." },
  twitter: { card: "summary_large_image", title: "Marginalia — quizzes grounded in your course material" },
};

export const viewport: Viewport = { themeColor: "#f7f3ea" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${instrumentSerif.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <ClerkProvider appearance={clerkAppearance} localization={clerkLocalization}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-ink focus:px-3 focus:py-2 focus:text-sm focus:text-paper"
          >
            Skip to content
          </a>
          <Navbar />
          <main id="main" className="flex-1">
            {children}
          </main>
          <Footer />
        </ClerkProvider>
      </body>
    </html>
  );
}
