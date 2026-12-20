import React from 'react';
import { ArrowRight, BookOpen, Dices, FileText, Megaphone, MessageSquare, Radio, Shield, Target } from 'lucide-react';
import type { AnnouncementItem, AppOverviewStats, AuthSession } from '../shared/types';
import { SECTION_PHOTOS } from '../shared/media';
import { formatDateShort } from '../lib/api';

interface OverviewPageProps {
  stats: AppOverviewStats | null;
  announcements: AnnouncementItem[];
  session: AuthSession;
  onNavigate: (page: string) => void;
  onOpenAuth: () => void;
}

export function OverviewPage({
  stats,
  announcements,
  session,
  onNavigate,
  onOpenAuth,
}: OverviewPageProps) {
  const pinnedOrRecent = announcements.slice(0, 3);

  const quickDirectories = [
    { id: 'stats', num: '01', title: 'Cấp Chỉ Số Nghệ Sĩ', desc: 'Điền đơn xin cấp chỉ số trước khi báo danh. Chỉ Quản trị viên mới được phép quay ngẫu nhiên.', icon: Dices, photo: SECTION_PHOTOS.studioCastingStats },
    { id: 'dossiers', num: '02', title: 'Văn Khố & Báo Danh', desc: 'Lưu trữ hồ sơ Nghệ sĩ, Doanh nghiệp và Nghề nghiệp khác kèm ảnh đại diện sau khi xét duyệt.', icon: FileText, photo: SECTION_PHOTOS.heroShowbizHall },
    { id: 'products', num: '03', title: 'Sản Phẩm & Ấn Phẩm', desc: 'Cập nhật âm nhạc, phim ảnh, trailer, show giải trí, sự kiện, tạp chí, thương hiệu và tuần san.', icon: BookOpen, photo: SECTION_PHOTOS.pressEditorialProducts },
    { id: 'missions', num: '04', title: 'Nhiệm Vụ Showbiz', desc: 'Bảng nhiệm vụ do Quản trị viên đăng tải. Các OC đã được duyệt có thể bình luận nhận việc.', icon: Target, photo: SECTION_PHOTOS.announcementBriefingDesk },
    { id: 'social', num: '05', title: 'Mạng Xã Hội OC', desc: 'Đăng ký tài khoản MXH có avt và @handle riêng, bảo mật toàn bộ tài khoản thật.', icon: Radio, photo: SECTION_PHOTOS.socialRedcarpetNight },
    { id: 'confessions', num: '06', title: 'Confession Ẩn Danh', desc: 'Gửi chia sẻ, tâng bốc hoặc hạ bệ hoàn toàn ẩn danh. Hỗ trợ đăng ký thuê thuỷ quân riêng tư.', icon: MessageSquare, photo: SECTION_PHOTOS.financeLedgerOffice },
  ];

  return (
    <div className="space-y-12 animate-reveal">
      <section className="grid grid-cols-1 lg:grid-cols-12 border border-[#E2DCD0] bg-white items-stretch">
        <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#856333]">
              Văn Khố Lưu Trữ Nghệ Giới
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.15] font-semibold text-[#1A1816]">
              Kinh Hoa Văn Khố
            </h1>
            <p className="text-sm sm:text-[15px] text-[#554E46] leading-relaxed max-w-lg">
              Hệ thống lưu trữ hồ sơ, điều phối chỉ số nghệ sĩ, cập nhật sản phẩm giải trí và bảo mật quyền riêng tư tuyệt đối cho cộng đồng nhập vai showbiz. Toàn bộ danh mục khởi tạo trống, chờ những hồ sơ đầu tiên ghi danh.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('stats')}
              className="px-5 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Xin cấp chỉ số nghệ sĩ
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dossiers')}
              className="px-5 py-2.5 border border-[#CEC6B6] hover:border-[#1A1816] text-[#1A1816] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Xem văn khố hồ sơ
            </button>
          </div>
        </div>

        {/* Real Editorial Showbiz Photograph */}
        <div className="lg:col-span-5 relative bg-[#1A1816] border-t lg:border-t-0 lg:border-l border-[#E2DCD0] min-h-[280px] overflow-hidden">
          <img
            src={SECTION_PHOTOS.heroShowbizHall}
            alt="Đại sảnh triển lãm và lưu trữ nghệ giới Kinh Hoa"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A1816]/85 via-[#1A1816]/35 to-transparent p-6 flex items-end justify-between text-xs text-white"
          >
            <span className="font-serif italic text-base">Lưu trữ · Thẩm định · Bảo mật</span>
            <span className="font-mono text-[#E6CFA6]">01 — 10</span>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 border border-[#E2DCD0] bg-white divide-y lg:divide-y-0 divide-x divide-[#E2DCD0]">
        <div className="p-6">
          <p className="text-xs text-[#70685E] mb-2">Nghệ sĩ đã duyệt</p>
          <p className="font-mono text-3xl font-medium tabular-nums text-[#1A1816]">{stats?.approvedArtists ?? 0}</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#70685E] mb-2">Doanh nghiệp hoạt động</p>
          <p className="font-mono text-3xl font-medium tabular-nums text-[#1A1816]">{stats?.approvedCompanies ?? 0}</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#70685E] mb-2">Nghề nghiệp khác</p>
          <p className="font-mono text-3xl font-medium tabular-nums text-[#1A1816]">{stats?.approvedOthers ?? 0}</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#70685E] mb-2">Sản phẩm đã lưu trữ</p>
          <p className="font-mono text-3xl font-medium tabular-nums text-[#1A1816]">{stats?.productsCount ?? 0}</p>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex items-end justify-between border-b border-[#E2DCD0] pb-3">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1816]">Phân Khu Lưu Trữ</h2>
          <span className="text-xs text-[#70685E]">Khởi tạo sạch · Không dữ liệu mẫu</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {quickDirectories.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="group bg-white hover:bg-[#FBF9F5] border border-[#E2DCD0] text-left flex flex-col justify-between overflow-hidden transition-colors cursor-pointer"
              >
                <div>
                  <div className="h-36 overflow-hidden bg-[#1A1816] border-b border-[#E2DCD0]">
                    <img
                      src={item.photo}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  </div>
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between text-[#856333]">
                      <span className="font-mono text-xs tabular-nums">{item.num}</span>
                      <Icon className="w-4 h-4 opacity-75" strokeWidth={1.5} />
                    </div>
                    <h3 className="font-serif text-xl font-medium text-[#1A1816] group-hover:text-[#8B1E2E] transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#635B52] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
                <span className="px-5 pb-5 inline-flex items-center gap-1.5 text-xs font-medium text-[#8B1E2E]">
                  Truy cập <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2DCD0] pb-3">
            <h2 className="font-serif text-2xl font-semibold text-[#1A1816] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#8B1E2E]" strokeWidth={1.75} />
              Thông Báo Mới Nhất
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('announcements')}
              className="text-xs font-medium text-[#8B1E2E] hover:underline whitespace-nowrap cursor-pointer"
            >
              Xem tất cả
            </button>
          </div>
          {pinnedOrRecent.length === 0 ? (
            <div className="bg-white border border-[#E2DCD0] px-6 py-10 text-center">
              <p className="font-serif text-lg text-[#1A1816] mb-1">Chưa có thông báo chính thức</p>
              <p className="text-xs text-[#70685E]">
                Chỉ Quản trị viên mới có quyền phát hành thông báo mới tại phân khu này.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E2DCD0] divide-y divide-[#E2DCD0]">
              {pinnedOrRecent.map((ann) => (
                <article key={ann.id} className="p-5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-[#70685E]">
                    <span>{ann.category}</span>
                    {ann.pinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#8B1E2E] font-medium">Đã ghim</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDateShort(ann.createdAt)}</span>
                  </div>
                  <h3 className="font-serif text-lg font-medium text-[#1A1816]">{ann.title}</h3>
                  <p className="text-sm text-[#554E46] line-clamp-2 leading-relaxed">{ann.content}</p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2DCD0] p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-2 text-[#856333]">
            <Shield className="w-4 h-4" strokeWidth={1.75} />
            <span className="text-xs tracking-[0.12em] uppercase font-medium">
              Nguyên Tắc Vận Hành &amp; Bảo Mật
            </span>
          </div>
          <ol className="space-y-3 text-sm text-[#4D4740] leading-relaxed list-decimal list-inside">
            <li>Nghệ sĩ bắt buộc xin và hoàn tất quay chỉ số ngẫu nhiên trước khi nộp hồ sơ báo danh.</li>
            <li>Mọi tài khoản người chơi đăng ký bằng tên đăng nhập và mật khẩu; toàn bộ danh tính thật được ẩn khỏi mạng xã hội và confession.</li>
            <li>Danh sách người thuê thuỷ quân, quyền duyệt/từ chối và sổ thuế/nhận lương chỉ thuộc quyền truy cập duy nhất của Quản trị viên.</li>
          </ol>
          {session.role === 'guest' && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenAuth}
                className="w-full py-2.5 border border-[#1A1816] text-sm font-medium text-[#1A1816] hover:bg-[#1A1816] hover:text-white transition-colors cursor-pointer"
              >
                Đăng ký / Đăng nhập tham gia
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
