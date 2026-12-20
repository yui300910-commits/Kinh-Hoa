import React, { useState } from 'react';
import { Megaphone, Send, Trash2 } from 'lucide-react';
import type { AuthSession, ConfessionPost } from '../shared/types';
import { SECTION_PHOTOS } from '../shared/media';
import { apiRequest, formatDateTime } from '../lib/api';
import { EmptyState, PageHeroBanner } from '../components/UiPrimitives';

interface ConfessionsPageProps {
  items: ConfessionPost[];
  session: AuthSession;
  onRefresh: () => Promise<void>;
  onHireThuyQuan: (target: {
    targetType: 'confession';
    targetId: string;
    targetLabel: string;
  }) => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MOODS: ConfessionPost['mood'][] = [
  'Trung lập',
  'Tâng bốc',
  'Hạ bệ',
  'Tin đồn',
  'Tự sự',
];

export function ConfessionsPage({
  items,
  session,
  onRefresh,
  onHireThuyQuan,
  notify,
}: ConfessionsPageProps) {
  const isAdmin = session.role === 'admin';
  const [targetName, setTargetName] = useState('');
  const [mood, setMood] = useState<ConfessionPost['mood']>('Trung lập');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/confessions', {
        method: 'POST',
        body: JSON.stringify({ targetName, mood, content }),
      });
      setTargetName('');
      setContent('');
      await onRefresh();
      notify('Đã gửi confession ẩn danh thành công.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể gửi confession.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/confessions/${id}`, { method: 'DELETE' });
      await onRefresh();
      notify('Đã xoá confession.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xoá confession.', 'error');
    }
  };

  return (
    <div className="space-y-8 animate-reveal">
      <PageHeroBanner
        imageSrc={SECTION_PHOTOS.socialRedcarpetNight}
        imageAlt="Không gian sự kiện đêm và chuyên mục confession ẩn danh"
        kicker="Kênh Thảo Luận Ẩn Danh"
        title="Confession"
        description="Ai cũng có thể đăng tải ẩn danh để khen ngợi, tâng bốc, hạ bệ, tung tin đồn hoặc tâm sự. Không lưu danh tính người gửi. Hỗ trợ thuê thuỷ quân đẩy bài trực tiếp."
      />

      <form onSubmit={handleSubmit} className="bg-white border border-[#E2DCD0] p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFEBE3]">
          <h2 className="font-serif text-xl font-semibold text-[#1A1816]">Gửi Confession Ẩn Danh</h2>
          <span className="text-xs text-[#70685E]">Không yêu cầu đăng nhập · 100% giấu tên</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
              Đối tượng nhắc tới (tuỳ chọn)
            </label>
            <input
              type="text"
              value={targetName}
              onChange={(e) => setTargetName(e.target.value)}
              maxLength={140}
              placeholder="Tên nghệ sĩ, công ty hoặc ẩn danh..."
              className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
              Sắc thái nội dung
            </label>
            <select
              value={mood}
              onChange={(e) => setMood(e.target.value as ConfessionPost['mood'])}
              className="w-full border border-[#CEC6B6] bg-white px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
            >
              {MOODS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
            Nội dung confession
          </label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
            minLength={5}
            maxLength={3000}
            rows={4}
            placeholder="Viết điều bạn muốn chia sẻ ẩn danh..."
            className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm leading-relaxed focus:border-[#8B1E2E] focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1A1816] hover:bg-[#332E29] disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {submitting ? 'Đang gửi...' : 'Đăng ẩn danh'}
          </button>
        </div>
      </form>

      {items.length === 0 ? (
        <EmptyState
          title="Chưa có confession nào"
          description="Mọi chia sẻ ẩn danh từ cộng đồng sẽ được hiển thị tại đây."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {items.map((cfs) => (
            <article key={cfs.id} className="bg-white border border-[#E2DCD0] p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[#70685E]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono">{cfs.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#856333]">{cfs.mood}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDateTime(cfs.createdAt)}</span>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(cfs.id)}
                      className="text-[#70685E] hover:text-[#8B1E2E] cursor-pointer"
                      aria-label="Xoá confession"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {cfs.targetName && (
                  <p className="text-xs text-[#554E46]">
                    Nhắc tới: <span className="font-medium text-[#1A1816]">{cfs.targetName}</span>
                  </p>
                )}

                <p className="text-sm text-[#1A1816] leading-relaxed whitespace-pre-line">
                  {cfs.content}
                </p>
              </div>

              <div className="pt-3 border-t border-[#EFEBE3] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#70685E]">
                  Người gửi: Ẩn danh
                  {cfs.thuyQuanBoostCount > 0 ? ` · Đã thuê thuỷ quân (${cfs.thuyQuanBoostCount})` : ''}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onHireThuyQuan({
                      targetType: 'confession',
                      targetId: cfs.id,
                      targetLabel: `Confession ${cfs.id}${cfs.targetName ? ` (${cfs.targetName})` : ''}`,
                    })
                  }
                  className="inline-flex items-center gap-1.5 font-medium text-[#8B1E2E] hover:underline whitespace-nowrap cursor-pointer"
                >
                  <Megaphone className="w-3.5 h-3.5" /> Thuê thuỷ quân
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
