"use client";

import { useCallback, useEffect, useState } from "react";
import {
  IOS_INSTALL_DISMISS_KEY,
  detectInstallPlatform,
  isIosSafari,
  isStandaloneDisplay,
  type BeforeInstallPromptEvent,
} from "@/lib/pwa";

type Variant = "section" | "banner" | "button";

export default function InstallPWA({
  variant = "section",
  className = "",
}: {
  variant?: Variant;
  className?: string;
}) {
  const [platform, setPlatform] = useState<"ios" | "android" | "desktop">("desktop");
  const [installed, setInstalled] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [bannerHidden, setBannerHidden] = useState(true);
  const [iosSafari, setIosSafari] = useState(false);

  useEffect(() => {
    setPlatform(detectInstallPlatform());
    setInstalled(isStandaloneDisplay());
    setIosSafari(isIosSafari());
    try {
      setBannerHidden(localStorage.getItem(IOS_INSTALL_DISMISS_KEY) === "1");
    } catch {
      setBannerHidden(false);
    }

    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      setNotice("Đã thêm Neardy vào màn hình chính.");
    };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismissBanner = () => {
    setBannerHidden(true);
    try {
      localStorage.setItem(IOS_INSTALL_DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  const installNative = useCallback(async () => {
    setNotice("");
    if (!deferred) {
      setNotice(
        platform === "android"
          ? "Mở menu Chrome (⋮) → Cài đặt ứng dụng / Thêm vào màn hình chính."
          : "Dùng menu trình duyệt → Cài đặt Neardy / Install app.",
      );
      return;
    }
    setBusy(true);
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      setNotice(choice.outcome === "accepted" ? "Đang thêm Neardy…" : "Bạn đã hủy cài đặt.");
      setDeferred(null);
    } catch {
      setNotice("Không mở được hộp thoại cài. Thử menu trình duyệt.");
    } finally {
      setBusy(false);
    }
  }, [deferred, platform]);

  if (installed) {
    if (variant === "banner") return null;
    if (variant === "button") {
      return (
        <span className={`text-xs ${className}`} style={{ color: "var(--neardy-muted)" }}>
          Đã cài trên thiết bị này
        </span>
      );
    }
    return (
      <div
        className={`rounded-3xl px-5 py-6 text-center ${className}`}
        style={{ backgroundColor: "var(--neardy-card)", border: "1px solid var(--neardy-border)" }}
      >
        <p className="text-sm font-semibold" style={{ color: "var(--neardy-fg)" }}>
          Neardy đã được cài trên thiết bị này
        </p>
        <p className="text-xs mt-1" style={{ color: "var(--neardy-muted)" }}>
          Mở từ icon trên màn hình chính để dùng như ứng dụng.
        </p>
      </div>
    );
  }

  const iosGuide = showIosGuide ? (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{ backgroundColor: "rgba(5,7,14,0.72)" }}
      role="dialog"
      aria-modal="true"
      aria-label="Hướng dẫn cài trên iPhone"
      onClick={() => setShowIosGuide(false)}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl px-6 pt-5 pb-8"
        style={{ backgroundColor: "var(--neardy-bg-elevated)", border: "1px solid var(--neardy-border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-extrabold" style={{ color: "var(--neardy-fg)" }}>
            Thêm Neardy vào Màn hình chính
          </h3>
          <button type="button" onClick={() => setShowIosGuide(false)} className="text-xs font-semibold" style={{ color: "var(--neardy-muted)" }}>
            Đóng
          </button>
        </div>
        <ol className="space-y-3 text-sm" style={{ color: "var(--neardy-fg-secondary)" }}>
          <li>
            <strong style={{ color: "var(--neardy-fg)" }}>1.</strong> Mở Neardy bằng{" "}
            <strong style={{ color: "var(--neardy-fg)" }}>Safari</strong>
            {!iosSafari ? " (đang không phải Safari)" : ""}.
          </li>
          <li>
            <strong style={{ color: "var(--neardy-fg)" }}>2.</strong> Chạm nút{" "}
            <strong style={{ color: "var(--neardy-fg)" }}>Chia sẻ</strong> (ô có mũi tên lên).
          </li>
          <li>
            <strong style={{ color: "var(--neardy-fg)" }}>3.</strong> Chọn{" "}
            <strong style={{ color: "var(--neardy-fg)" }}>Thêm vào Màn hình chính</strong>.
          </li>
          <li>
            <strong style={{ color: "var(--neardy-fg)" }}>4.</strong> Chạm{" "}
            <strong style={{ color: "var(--neardy-fg)" }}>Thêm</strong>.
          </li>
        </ol>
        <p className="text-xs mt-4" style={{ color: "var(--neardy-muted)" }}>
          iOS không hỗ trợ cài tự động bằng một nút — đây là cách chính thức của Apple.
        </p>
      </div>
    </div>
  ) : null;

  if (variant === "banner") {
    const showIosBanner = platform === "ios" && !bannerHidden;
    const showAndroidBanner = (platform === "android" || platform === "desktop") && !!deferred && !bannerHidden;
    if (!showIosBanner && !showAndroidBanner) return null;

    return (
      <>
        <div
          className={`fixed bottom-20 left-1/2 z-[85] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-2xl px-4 py-3 shadow-lg ${className}`}
          style={{ backgroundColor: "var(--neardy-card-2)", border: "1px solid var(--neardy-border)" }}
        >
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold" style={{ color: "var(--neardy-fg)" }}>
                {platform === "ios" ? "Thêm Neardy vào Màn hình chính" : "Cài đặt Neardy"}
              </p>
              <p className="text-xs mt-0.5" style={{ color: "var(--neardy-muted)" }}>
                {platform === "ios"
                  ? "Dùng như app trên iPhone / iPad (qua Safari)."
                  : "Cài nhanh để mở như ứng dụng."}
              </p>
            </div>
            <button type="button" onClick={dismissBanner} className="text-xs flex-shrink-0" style={{ color: "var(--neardy-muted-2)" }}>
              Đóng
            </button>
          </div>
          <div className="flex gap-2 mt-3">
            <button
              type="button"
              onClick={() => (platform === "ios" ? setShowIosGuide(true) : void installNative())}
              className="flex-1 text-xs font-bold py-2.5 rounded-xl"
              style={{ backgroundColor: "var(--neardy-primary)", color: "#fff" }}
              disabled={busy}
            >
              {platform === "ios" ? "Xem hướng dẫn" : busy ? "Đang mở…" : "Cài Neardy"}
            </button>
          </div>
        </div>
        {iosGuide}
      </>
    );
  }

  if (variant === "button") {
    return (
      <>
        <button
          type="button"
          onClick={() => (platform === "ios" ? setShowIosGuide(true) : void installNative())}
          disabled={busy}
          className={`text-sm font-semibold px-4 py-2 rounded-xl ${className}`}
          style={{ backgroundColor: "var(--neardy-secondary)", color: "var(--neardy-primary-soft)" }}
        >
          {platform === "ios" ? "Thêm vào Màn hình chính" : busy ? "Đang mở…" : "Cài đặt Neardy"}
        </button>
        {iosGuide}
      </>
    );
  }

  // section (homepage)
  return (
    <section className={`relative z-10 ${className}`} aria-labelledby="install-heading">
      <div
        className="rounded-3xl px-5 sm:px-8 py-8"
        style={{
          background:
            "linear-gradient(160deg, color-mix(in srgb, var(--neardy-primary) 16%, transparent), var(--neardy-card))",
          border: "1px solid var(--neardy-border)",
        }}
      >
        <div className="text-center mb-6">
          <p className="text-[11px] font-bold tracking-[0.18em] uppercase mb-2" style={{ color: "var(--neardy-primary-soft)" }}>
            Cài đặt nhanh
          </p>
          <h2 id="install-heading" className="text-xl sm:text-2xl font-extrabold mb-2" style={{ color: "var(--neardy-fg)" }}>
            Thêm Neardy vào màn hình chính
          </h2>
          <p className="text-sm max-w-md mx-auto" style={{ color: "var(--neardy-muted)" }}>
            Dùng như app: mở nhanh hơn, nhận thông báo khi được hỗ trợ — không cần App Store / CH Play.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto">
          <button
            type="button"
            onClick={() => setShowIosGuide(true)}
            className="rounded-2xl px-4 py-4 text-left"
            style={{ backgroundColor: "var(--neardy-bg-elevated)", border: "1px solid var(--neardy-border)" }}
          >
            <p className="text-sm font-bold" style={{ color: "var(--neardy-fg)" }}>
              iPhone / iPad
            </p>
            <p className="text-xs mt-0.5" style={{ color: "var(--neardy-muted)" }}>
              Thêm vào Màn hình chính (Safari)
            </p>
          </button>
          <button
            type="button"
            onClick={() => void installNative()}
            disabled={busy}
            className="rounded-2xl px-4 py-4 text-left disabled:opacity-60"
            style={{ backgroundColor: "var(--neardy-bg-elevated)", border: "1px solid var(--neardy-border)" }}
          >
            <p className="text-sm font-bold" style={{ color: "var(--neardy-fg)" }}>
              Android / Chrome
            </p>
            <p className="text-xs mt-0.5" style={{ color: "var(--neardy-muted)" }}>
              {busy ? "Đang mở hộp thoại…" : deferred ? "Cài đặt Neardy" : "Cài qua menu Chrome khi sẵn sàng"}
            </p>
          </button>
        </div>

        {notice ? (
          <p className="text-xs text-center mt-4" style={{ color: "var(--neardy-primary-soft)" }} role="status">
            {notice}
          </p>
        ) : (
          <p className="text-[11px] text-center mt-4" style={{ color: "var(--neardy-muted-2)" }}>
            iOS không cho cài một chạm — cần vài bước trong Safari. Android Chrome có thể hiện hộp thoại cài ngay.
          </p>
        )}

        {platform === "ios" && bannerHidden ? (
          <button
            type="button"
            onClick={() => setShowIosGuide(true)}
            className="block mx-auto mt-3 text-xs font-semibold underline"
            style={{ color: "var(--neardy-muted)" }}
          >
            Xem lại hướng dẫn cài trên iOS
          </button>
        ) : null}
      </div>
      {iosGuide}
    </section>
  );
}
