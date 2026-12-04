import type { Metadata } from "next";
import HomePage from "@/components/home/HomePage";
import { buildMetadata, homeJsonLd } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Neardy — Tìm quanh đây | Tìm quanh đây giao lưu gần bạn",
  description:
    "Neardy là app tìm quanh đây và tìm quanh đây giao lưu theo GPS. Kết nối người gần bạn: nhắn tin, kết bạn, hẹn hò quanh đây miễn phí tại neardy.vn.",
  path: "/",
});

export default function Page() {
  const jsonLd = homeJsonLd();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomePage />
    </>
  );
}
