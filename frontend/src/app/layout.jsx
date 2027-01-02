import "./globals.css";

export const metadata = {
  title: "Luckyahome — ข้าวไก่ทอด & ของทอดจัดส่งถึงบ้าน",
  description: "สั่งข้าวไก่ทอดและของทอดออนไลน์ เช็กคิวก่อนหน้า และติดตามสถานะออเดอร์ได้ทันที",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Luckyahome",
  },
  icons: {
    icon: "/images/logo.png",
    apple: "/images/logo.png",
  },
};

export const viewport = {
  themeColor: "#c61b26",
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Prompt:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-brand-cream text-stone-900 selection:bg-brand-blush selection:text-brand-red">
        {children}
      </body>
    </html>
  );
}
