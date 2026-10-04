"use client";

import { useEffect, useState, ReactNode } from "react";
import { useRouter } from "next/navigation";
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
    const role = getRoleFromStorage();
    if (!role || !allowedRoles.includes(role)) {
      router.replace(redirectTo);
    } else {
      const timer=setTimeout(()=>setAuthorized(true),0);
      return ()=>clearTimeout(timer);
    }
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
