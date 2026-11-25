import { redirect } from "next/navigation";
import OperationalWorkspace from "@/components/OperationalWorkspace";
import Link from "next/link";
import { Text } from "@/components/PreferencesProvider";
import { requireUser } from "@/lib/server/http";

export default async function Page() {
  const user = await requireUser().catch(() => null);
  if (!user) redirect("/login");
  return <>
    {user.role === "admin" && <div className="mb-4 flex justify-end">
      <Link href="/dashboard/ai-baseline" className="dashboard-button">
        <Text>Buka Baseline Model</Text>
      </Link>
    </div>}
    <OperationalWorkspace mode="ai-forecast" />
  </>;
}
