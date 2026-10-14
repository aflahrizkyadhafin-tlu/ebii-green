import PetambakGuide from "@/components/PetambakGuide";
import { requireUser } from "@/lib/server/http";
import { redirect } from "next/navigation";

export default async function Page() {
  const user = await requireUser();
  if (user.role !== "petambak") redirect("/dashboard");
  return <PetambakGuide />;
}
