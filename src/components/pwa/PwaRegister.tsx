"use client";

import { useEffect } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { syncPushSubscriptionIfGranted } from "@/lib/pwa";
import InstallPWA from "@/components/pwa/InstallPWA";
import SwUpdateBanner from "@/components/pwa/SwUpdateBanner";

export function PwaRegister() {
  const { user } = useApp();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    let cancelled = false;
    void (async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        if (cancelled) return;
      } catch {
        // Insecure origin / unsupported browser.
      }
    })();

    const onMessage = (event: MessageEvent) => {
      const data = event.data || {};
      if (data.type === "neardy_navigate" && typeof data.url === "string") {
        window.location.href = data.url;
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, []);

  // Only sync push when OS permission already granted — never auto-prompt.
  useEffect(() => {
    if (!user) return;
    const run = () => {
      void syncPushSubscriptionIfGranted().catch(() => undefined);
    };
    run();
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [user?.id]);

  return (
    <>
      <SwUpdateBanner />
      {user ? <InstallPWA variant="banner" /> : null}
    </>
  );
}
