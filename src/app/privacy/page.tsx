import type { Metadata } from "next";
import LegalShell, { LegalH2, LegalList } from "@/components/legal/LegalShell";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Chính sách bảo mật",
  description:
    "Chính sách bảo mật của Neardy: dữ liệu tài khoản, khoảng cách gần bạn, tin nhắn, cuộc gọi và quyền riêng tư.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <LegalShell title="Chính sách bảo mật" updated="11/12/2026">
      <p>
        Neardy tôn trọng quyền riêng tư của bạn. Trang này giải thích rõ: chúng tôi lấy thông tin gì,
        dùng để làm gì, và bạn kiểm soát ra sao — viết bằng lời giản dị, không cần hiểu kỹ thuật.
      </p>

      <LegalH2>1. Thông tin chúng tôi thu thập</LegalH2>
      <LegalList
        items={[
          "Tài khoản: email, tên hiển thị, ảnh, ngày sinh, giới tính, tiểu sử.",
          "Vị trí gần đúng: máy bạn gửi vị trí để Neardy tính “cách bao xa”. Người khác chỉ có thể thấy khoảng cách ước lượng (nếu bạn cho phép), không thấy địa chỉ nhà hay điểm trên bản đồ.",
          "Nội dung bạn tạo: tin nhắn, bài đăng, ảnh/video bạn tải lên, nội dung báo cáo.",
          "Cuộc gọi: chúng tôi chỉ lưu trạng thái cuộc gọi (ví dụ đã gọi / kết thúc), không ghi âm hay ghi hình nội dung cuộc nói chuyện.",
          "Thông báo trên điện thoại: nếu bạn bật, hệ thống lưu thông tin cần thiết để gửi thông báo (ví dụ cuộc gọi đến).",
          "Thông tin kỹ thuật cơ bản: loại trình duyệt, lỗi hệ thống — để app chạy ổn định và an toàn hơn.",
        ]}
      />

      <LegalH2>2. Chúng tôi dùng thông tin để làm gì</LegalH2>
      <LegalList
        items={[
          "Cho bạn tìm người quanh đây, nhắn tin, kết bạn, gọi điện / gọi video.",
          "Hiện khoảng cách ước lượng và bộ lọc theo lựa chọn của bạn.",
          "Bảo vệ tài khoản, chống gian lận, xử lý báo cáo.",
          "Gửi thông báo quan trọng khi bạn đã đồng ý (ví dụ có cuộc gọi đến).",
          "Cải thiện sản phẩm từ số liệu tổng hợp. Chúng tôi không bán thông tin cá nhân của bạn.",
        ]}
      />

      <LegalH2>3. Có chia sẻ cho ai không?</LegalH2>
      <p>
        Chúng tôi không bán dữ liệu của bạn. Một số đối tác kỹ thuật (máy chủ, lưu ảnh, gửi email/mã
        xác minh, gửi thông báo) có thể xử lý dữ liệu giúp vận hành Neardy — chỉ trong phạm vi cần
        thiết. Khi pháp luật yêu cầu, chúng tôi có thể phải cung cấp thông tin theo quy định.
      </p>

      <LegalH2>4. Vị trí & khoảng cách</LegalH2>
      <LegalList
        items={[
          "Bạn có thể tắt chia sẻ vị trí hoặc ẩn khỏi danh sách “quanh đây” trong cài đặt.",
          "Bạn có thể tắt “Hiện khoảng cách” để người khác không thấy bạn cách bao xa.",
          "Neardy dùng vị trí để tính khoảng cách; giao diện không cho người khác xem bản đồ ghim đúng chỗ bạn đang đứng.",
        ]}
      />

      <LegalH2>5. Lưu trữ & bảo vệ</LegalH2>
      <p>
        Thông tin được lưu trên hệ thống của Neardy và đối tác hosting. Chúng tôi dùng kết nối bảo
        mật và hạn chế người được truy cập. Không dịch vụ nào trên Internet an toàn tuyệt đối, nên
        bạn cũng nên giữ mật khẩu riêng và không chia sẻ mã đăng nhập.
      </p>

      <LegalH2>6. Quyền của bạn</LegalH2>
      <LegalList
        items={[
          "Xem và sửa hồ sơ trong ứng dụng.",
          "Chỉnh quyền riêng tư: ai thấy bạn quanh đây, ai nhắn tin / gọi được, ai xem tường.",
          "Yêu cầu xóa tài khoản hoặc dữ liệu qua trang Liên hệ hoặc phần cài đặt bảo mật (khi có).",
          "Tắt thông báo hoặc quyền vị trí ngay trên trình duyệt / điện thoại.",
        ]}
      />

      <LegalH2>7. Cookie & dữ liệu trên máy bạn</LegalH2>
      <p>
        Neardy lưu một ít dữ liệu trên thiết bị để giữ phiên đăng nhập, giao diện (sáng/tối) và để
        mở app nhanh hơn khi bạn cài lên màn hình chính. Chúng tôi không dùng quảng cáo bên thứ ba
        theo dõi bạn khắp các trang web khác (trừ khi sau này có thông báo thay đổi rõ ràng).
      </p>

      <LegalH2>8. Liên hệ về bảo mật</LegalH2>
      <p>
        Có câu hỏi về dữ liệu cá nhân? Vào trang{" "}
        <a href="/contact" className="underline" style={{ color: "var(--neardy-primary-soft)" }}>
          Liên hệ
        </a>{" "}
        hoặc gửi email tới support@neardy.vn.
      </p>
    </LegalShell>
  );
}
