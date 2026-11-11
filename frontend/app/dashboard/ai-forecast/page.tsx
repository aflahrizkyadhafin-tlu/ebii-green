import OperationalWorkspace from "@/components/OperationalWorkspace";
import Link from "next/link";
import { Text } from "@/components/PreferencesProvider";
import { requireUser } from "@/lib/server/http";

export default async function Page() {
  const user = await requireUser().catch(() => null);
  return <>
    {user?.role === "admin" && <div className="mb-4 flex justify-end">
      <Link href="/dashboard/ai-baseline" className="inline-flex min-h-11 items-center rounded-lg border border-teal-200 bg-white px-4 text-sm font-semibold text-teal-800 hover:bg-teal-50">
        <Text>Buka Baseline Model</Text>
      </Link>
    </div>}
    <OperationalWorkspace mode="ai-forecast" />
  </>;
}
