import type { Metadata } from "next";
import Link from "next/link";
import LegalShell from "@/components/legal/LegalShell";
import ContactForm from "@/components/legal/ContactForm";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Liên hệ với Neardy",
  description:
    "Liên hệ Neardy: hỗ trợ tài khoản, báo cáo vi phạm, góp ý sản phẩm, hợp tác và vấn đề bảo mật.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <LegalShell title="Liên hệ với Neardy" updated="11/12/2026">
      <p className="text-base" style={{ color: "var(--neardy-fg-secondary)" }}>
        Chúng tôi luôn sẵn sàng lắng nghe và hỗ trợ bạn. Chọn nhóm phù hợp hoặc gửi form bên dưới —
        càng mô tả rõ, chúng tôi hỗ trợ càng nhanh.
      </p>

      <p className="text-xs" style={{ color: "var(--neardy-muted)" }}>
        Email trực tiếp:{" "}
        <a href="mailto:support@neardy.vn" className="underline" style={{ color: "var(--neardy-primary-soft)" }}>
          support@neardy.vn
        </a>
        {" · "}
        <Link href="/privacy" className="underline" style={{ color: "var(--neardy-muted)" }}>
          Bảo mật
        </Link>
        {" · "}
        <Link href="/terms" className="underline" style={{ color: "var(--neardy-muted)" }}>
          Điều khoản
        </Link>
      </p>

      <div className="pt-2">
        <ContactForm />
      </div>
    </LegalShell>
  );
}
