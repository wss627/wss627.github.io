import "./globals.css";
import "./dark-theme.css";
import "./portfolio-theme.css";
import "./theme-colors.css";

const themeBootstrap = `(()=>{try{const saved=localStorage.getItem("lucy-studio-theme");const theme=saved==="light"||saved==="dark"?saved:(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=theme;}catch{document.documentElement.dataset.theme="dark";}})();`;

export const metadata = {
  title: "Lucy Wang | LUCY PORTFOLIO® – Creative Portfolio",
  description: "Creative & digital portfolio of Shao Shiuan Wang (Lucy), an independent multidisciplinary creative based in Dublin, Ireland.",
};

export default function RootLayout({ children }) {
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head><body>{children}</body></html>;
}
