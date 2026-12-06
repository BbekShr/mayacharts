import "./globals.css";

export const metadata = { title: "mayaCharts and Next.js" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
