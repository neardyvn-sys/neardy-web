import type { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Đăng nhập Neardy — Tìm quanh đây giao lưu",
  description:
    "Đăng nhập Neardy để tìm quanh đây, tìm quanh đây giao lưu và kết nối người gần bạn theo vị trí GPS.",
  path: "/login",
});

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
