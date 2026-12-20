import React, { useState } from 'react';
import { Pin, Plus, Trash2 } from 'lucide-react';
import type { AnnouncementItem, AuthSession } from '../shared/types';
import { SECTION_PHOTOS } from '../shared/media';
import { apiRequest, formatDateTime } from '../lib/api';
import { EmptyState, PageHeroBanner } from '../components/UiPrimitives';

interface AnnouncementsPageProps {
  items: AnnouncementItem[];
  session: AuthSession;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const CATEGORIES: AnnouncementItem['category'][] = ['Quy định', 'Sự kiện', 'Cập nhật', 'Hệ thống', 'Khẩn cấp'];

export function AnnouncementsPage({ items, session, onRefresh, notify }: AnnouncementsPageProps) {
  const isAdmin = session.role === 'admin';
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AnnouncementItem['category']>('Cập nhật');
  const [content, setContent] = useState('');
  const [pinned, setPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/announcements', {
        method: 'POST',
        body: JSON.stringify({ title, category, content, pinned }),
      });
      setTitle('');
      setContent('');
      setPinned(false);
      setShowForm(false);
      await onRefresh();
      notify('Đã đăng thông báo chính thức.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể đăng thông báo.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/announcements/${id}`, { method: 'DELETE' });
      await onRefresh();
      notify('Đã gỡ thông báo.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xoá thông báo.', 'error');
    }
  };

  return (
    <div className="space-y-8 animate-reveal">
      <PageHeroBanner
        imageSrc={SECTION_PHOTOS.announcementBriefingDesk}
        imageAlt="Bàn thông cáo báo chí và tài liệu điều hành chính thức"
        kicker="Kênh Phát Ngôn Chính Thức"
        title="Thông Báo"
        description="Mọi quy định mới, lịch sự kiện, thông báo hệ thống và cập nhật luật chơi. Chỉ Quản trị viên mới có quyền đăng tải."
        action={
          isAdmin ? (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showForm ? 'Đóng biểu mẫu' : 'Đăng thông báo'}
            </button>
          ) : undefined
        }
      />

      {isAdmin && showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-[#E2DCD0] p-6 sm:p-8 space-y-5 animate-reveal">
          <h2 className="font-serif text-xl font-semibold text-[#1A1816]">Soạn thông báo mới</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">Tiêu đề thông báo</label>
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={180} className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">Phân loại</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as AnnouncementItem['category'])} className="w-full border border-[#CEC6B6] bg-white px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4D4740] mb-1.5">Nội dung chi tiết</label>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} required rows={6} maxLength={4000} className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm leading-relaxed focus:border-[#8B1E2E] focus:outline-none" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E2DCD0]">
            <label className="inline-flex items-center gap-2 text-sm text-[#4D4740] cursor-pointer">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="accent-[#8B1E2E] w-4 h-4" />
              Ghim thông báo lên đầu trang
            </label>
            <button type="submit" disabled={submitting} className="px-5 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] disabled:opacity-60 text-white text-sm font-medium cursor-pointer">
              {submitting ? 'Đang đăng...' : 'Phát hành thông báo'}
            </button>
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <EmptyState title="Chưa có thông báo nào" description="Khi Quản trị viên đăng tải quy định, lịch hoạt động hoặc tin tức quan trọng, nội dung sẽ xuất hiện tại đây." />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <article key={item.id} className="bg-white border border-[#E2DCD0] p-6 sm:p-8 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#70685E]">
                  <span className="font-medium text-[#856333]">{item.category}</span>
                  {item.pinned && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-[#8B1E2E] font-medium"><Pin className="w-3 h-3" /> Đã ghim</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums font-mono">{formatDateTime(item.createdAt)}</span>
                </div>
                {isAdmin && (
                  <button type="button" onClick={() => handleDelete(item.id)} className="inline-flex items-center gap-1 text-xs text-[#70685E] hover:text-[#8B1E2E] cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" /> Xoá
                  </button>
                )}
              </div>
              <h2 className="font-serif text-2xl font-semibold text-[#1A1816]">{item.title}</h2>
              <div className="text-sm text-[#3F3933] leading-relaxed whitespace-pre-line max-w-3xl">{item.content}</div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
