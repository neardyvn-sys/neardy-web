import type { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Đăng ký Neardy — Tìm quanh đây miễn phí",
  description:
    "Tạo tài khoản Neardy miễn phí để tìm quanh đây và tìm quanh đây giao lưu với người đang ở gần bạn.",
  path: "/register",
});

export default function RegisterPage() {
  return <AuthForm mode="register" />;
}
