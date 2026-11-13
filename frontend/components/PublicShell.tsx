"use client";

import type { ReactNode } from "react";
import "../app/public-pages.css";
import PublicFooter from "./PublicFooter";
import PublicHeader from "./PublicHeader";

export default function PublicShell({
  children,
  login = false,
  hideFooter = false,
  mainClassName,
}: {
  children: ReactNode;
  login?: boolean;
  hideFooter?: boolean;
  mainClassName?: string;
}) {
  return (
    <div className={login && hideFooter ? "ebii-public ebii-public-login" : "ebii-public"}>
      <PublicHeader login={login} />
      <main id="konten" tabIndex={-1} className={mainClassName}>
        {children}
      </main>
      {!hideFooter && <PublicFooter />}
    </div>
  );
}
