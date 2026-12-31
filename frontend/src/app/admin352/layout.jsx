import AdminShell from "../../components/admin/AdminShell";

export const metadata = {
  title: "Luckyahome — Admin Panel",
  description: "ระบบจัดการร้าน Luckyahome สำหรับผู้ดูแลร้าน",
};

export default function AdminLayout({ children }) {
  return <AdminShell>{children}</AdminShell>;
}
