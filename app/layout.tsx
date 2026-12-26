import type { Metadata, Viewport } from "next";
import { Nunito_Sans } from "next/font/google";
import { ToastProvider } from "@/components/actions-ui";
import "./globals.css";

// latin-ext carries the peso sign.
const nunito = Nunito_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-nunito" });

export const metadata: Metadata = {
  title: { default: "Doc-Ko: your doctor, your choice", template: "%s | Doc-Ko" },
  description: "Doc-Ko carries a referral from one doctor to the next, so patients don't start over.",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={nunito.variable}>
      <body className="min-h-dvh">
        <a href="#main" className="btn btn-primary skip">Skip to content</a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
