"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { localizePath, stripLocalePrefix } from "@/lib/i18n/routing";

function shouldKeepNative(href: string): boolean {
  return (
    href.startsWith("http://") ||
    href.startsWith("https://") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:") ||
    href.startsWith("#") ||
    href.startsWith("/admin")
  );
}

export default function LocaleNavigationGuard() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const active = stripLocalePrefix(pathname || "/").locale;
    if (!active) return;

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || shouldKeepNative(href) || anchor.target === "_blank") return;
      const url = new URL(href, window.location.origin);
      if (url.origin !== window.location.origin) return;
      const stripped = stripLocalePrefix(url.pathname);
      if (stripped.locale) return;
      event.preventDefault();
      router.push(`${localizePath(stripped.path, active)}${url.search}${url.hash}`);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [pathname, router]);

  return null;
}
