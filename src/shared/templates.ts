import type { ProductCategory } from './types';

export interface PostTemplate {
  id: string;
  label: string;
  category: string;
  content: string;
}

export const STAT_REQUEST_TEMPLATE = `[XIN CẤP CHỈ SỐ]

• Tên OC: 
• Vai trò: 
• Công ty quản lý: `;

export const ARTIST_DOSSIER_RULES = [
  'Không tự ý hoạt động khi chưa được xác nhận báo danh.',
  'Chỉ nhận hình ảnh đại diện là nghệ sĩ Trung Quốc và Hàn Quốc.',
  'Báo danh tại phần trả lời bình luận của chủ quản công ty (nếu là nghệ sĩ trực thuộc công ty).',
  'Không thay đổi nội dung hồ sơ đã duyệt nếu chưa có sự đồng ý của Quản trị.',
  'Tuân thủ đúng các điều khoản và luật.',
];

export const GENERAL_DOSSIER_RULES = [
  'Không tự ý hoạt động khi chưa được xác nhận báo danh.',
  'Không thay đổi nội dung hồ sơ đã duyệt nếu chưa có sự đồng ý của Quản trị.',
  'Tuân thủ đúng các điều khoản và luật.',
];

export const SOCIAL_POST_TEMPLATES: PostTemplate[] = [
  {
    id: 'mxh_personal',
    label: 'Bài đăng cá nhân / Tự sự',
    category: 'Cá nhân',
    content: `[CẬP NHẬT TRẠNG THÁI]

• Nhân vật (OC): 
• Địa điểm / Thời điểm: 
• Nội dung chia sẻ:

#Hashtag`,
  },
  {
    id: 'mxh_schedule',
    label: 'Thông báo lịch trình',
    category: 'Nghệ sĩ / Công ty',
    content: `[LỊCH TRÌNH HOẠT ĐỘNG]

• Nghệ sĩ / Đơn vị: 
• Thời gian: 
• Sự kiện / Chương trình: 
• Ghi chú: `,
  },
  {
    id: 'mxh_pr',
    label: 'Tuyên truyền sản phẩm / PR',
    category: 'Truyền thông',
    content: `[TUYÊN TRUYỀN]

• Tên sản phẩm: 
• Vai trò tham gia: 
• Thời gian phát hành: 
• Lời nhắn gửi khán giả: 

#Hashtag`,
  },
  {
    id: 'mxh_press',
    label: 'Thông cáo báo chí / Đính chính',
    category: 'Doanh nghiệp',
    content: `[THÔNG CÁO CHÍNH THỨC]

• Đơn vị phát ngôn: 
• Nội dung sự việc: 
• Lập trường & hướng xử lý: 
• Kính báo.`,
  },
];

export const PRODUCT_TEMPLATES: Record<ProductCategory, string> = {
  'Âm nhạc': `[PHÁT HÀNH ÂM NHẠC]

• Tên ca khúc / Album / EP: 
• Nghệ sĩ trình bày: 
• Sáng tác / Sản xuất: 
• Công ty phát hành: 
• Thể loại: 
• Ngày ra mắt: 
• Giới thiệu ngắn / Ý niệm chủ đạo: 
• Đường dẫn nghe thử (nếu có): `,

  'Phim': `[CÔNG BỐ DỰ ÁN PHIM]

• Tên tác phẩm: 
• Thể loại / Số tập: 
• Đạo diễn / Biên kịch: 
• Dàn diễn viên chính: 
• Đơn vị sản xuất: 
• Ngày khai máy / Lên sóng: 
• Tóm tắt nội dung: `,

  'Trailer âm nhạc / Phim': `[TRAILER / TEASER]

• Tên dự án: 
• Loại video (Teaser / Official Trailer / MV Preview): 
• Nghệ sĩ / Đoàn phim: 
• Thời lượng: 
• Thời gian công chiếu chính thức: 
• Điểm nhấn trong trailer: 
• Đường dẫn xem (nếu có): `,

  'Show giải trí': `[SHOW GIẢI TRÍ]

• Tên chương trình: 
• Đơn vị sản xuất / Nền tảng phát sóng: 
• Thể loại (Thực tế / Tạp kỹ / Âm nhạc / Sống còn): 
• MC & Khách mời cố định: 
• Lịch phát sóng: 
• Nội dung tập / Điểm nổi bật: `,

  'Sự kiện': `[SỰ KIỆN / THẢM ĐỎ / LỄ TRAO GIẢI]

• Tên sự kiện: 
• Đơn vị tổ chức: 
• Thời gian & Địa điểm: 
• Khách mời tham dự: 
• Hạng mục / Hoạt động chính: 
• Tường thuật ngắn: `,

  'Tạp chí': `[ẤN PHẨM TẠP CHÍ]

• Tên tạp chí & Số phát hành: 
• Gương mặt trang bìa: 
• Chủ đề (Concept): 
• Nhiếp ảnh / Stylist / Trang phục tài trợ: 
• Ngày mở bán: 
• Trích dẫn phỏng vấn nổi bật: `,

  'Thương hiệu': `[HỢP TÁC THƯƠNG HIỆU]

• Tên thương hiệu: 
• Nghệ sĩ / Đơn vị hợp tác: 
• Danh phận (Đại sứ toàn cầu / Bạn thân / Người phát ngôn / Gương mặt chiến dịch): 
• Dòng sản phẩm quảng bá: 
• Ngày công bố chính thức: 
• Ghi chú chiến dịch: `,

  'Tuần san': `[TUẦN SAN SHOWBIZ]

• Tên tuần san & Kỳ số: 
• Đơn vị biên tập: 
• Tiêu điểm trang nhất: 
• Bảng tin tổng hợp trong tuần:
  1. 
  2. 
  3. 
• Góc bình luận / Đánh giá: `,
};

export const THUY_QUAN_TEMPLATE = `[HỒ SƠ THUÊ THUỶ QUÂN]

• Mục tiêu / ID bài viết: 
• Loại gói dịch vụ: 
• Hướng dẫn nội dung bình luận: 
• Lưu ý riêng tư cho quản trị: `;
