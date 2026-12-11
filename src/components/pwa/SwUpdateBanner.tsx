"use client";

import { useEffect, useState } from "react";

export default function SwUpdateBanner() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let reg: ServiceWorkerRegistration | undefined;
    let cancelled = false;

    const track = (registration: ServiceWorkerRegistration) => {
      reg = registration;
      const check = () => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          setWaiting(registration.waiting);
        }
      };
      check();
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) {
            setWaiting(registration.waiting);
          }
        });
      });
    };

    void navigator.serviceWorker.getRegistration().then((r) => {
      if (cancelled || !r) return;
      track(r);
    });

    const onControllerChange = () => {
      // New SW took control after skipWaiting — soft reload once.
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      void reg;
    };
  }, []);

  if (!waiting) return null;

  return (
    <div
      className="fixed top-3 left-1/2 z-[95] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-2xl px-4 py-3 flex items-center gap-3 shadow-lg"
      style={{ backgroundColor: "var(--neardy-card-2)", border: "1px solid var(--neardy-border)" }}
      role="status"
    >
      <p className="flex-1 text-xs sm:text-sm" style={{ color: "var(--neardy-fg)" }}>
        Có phiên bản Neardy mới.
      </p>
      <button
        type="button"
        className="text-xs font-bold px-3 py-2 rounded-xl flex-shrink-0"
        style={{ backgroundColor: "var(--neardy-primary)", color: "#fff" }}
        onClick={() => {
          waiting.postMessage({ type: "neardy_skip_waiting" });
        }}
      >
        Cập nhật
      </button>
    </div>
  );
}
