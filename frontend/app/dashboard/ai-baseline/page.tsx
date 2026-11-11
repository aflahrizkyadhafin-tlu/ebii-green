import { redirect } from "next/navigation";
import BaselineWorkspace from "@/components/BaselineWorkspace";
import { loadBaseline } from "@/lib/server/ai-baseline";
import { requireUser } from "@/lib/server/http";

export default async function Page() {
  const user = await requireUser().catch(() => null);
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/dashboard");

  const report = await loadBaseline();
  if (!report) {
    return <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h1 className="text-xl font-semibold text-slate-900">Baseline Model</h1>
      <p className="mt-2 text-sm text-slate-600">Dataset dan hasil pelatihan belum tersedia.</p>
    </div>;
  }
  return <BaselineWorkspace report={report} />;
}
