import { redirect } from "next/navigation";
import OperationalWorkspace from "@/components/OperationalWorkspace";
import { requireUser } from "@/lib/server/http";

export default async function Page() {
  const user = await requireUser().catch(() => null);
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/dashboard");
  return <OperationalWorkspace mode="users" />;
}
