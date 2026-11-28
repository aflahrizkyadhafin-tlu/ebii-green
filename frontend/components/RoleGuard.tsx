"use client";

import { useEffect, useState, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { startAuthenticatedSession } from "@/lib/authSession";
import { getRoleFromStorage, UserRole } from "@/lib/roleAccess";

interface RoleGuardProps {
  children: ReactNode;
  allowedRoles: UserRole[];
  redirectTo?: string;
  currentPath: string;
}

export default function RoleGuard({ children, allowedRoles, redirectTo = "/login", currentPath }: RoleGuardProps) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function verify() {
      const cachedRole = getRoleFromStorage();
      if (cachedRole && allowedRoles.includes(cachedRole)) {
        if (!cancelled) setAuthorized(true);
        return;
      }
      try {
        const response = await fetch("/api/auth", { cache: "no-store" });
        if (response.ok) {
          const payload = await response.json();
          if (payload?.user && allowedRoles.includes(payload.user.role)) {
            startAuthenticatedSession(payload.user);
            if (!cancelled) setAuthorized(true);
            return;
          }
        }
      } catch {
        /* Fallback to redirect when verification fails. */
      }
      if (!cancelled) router.replace(redirectTo);
    }
    void verify();
    return () => {
      cancelled = true;
    };
  }, [allowedRoles, redirectTo, router, currentPath]);

  if (!authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Memeriksa akses...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
