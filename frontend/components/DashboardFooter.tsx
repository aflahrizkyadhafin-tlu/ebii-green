import Link from "next/link";
import { Text } from "./PreferencesProvider";

export default function DashboardFooter() {
  return <footer className="dashboard-footer">
    <p>EBII Green System · <Text>Pemantauan budidaya</Text></p>
    <nav aria-label="Informasi dashboard">
      <Link href="/dashboard"><Text>Dashboard</Text></Link>
      <Link href="/dashboard/water-quality-guide"><Text>Panduan Kualitas Air</Text></Link>
      <Link href="/dashboard/account"><Text>Keamanan Akun</Text></Link>
    </nav>
  </footer>;
}
