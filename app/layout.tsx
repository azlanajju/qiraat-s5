import type { Metadata } from "next";
import { Inter, Montserrat, Oswald, Playfair_Display } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Qira'at Season 5 - National Level Qur'an Recitation Competition",
  description: "Participate in the prestigious Qira'at Qur'an recitation competition. Register and showcase your recitation skills.",
  icons: {
    icon: [
      { url: "/images/s5/trust-logo.png", type: "image/png" },
    ],
    apple: [
      { url: "/images/s5/trust-logo.png", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${playfair.variable} ${montserrat.variable} ${oswald.variable} antialiased`}>
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 10000,
            style: {
              background: "#360305",
              color: "#FFFFFF",
              border: "2px solid #D4AF37",
              borderRadius: "12px",
              padding: "16px",
            },
            success: {
              iconTheme: {
                primary: "#4CAF50",
                secondary: "#FFFFFF",
              },
            },
            error: {
              duration: 10000,
              style: {
                background: "#7F1D1D",
                color: "#FFFFFF",
                border: "2px solid #EF4444",
                borderRadius: "12px",
                padding: "16px",
              },
              iconTheme: {
                primary: "#EF4444",
                secondary: "#FFFFFF",
              },
            },
          }}
        />
      </body>
    </html>
  );
}
