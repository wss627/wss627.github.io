import { Space_Grotesk, Plus_Jakarta_Sans, DM_Mono } from "next/font/google";
import StickyHeaderController from "./sticky-header-controller";
import "./globals.css";
import "./dark-theme.css";
import "./portfolio-theme.css";
import "./theme-colors.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-sans",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-display",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-mono",
});

const themeBootstrap = `(()=>{try{const saved=localStorage.getItem("lucy-studio-theme");const theme=saved==="light"||saved==="dark"?saved:(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=theme;const color=theme==="light"?"#F5F0E8":"#090B10";let meta=document.querySelector('meta[name="theme-color"]');if(!meta){meta=document.createElement("meta");meta.name="theme-color";document.head.appendChild(meta);}meta.content=color;}catch{document.documentElement.dataset.theme="dark";}})();`;

export const metadata = {
  title: "Lucy Wang | LUCY PORTFOLIO® – Creative Portfolio",
  description: "Creative & digital portfolio of Shao Shiuan Wang (Lucy), an independent multidisciplinary creative based in Dublin, Ireland.",
};

export const viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F0E8" },
    { media: "(prefers-color-scheme: dark)", color: "#090B10" },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${dmMono.variable}`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://img.youtube.com" />
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <StickyHeaderController />
        {children}
      </body>
    </html>
  );
}
