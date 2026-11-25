"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";
import "../app/public-pages.css";
import { usePreferences } from "./PreferencesProvider";
import PublicFooter from "./PublicFooter";
import PublicHeader from "./PublicHeader";

const REVEAL_SELECTOR = [
  "main > section:not(:first-child) .public-section-heading",
  "main > section:not(:first-child) .public-split-grid > *",
  "main > section:not(:first-child) .public-app-showcase > *",
  "main > section:not(:first-child) .public-cta-box",
  "main > section:not(:first-child) .public-workflow-blue",
  "main > section:not(:first-child) .public-banner",
  "main > section:not(:first-child) .public-card",
  "main [class*='-grid'] > *",
  "main [class*='-row'] > *",
  "main [class*='-list'] > article",
  "main details.public-faq-item",
  "footer.public-footer .public-footer-grid > *",
].join(", ");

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
  const rootRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { t } = usePreferences();
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const targets = Array.from(root.querySelectorAll<HTMLElement>(REVEAL_SELECTOR));
    if (!targets.length) return;

    if (prefersReduced) {
      targets.forEach((el) => {
        el.classList.remove("ebii-reveal-pending");
        el.classList.add("ebii-reveal-visible");
      });
      return;
    }

    const parentCounts = new WeakMap<Element, number>();
    targets.forEach((el) => {
      const parent = el.parentElement;
      const idx = parent ? (parentCounts.get(parent) ?? 0) : 0;
      if (parent) parentCounts.set(parent, idx + 1);
      const delay = Math.min(idx * 90, 450);
      el.style.setProperty("--ebii-reveal-delay", `${delay}ms`);
      el.classList.remove("ebii-reveal-visible");
      el.classList.add("ebii-reveal-pending");
    });

    const reveal = (el: HTMLElement) => {
      el.classList.remove("ebii-reveal-pending");
      el.classList.add("ebii-reveal-visible");
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            reveal(entry.target as HTMLElement);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: "0px 0px -70px 0px" }
    );

    const viewportH = window.innerHeight || 800;
    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < viewportH * 0.85) {
        reveal(el);
      } else {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => {
    const bar = progressRef.current;
    const root = rootRef.current;
    if (!bar || !root) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const y = window.scrollY;
      const progress = maxScroll > 0 ? Math.min(Math.max(y / maxScroll, 0), 1) : 0;
      bar.style.transform = `scaleX(${progress})`;
      setShowScrollTop(y > 320);
      if (!prefersReduced) {
        const heroProgress = Math.min(Math.max(y / 520, 0), 1);
        root.style.setProperty("--ebii-hero-progress", heroProgress.toFixed(4));
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [pathname]);

  const scrollToTop = () => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
  };

  return (
    <div ref={rootRef} className={login && hideFooter ? "ebii-public ebii-public-login" : "ebii-public"}>
      {!login && <div ref={progressRef} className="public-scroll-progress" aria-hidden="true" />}
      <PublicHeader login={login} />
      <main id="konten" tabIndex={-1} className={mainClassName}>
        {children}
      </main>
      {!hideFooter && <PublicFooter />}
      {!login && (
        <button
          type="button"
          className={`public-scroll-top${showScrollTop ? " is-visible" : ""}`}
          onClick={scrollToTop}
          aria-label={t("Kembali ke atas")}
          title={t("Kembali ke atas")}
        >
          <ArrowUp size={20} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
