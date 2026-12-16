import "./globals.css";
import NotificationBell from './NotificationBell';

export const metadata = {
  title: "Bản Đồ Phòng Trọ",
  description: "Hệ thống tìm kiếm và quản lý phòng trọ trực quan",
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body className="bg-slate-50 font-sans antialiased text-slate-800">
        <NotificationBell />
        {children}
      </body>
    </html>
  );
}
