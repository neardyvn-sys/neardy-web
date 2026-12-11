import type { Metadata } from "next";
import LegalShell, { LegalH2, LegalList } from "@/components/legal/LegalShell";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Điều khoản sử dụng",
  description:
    "Điều khoản sử dụng Neardy: tài khoản, nội dung, nhắn tin, cuộc gọi, hành vi bị cấm và giải quyết khiếu nại.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <LegalShell title="Điều khoản sử dụng" updated="11/12/2026">
      <LegalH2>1. Giới thiệu và chấp thuận điều khoản</LegalH2>
      <p>
        Chào mừng bạn đến với Neardy — nền tảng giúp tìm và kết nối với người đang ở gần theo khoảng
        cách ước lượng, nhắn tin, gọi điện / gọi video và chia sẻ nội dung. Khi tạo tài khoản hoặc
        tiếp tục sử dụng dịch vụ, bạn xác nhận đã đọc, hiểu và đồng ý với Điều khoản sử dụng này
        cùng Chính sách bảo mật. Nếu không đồng ý, vui lòng ngừng sử dụng Neardy.
      </p>

      <LegalH2>2. Điều kiện đăng ký tài khoản</LegalH2>
      <LegalList
        items={[
          "Bạn cần có năng lực dân sự phù hợp theo pháp luật Việt Nam để sử dụng dịch vụ trực tuyến.",
          "Với tính năng làm quen / gặp gỡ ngoài đời, chúng tôi khuyến nghị người dùng từ 18 tuổi trở lên.",
          "Thông tin đăng ký (email, tên hiển thị…) phải trung thực, không giả mạo người khác.",
          "Mỗi người nên dùng tài khoản cho mục đích cá nhân hợp pháp; tài khoản tạo hàng loạt để spam sẽ bị xử lý.",
        ]}
      />

      <LegalH2>3. Quy định về tài khoản và bảo mật</LegalH2>
      <LegalList
        items={[
          "Bạn chịu trách nhiệm bảo mật mật khẩu, thiết bị đăng nhập và không chia sẻ tài khoản.",
          "Thông báo ngay cho Neardy nếu nghi ngờ tài khoản bị xâm nhập.",
          "Chúng tôi có thể yêu cầu xác minh email hoặc các biện pháp bảo mật bổ sung khi cần.",
          "Neardy có quyền tạm khóa tài khoản khi phát hiện rủi ro bảo mật hoặc hành vi bất thường.",
        ]}
      />

      <LegalH2>4. Quyền và nghĩa vụ của người dùng</LegalH2>
      <p>
        <strong style={{ color: "var(--neardy-fg)" }}>Bạn có quyền:</strong> sử dụng các tính năng
        được cung cấp; chỉnh sửa hồ sơ; thiết lập quyền riêng tư; báo cáo nội dung / người dùng vi
        phạm; yêu cầu hỗ trợ hoặc xóa tài khoản theo quy trình.
      </p>
      <p>
        <strong style={{ color: "var(--neardy-fg)" }}>Bạn có nghĩa vụ:</strong> tuân thủ pháp luật
        và điều khoản này; tôn trọng người dùng khác; không làm hại hệ thống; chịu trách nhiệm về
        nội dung và hành vi của mình trên Neardy.
      </p>

      <LegalH2>5. Quy định về nội dung do người dùng đăng tải</LegalH2>
      <LegalList
        items={[
          "Bạn giữ quyền đối với nội dung mình tạo (bài đăng, ảnh, tin nhắn…).",
          "Bạn cho phép Neardy lưu trữ và hiển thị nội dung đó để vận hành dịch vụ theo cài đặt riêng tư của bạn.",
          "Không đăng nội dung xâm phạm bản quyền, đời tư, hoặc nội dung bất hợp pháp.",
          "Neardy có thể gỡ nội dung vi phạm mà không cần báo trước trong trường hợp khẩn cấp hoặc theo yêu cầu pháp lý.",
        ]}
      />

      <LegalH2>6. Quy định về nhắn tin và gọi điện / gọi video</LegalH2>
      <LegalList
        items={[
          "Tin nhắn và cuộc gọi chỉ dành cho giao tiếp tự nguyện giữa người dùng.",
          "Không gửi tin rác, quảng cáo trái phép, hoặc nội dung quấy rối qua tin nhắn / cuộc gọi.",
          "Cuộc gọi diễn ra trực tiếp giữa hai thiết bị; Neardy không ghi lại nội dung cuộc nói chuyện.",
          "Chất lượng cuộc gọi phụ thuộc mạng và thiết bị của mỗi bên.",
          "Không ghi âm / ghi hình cuộc gọi khi chưa được đồng ý hoặc khi pháp luật không cho phép.",
        ]}
      />

      <LegalH2>7. Các hành vi bị nghiêm cấm</LegalH2>
      <LegalList
        items={[
          "Quấy rối, đe dọa, bắt nạt người khác.",
          "Lừa đảo, giả mạo danh tính hoặc giả danh tổ chức.",
          "Spam và quảng cáo trái phép.",
          "Phát tán nội dung bất hợp pháp, bạo lực cực đoan, khiêu dâm trái phép.",
          "Xâm phạm quyền riêng tư (bao gồm thu thập / phát tán thông tin cá nhân hoặc vị trí để làm hại người khác).",
          "Sử dụng nền tảng cho mục đích vi phạm pháp luật; phá hoại hệ thống; dùng phần mềm tự động trái phép.",
        ]}
      />

      <LegalH2>8. Quyền kiểm duyệt, hạn chế hoặc khóa tài khoản</LegalH2>
      <p>
        Neardy có quyền xem xét báo cáo, gỡ nội dung, hạn chế tính năng, tạm khóa hoặc khóa vĩnh
        viễn tài khoản khi phát hiện vi phạm điều khoản, quy tắc cộng đồng, hoặc để bảo vệ người
        dùng và hệ thống. Mức xử lý tùy theo mức độ nghiêm trọng và lịch sử vi phạm.
      </p>

      <LegalH2>9. Quyền sở hữu trí tuệ</LegalH2>
      <p>
        Tên, logo, giao diện và mã nguồn của Neardy thuộc quyền sở hữu của chúng tôi hoặc bên cấp
        phép. Bạn không được sao chép, sửa đổi hay khai thác thương mại trái phép. Nội dung người
        dùng đăng vẫn thuộc về người tạo, trừ phạm vi cấp phép nêu ở mục 5.
      </p>

      <LegalH2>10. Giới hạn trách nhiệm</LegalH2>
      <LegalList
        items={[
          "Dịch vụ được cung cấp theo tình trạng hiện có.",
          "Neardy không bảo đảm người dùng khác ngoài đời đúng như hồ sơ, cũng không bảo đảm an toàn khi bạn chủ động gặp mặt.",
          "Trong phạm vi pháp luật cho phép, chúng tôi không chịu trách nhiệm thiệt hại gián tiếp phát sinh từ việc sử dụng dịch vụ, hành vi của người dùng khác, hoặc sự cố kỹ thuật / mạng.",
        ]}
      />

      <LegalH2>11. Thay đổi điều khoản</LegalH2>
      <p>
        Chúng tôi có thể cập nhật Điều khoản và ghi ngày cập nhật trên trang này. Việc tiếp tục sử
        dụng sau khi cập nhật đồng nghĩa bạn chấp nhận bản mới, trừ khi pháp luật yêu cầu hình thức
        đồng ý khác.
      </p>

      <LegalH2>12. Thông tin liên hệ và giải quyết khiếu nại</LegalH2>
      <p>
        Mọi thắc mắc, khiếu nại về dịch vụ hoặc tài khoản, vui lòng liên hệ qua trang{" "}
        <a href="/contact" className="underline" style={{ color: "var(--neardy-primary-soft)" }}>
          Liên hệ
        </a>{" "}
        hoặc email <strong style={{ color: "var(--neardy-fg)" }}>support@neardy.vn</strong>. Chúng
        tôi sẽ tiếp nhận và phản hồi trong thời gian hợp lý. Khiếu nại liên quan an toàn / bị làm hại
        sẽ được ưu tiên xem xét.
      </p>
    </LegalShell>
  );
}
