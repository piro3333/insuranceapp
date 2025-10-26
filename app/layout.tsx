import Script from "next/script";
import "./globals.css";
import process from "node:process";
import { Providers } from "./providers";
import React from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata = {
  title: "OpenScope: Smart Symptom Guidance",
  description: "AI-powered healthcare triage and diagnosis assistance",
  icons: {
    icon: "/favicon-os.png",
    shortcut: "/favicon-os.png",
    apple: "/favicon-os.png",
  },
  openGraph: {
    title: "OpenScope: Smart Symptom Guidance",
    description: "AI-powered healthcare triage and diagnosis assistance",
    images: ["/favicon-os.png"],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "OpenScope: Smart Symptom Guidance", 
    description: "AI-powered healthcare triage and diagnosis assistance",
    images: ["/favicon-os.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="light">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Sacramento&family=Space+Grotesk:wght@400;700&family=Inter:wght@400;700&family=Georgia:ital,wght@1,300&display=swap"
          rel="stylesheet"
        />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1"
        />
        <link rel="canonical" href="/" />
        <meta name="fo-verify" content="b80ba2ea-5a3b-472e-b821-efcbbf16e19c" />
        <meta name="google-adsense-account" content="ca-pub-3322252207678738" />
        <meta name="impact-site-verification" content="5263fa21-5254-41f9-9e3e-8f1e7111d83f" />
        {process.env.NODE_ENV === "production" && <></>}
        {/* Google Tag Manager */}
        <Script id="google-tag-manager" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-P6KCHJS3');`}
        </Script>
      </head>
      <body className="min-h-screen bg-[#FDFDF8]">
        <Providers>
          <Header />
          <main>{children}</main>
          <Footer />
        </Providers>

        {/* Google tag (gtag.js) */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=AW-17167573755"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'AW-17167573755');
          `}
        </Script>
      </body>
    </html>
  );
}

