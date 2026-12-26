import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Gabarito } from "next/font/google";
import { Header } from "@/components/header";
import { ToastProvider } from "@/components/actions-ui";
import "./globals.css";

const body = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-atkinson" });
const display = Gabarito({ subsets: ["latin"], variable: "--font-gabarito" });

export const metadata: Metadata = {
  title: { default: "Doc-Ko: your doctor, your choice", template: "%s | Doc-Ko" },
  description: "Doc-Ko carries a referral from one doctor to the next, so patients don't start over.",
};
export const viewport: Viewport = { themeColor: "#dbeae3" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="btn btn-primary skip">Skip to content</a>
        <ToastProvider>
          <Header />
          <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-6">{children}</main>
        </ToastProvider>
        <footer className="mx-auto w-full max-w-3xl px-4 pb-8 text-small text-ink-soft">
          <p>Every person and doctor here is made up. Doc-Ko gives no medical advice or diagnosis.</p>
          <p className="mt-1">
            <a href="https://github.com/seejjaay/doc-ko">Source code on GitHub</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
