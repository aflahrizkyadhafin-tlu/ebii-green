"use client";

import Link from "next/link";
import { Text, usePreferences } from "./PreferencesProvider";

export default function DashboardFooter() {
  const { t } = usePreferences();
  return <footer className="dashboard-footer">
    <p>EBII Green System · <Text>Bagian dari PT Sivia Teknologi Indonesia</Text> · <Text>Pemantauan budidaya</Text></p>
    <nav aria-label={t("Informasi dashboard")}>
      <Link href="/dashboard"><Text>Dashboard</Text></Link>
      <Link href="/dashboard/water-quality-guide"><Text>Panduan Kualitas Air</Text></Link>
      <Link href="/dashboard/account"><Text>Keamanan Akun</Text></Link>
    </nav>
  </footer>;
}
