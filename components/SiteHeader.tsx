"use client";

import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

// Routes that render as a full-screen app without the site navigation.
const FULL_SCREEN_ROUTES = ["/pedals"];

export function SiteHeader(props: ComponentProps<"header">) {
  const pathname = usePathname();

  if (FULL_SCREEN_ROUTES.includes(pathname)) {
    return null;
  }

  return <header className="header" {...props} />;
}
