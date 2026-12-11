"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ApiError, contactApi } from "@/lib/api";

const TOPICS = [
  { id: "account", label: "Hỗ trợ tài khoản", desc: "Đăng nhập, mật khẩu, xóa tài khoản…" },
  { id: "report", label: "Báo cáo vi phạm", desc: "Quấy rối, giả mạo, nội dung xấu…" },
  { id: "feedback", label: "Góp ý sản phẩm", desc: "Ý tưởng, lỗi giao diện, trải nghiệm…" },
  { id: "business", label: "Hợp tác kinh doanh", desc: "Đối tác, truyền thông, thương mại…" },
  { id: "security", label: "Vấn đề bảo mật", desc: "Lộ dữ liệu, tài khoản bị xâm nhập…" },
] as const;

type TopicId = (typeof TOPICS)[number]["id"] | "other";

export default function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<TopicId>("account");
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [startedAt] = useState(() => Date.now());
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const canSubmit = useMemo(() => {
    return (
      name.trim().length >= 2 &&
      email.includes("@") &&
      body.trim().length >= 10 &&
      !loading
    );
  }, [name, email, body, loading]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess(false);

    if (name.trim().length < 2 || name.trim().length > 80) {
      setError("Vui lòng nhập họ và tên hợp lệ.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Email không hợp lệ.");
      return;
    }
    if (body.trim().length < 10) {
      setError("Nội dung cần ít nhất 10 ký tự.");
      return;
    }
    if (body.trim().length > 4000) {
      setError("Nội dung quá dài (tối đa 4000 ký tự).");
      return;
    }

    setLoading(true);
    try {
      await contactApi.submit({
        name: name.trim(),
        email: email.trim(),
        topic,
        body: body.trim(),
        website,
        started_at: startedAt,
      });
      setSuccess(true);
      setName("");
      setEmail("");
      setBody("");
      setTopic("account");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || "Không gửi được. Vui lòng thử lại.");
      } else {
        setError("Không gửi được. Kiểm tra kết nối mạng và thử lại.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {TOPICS.map((t) => {
          const active = topic === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTopic(t.id)}
              className="text-left rounded-2xl px-4 py-3 transition-opacity"
              style={{
                backgroundColor: active
                  ? "color-mix(in srgb, var(--neardy-primary) 18%, transparent)"
                  : "var(--neardy-card)",
                border: `1px solid ${active ? "var(--neardy-primary)" : "var(--neardy-border)"}`,
              }}
            >
              <p className="text-sm font-bold" style={{ color: "var(--neardy-fg)" }}>
                {t.label}
              </p>
              <p className="text-xs mt-1" style={{ color: "var(--neardy-muted)" }}>
                {t.desc}
              </p>
            </button>
          );
        })}
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {/* Honeypot — hidden from users */}
        <div aria-hidden className="absolute -left-[9999px] opacity-0 h-0 overflow-hidden">
          <label>
            Website
            <input
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--neardy-muted)" }}>
            Họ và tên
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl px-3.5 py-3 text-sm outline-none"
            style={{
              backgroundColor: "var(--neardy-bg)",
              border: "1px solid var(--neardy-border)",
              color: "var(--neardy-fg)",
            }}
            placeholder="Nguyễn Văn A"
            maxLength={80}
            disabled={loading}
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--neardy-muted)" }}>
            Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl px-3.5 py-3 text-sm outline-none"
            style={{
              backgroundColor: "var(--neardy-bg)",
              border: "1px solid var(--neardy-border)",
              color: "var(--neardy-fg)",
            }}
            placeholder="ban@email.com"
            maxLength={120}
            disabled={loading}
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--neardy-muted)" }}>
            Chủ đề
          </label>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value as TopicId)}
            className="w-full rounded-xl px-3.5 py-3 text-sm outline-none"
            style={{
              backgroundColor: "var(--neardy-bg)",
              border: "1px solid var(--neardy-border)",
              color: "var(--neardy-fg)",
            }}
            disabled={loading}
          >
            {TOPICS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
            <option value="other">Khác</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--neardy-muted)" }}>
            Nội dung
          </label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            className="w-full rounded-xl px-3.5 py-3 text-sm outline-none resize-y min-h-[140px]"
            style={{
              backgroundColor: "var(--neardy-bg)",
              border: "1px solid var(--neardy-border)",
              color: "var(--neardy-fg)",
            }}
            placeholder="Mô tả rõ vấn đề của bạn…"
            maxLength={4000}
            disabled={loading}
            required
          />
          <p className="text-[11px] mt-1 text-right" style={{ color: "var(--neardy-muted-2)" }}>
            {body.trim().length}/4000
          </p>
        </div>

        {error ? (
          <p
            className="text-sm rounded-xl px-3 py-2.5"
            style={{ backgroundColor: "rgba(239,68,68,0.12)", color: "#f87171" }}
            role="alert"
          >
            {error}
          </p>
        ) : null}

        {success ? (
          <p
            className="text-sm rounded-xl px-3 py-2.5"
            style={{
              backgroundColor: "color-mix(in srgb, #22c55e 15%, transparent)",
              color: "#86efac",
            }}
            role="status"
          >
            Đã gửi liên hệ thành công. Chúng tôi sẽ phản hồi qua email khi có thể.
          </p>
        ) : null}

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full sm:w-auto px-8 py-3.5 rounded-2xl text-sm font-bold transition-opacity disabled:opacity-50"
          style={{
            background: "linear-gradient(135deg, var(--neardy-primary), #5b54e8)",
            color: "#fff",
          }}
        >
          {loading ? "Đang gửi…" : "Gửi liên hệ"}
        </button>
      </form>
    </div>
  );
}
