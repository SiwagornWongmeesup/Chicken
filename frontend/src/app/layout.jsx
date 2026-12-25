import "./globals.css";

export const metadata = {
  title: "Luckyahome",
  description: "Luckyahome — Fried Chicken Rice & Fast Food Delivery",
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body className="antialiased">{children}</body>
    </html>
  );
}
