import { redirect } from "next/navigation";
import WaterQualityGuide from "@/components/WaterQualityGuide";
import { requireUser } from "@/lib/server/http";

export default async function Page() {
  const user = await requireUser().catch(() => null);
  if (!user) redirect("/login");
  if (user.role !== "admin" && user.role !== "petambak") redirect("/guest");
  return <WaterQualityGuide />;
}
