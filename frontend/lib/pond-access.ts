import type { AppUser } from "@/data/mockUsers";

export function canAccessPond(user: AppUser, pond: { userId: string; partnerId?: string }) {
  if (user.deletedAt || user.status !== "Aktif") return false;
  if (user.role === "admin") return true;
  // Unlinked existing accounts keep their original assignment until an admin links a partner.
  return user.role === "petambak" && (user.partnerId
    ? pond.partnerId === user.partnerId
    : pond.userId === user.id);
}
