import type { Metadata } from "next";
import LegalShell, { LegalH2, LegalList } from "@/components/legal/LegalShell";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Nguyên tắc cộng đồng",
  description:
    "Nguyên tắc cộng đồng Neardy: tôn trọng, an toàn, không quấy rối, cách báo cáo và quy trình xử lý vi phạm.",
  path: "/community",
});

export default function CommunityPage() {
  return (
    <LegalShell title="Nguyên tắc cộng đồng" updated="11/12/2026">
      <p>
        Trang này thể hiện văn hóa và tiêu chuẩn mà Neardy mong muốn mọi người cùng giữ. Càng tôn
        trọng nhau, cộng đồng càng đáng tin và dễ kết nối.
      </p>

      <LegalH2>1. Tôn trọng mọi người</LegalH2>
      <p>
        Đối xử công bằng, không kỳ thị vì giới tính, tuổi tác, ngoại hình, vùng miền, quan điểm hay
        hoàn cảnh. Khác biệt là bình thường — xúc phạm thì không.
      </p>

      <LegalH2>2. Giao tiếp văn minh, lịch sự</LegalH2>
      <LegalList
        items={[
          "Nói chuyện rõ ràng, không dùng lời lẽ thô tục để xúc phạm.",
          "Không gửi tin liên tục khi người kia đã từ chối hoặc không phản hồi.",
          "Tôn trọng ranh giới: “không” nghĩa là dừng lại.",
        ]}
      />

      <LegalH2>3. Không quấy rối hoặc bắt nạt</LegalH2>
      <p>
        Cấm đe dọa, theo dõi gây sợ hãi, bắt nạt, gửi nội dung tình dục không được đồng ý, hoặc ép
        buộc người khác chia sẻ thông tin / ảnh riêng tư.
      </p>

      <LegalH2>4. Không giả mạo danh tính</LegalH2>
      <p>
        Dùng ảnh và thông tin phản ánh đúng bạn. Không giả danh người khác, không tạo hồ sơ giả để
        lừa đảo hoặc quấy rối.
      </p>

      <LegalH2>5. Không lừa đảo hoặc lợi dụng người khác</LegalH2>
      <LegalList
        items={[
          "Không xin tiền, mã OTP, thông tin ngân hàng.",
          "Không dụ dỗ đầu tư, đa cấp, việc “kiếm tiền dễ”.",
          "Không lợi dụng khoảng cách “quanh đây” để ép gặp hoặc chiếm đoạt.",
        ]}
      />

      <LegalH2>6. Không chia sẻ nội dung nhạy cảm, bạo lực hoặc bất hợp pháp</LegalH2>
      <p>
        Không đăng / gửi nội dung khiêu dâm trái phép, bạo lực cực đoan, khích lệ tự hại, hoặc bất
        kỳ nội dung bị pháp luật cấm.
      </p>

      <LegalH2>7. Tôn trọng quyền riêng tư và thông tin cá nhân</LegalH2>
      <LegalList
        items={[
          "Không đòi địa chỉ nhà, nơi làm, giấy tờ tùy thân.",
          "Không chụp / phát tán ảnh hoặc tin nhắn riêng tư của người khác khi chưa được phép.",
          "Không dùng khoảng cách trên app để suy ra và công khai vị trí chính xác của người khác.",
        ]}
      />

      <LegalH2>8. An toàn khi trò chuyện và gọi điện / gọi video</LegalH2>
      <LegalList
        items={[
          "Giữ thông tin nhạy cảm cho đến khi bạn thực sự tin tưởng.",
          "Không ghi âm / ghi hình cuộc gọi khi chưa đồng ý.",
          "Gặp ngoài đời: chọn nơi công cộng, báo người thân, có thể rời đi bất cứ lúc nào.",
        ]}
      />

      <LegalH2>9. Không spam hoặc thao túng hệ thống</LegalH2>
      <p>
        Không gửi tin hàng loạt, quảng cáo trái phép, tạo nhiều tài khoản ảo, dùng phần mềm tự động
        hoặc tìm cách phá / vượt hệ thống bảo vệ của Neardy.
      </p>

      <LegalH2>10. Cách báo cáo người dùng hoặc nội dung vi phạm</LegalH2>
      <LegalList
        items={[
          "Trong app: dùng nút Báo cáo trên hồ sơ, tin nhắn hoặc bài đăng (khi có).",
          "Chặn người dùng: vào hồ sơ / cuộc trò chuyện và chọn Chặn để họ không còn nhắn / tương tác với bạn.",
          "Gửi thêm chi tiết qua trang Liên hệ (chủ đề “Báo cáo vi phạm”) kèm ảnh chụp màn hình nếu có.",
        ]}
      />

      <LegalH2>11. Quy trình xử lý vi phạm</LegalH2>
      <p>Tùy mức độ, Neardy có thể áp dụng lần lượt hoặc bỏ qua các bước nhẹ hơn:</p>
      <LegalList
        items={[
          "Nhắc nhở.",
          "Gỡ bỏ nội dung.",
          "Hạn chế tính năng (ví dụ tạm ngưng nhắn tin / hiện quanh đây).",
          "Tạm khóa tài khoản.",
          "Khóa tài khoản vĩnh viễn.",
        ]}
      />
      <p>
        Trường hợp nghiêm trọng (đe dọa an toàn, lừa đảo, tái phạm nặng) có thể bị xử lý ngay ở mức
        cao hơn mà không cần nhắc nhở trước.
      </p>

      <LegalH2>12. Hướng dẫn nhanh: báo cáo & chặn</LegalH2>
      <LegalList
        items={[
          "Báo cáo: mô tả rõ chuyện gì xảy ra, thời điểm, và đính kèm bằng chứng nếu có.",
          "Chặn: ngăn người đó tiếp tục liên hệ bạn trên Neardy; nên chặn ngay nếu cảm thấy không an toàn.",
          "Nếu bị đe dọa ngoài đời hoặc nghi phạm tội, hãy liên hệ cơ quan chức năng địa phương — Neardy hỗ trợ trong phạm vi kỹ thuật và pháp lý cho phép.",
        ]}
      />

      <p
        className="mt-6 rounded-xl px-4 py-3 text-sm leading-relaxed"
        style={{
          backgroundColor: "color-mix(in srgb, var(--neardy-primary) 12%, transparent)",
          border: "1px solid color-mix(in srgb, var(--neardy-primary) 28%, transparent)",
          color: "var(--neardy-fg)",
        }}
      >
        Neardy là nơi mọi người có thể kết nối, chia sẻ và tìm thấy những người thú vị xung quanh
        mình. Hãy cùng xây dựng một cộng đồng an toàn, thân thiện và văn minh.
      </p>
    </LegalShell>
  );
}
