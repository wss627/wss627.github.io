/** @type {import('tailwindcss').Config} */
module.exports = {
  // The old Next.js files under app/ are gone. Scanning src/ instead would add utility
  // classes the site never had, so the classes those files produced are listed in
  // `safelist` and the built CSS stays byte-identical. `content` still matches
  // app/data.js, which keeps Tailwind from warning about an empty content list.
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}"],
  safelist: [
    "visible",
    "fixed",
    "table",
    "grid",
    "hidden",
    "min-h-screen",
    "transform",
    "lowercase",
    "filter",
  ],
  theme: { extend: {} },
  plugins: [],
};
