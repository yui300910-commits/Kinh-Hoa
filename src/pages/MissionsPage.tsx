import React, { useMemo, useState } from 'react';
import { Lock, Plus, Trash2, Unlock } from 'lucide-react';
import type { AuthSession, MissionCategory, MissionItem } from '../shared/types';
import { SECTION_PHOTOS } from '../shared/media';
import { apiRequest, formatDateTime, isSafeMediaUrl } from '../lib/api';
import { AvatarCircle, EmptyState, PageHeroBanner } from '../components/UiPrimitives';

interface MissionsPageProps {
  items: MissionItem[];
  session: AuthSession;
  onRefresh: () => Promise<void>;
  onOpenAuth: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MISSION_CATEGORIES: MissionCategory[] = ['Cá nhân', 'Doanh nghiệp', 'Nghệ sĩ', 'Sự kiện', 'Khác'];

export function MissionsPage({ items, session, onRefresh, onOpenAuth, notify }: MissionsPageProps) {
  const isAdmin = session.role === 'admin';
  const approvedOcs = session.player?.approvedDossiers || [];
  const [filterCat, setFilterCat] = useState<'all' | MissionCategory>('all');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MissionCategory>('Nghệ sĩ');
  const [description, setDescription] = useState('');
  const [rewardText, setRewardText] = useState('');
  const [deadline, setDeadline] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [claimNotes, setClaimNotes] = useState<Record<string, string>>({});
  const [claimOcs, setClaimOcs] = useState<Record<string, string>>({});

  const filtered = useMemo(() => (filterCat === 'all' ? items : items.filter((m) => m.category === filterCat)), [items, filterCat]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/missions', { method: 'POST', body: JSON.stringify({ title, category, description, rewardText, deadline }) });
      setTitle(''); setDescription(''); setRewardText(''); setDeadline(''); setShowForm(false);
      await onRefresh();
      notify('Đã đăng nhiệm vụ mới.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể đăng nhiệm vụ.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (m: MissionItem) => {
    try {
      await apiRequest(`/api/missions/${m.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: m.status === 'open' ? 'closed' : 'open' }) });
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể đổi trạng thái.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/missions/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xoá nhiệm vụ.', 'error');
    }
  };

  const handleClaim = async (e: React.FormEvent, missionId: string) => {
    e.preventDefault();
    if (session.role === 'guest') { onOpenAuth(); return; }
    const note = (claimNotes[missionId] || '').trim();
    if (!note) return;
    try {
      await apiRequest(`/api/missions/${missionId}/comments`, { method: 'POST', body: JSON.stringify({ note, dossierId: claimOcs[missionId] || approvedOcs[0]?.id || '' }) });
      setClaimNotes((prev) => ({ ...prev, [missionId]: '' }));
      await onRefresh();
      notify('Đã bình luận nhận nhiệm vụ.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể gửi bình luận.', 'error');
    }
  };

  const ocLabel = (d: (typeof approvedOcs)[number]) => (d.type === 'artist' ? d.stageName : d.type === 'company' ? d.businessName : d.fullName);

  return (
    <div className="space-y-8 animate-reveal">
      <PageHeroBanner
        imageSrc={SECTION_PHOTOS.announcementBriefingDesk}
        imageAlt="Bảng điều phối nhiệm vụ và lịch trình nghệ sĩ"
        kicker="Bảng Điều Phối Hoạt Động"
        title="Nhiệm Vụ"
        description="Phân loại cá nhân, doanh nghiệp, nghệ sĩ, sự kiện. Chỉ Quản trị viên được đăng bài; các OC đã duyệt có thể bình luận nhận nhiệm vụ."
        action={isAdmin ? (
          <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8B1E2E] text-white text-sm font-medium whitespace-nowrap cursor-pointer">
            <Plus className="w-4 h-4" /> {showForm ? 'Đóng biểu mẫu' : 'Đăng nhiệm vụ'}
          </button>
        ) : undefined}
      />

      {isAdmin && showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-[#E2DCD0] p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Tiêu đề nhiệm vụ" className="sm:col-span-2 border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
            <select value={category} onChange={(e) => setCategory(e.target.value as MissionCategory)} className="border border-[#CEC6B6] bg-white px-3 py-2.5 text-sm">
              {MISSION_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} required rows={4} placeholder="Mô tả & yêu cầu nhiệm vụ..." className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input type="text" value={rewardText} onChange={(e) => setRewardText(e.target.value)} required placeholder="Phần thưởng..." className="border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
            <input type="text" value={deadline} onChange={(e) => setDeadline(e.target.value)} placeholder="Thời hạn (tuỳ chọn)..." className="border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
          </div>
          <button type="submit" disabled={submitting} className="px-5 py-2.5 bg-[#8B1E2E] text-white text-sm font-medium cursor-pointer">{submitting ? 'Đang đăng...' : 'Phát hành nhiệm vụ'}</button>
        </form>
      )}

      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFEBE3] border border-[#E2DCD0]">
        {(['all', ...MISSION_CATEGORIES] as const).map((cat) => (
          <button key={cat} type="button" onClick={() => setFilterCat(cat)} className={`px-3.5 py-1.5 text-xs font-medium cursor-pointer ${filterCat === cat ? 'bg-white text-[#1A1816]' : 'text-[#635B52]'}`}>
            {cat === 'all' ? 'Tất cả' : cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="Chưa có nhiệm vụ nào" description="Khi Quản trị viên đăng nhiệm vụ mới, danh sách sẽ hiển thị tại đây." />
      ) : (
        <div className="space-y-6">
          {filtered.map((m) => (
            <article key={m.id} className="bg-white border border-[#E2DCD0] p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEBE3] pb-3">
                <div>
                  <p className="text-xs text-[#70685E]"><span className="text-[#856333] font-medium">{m.category}</span> · {m.status === 'open' ? 'Đang mở' : 'Đã đóng'} · {formatDateTime(m.createdAt)}</p>
                  <h2 className="font-serif text-2xl font-semibold text-[#1A1816]">{m.title}</h2>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => handleToggleStatus(m)} className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#CEC6B6] text-xs cursor-pointer">
                      {m.status === 'open' ? <><Lock className="w-3.5 h-3.5" /> Đóng</> : <><Unlock className="w-3.5 h-3.5" /> Mở</>}
                    </button>
                    <button type="button" onClick={() => handleDelete(m.id)} className="p-1.5 text-[#70685E] hover:text-[#8B1E2E] cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                )}
              </div>
              <p className="text-sm text-[#3F3933] whitespace-pre-line">{m.description}</p>
              <div className="bg-[#FBF9F5] border border-[#E2DCD0] px-4 py-2 text-sm">Phần thưởng: <strong>{m.rewardText}</strong></div>
              <div className="space-y-2.5">
                {m.comments.map((c) => (
                  <div key={c.id} className="bg-[#F7F5F0] border border-[#E2DCD0] px-4 py-2.5 flex items-start gap-2.5 text-xs">
                    <AvatarCircle
                      src={isSafeMediaUrl(c.authorAvatarUrl) ? c.authorAvatarUrl : undefined}
                      name={c.authorOcName}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <strong>{c.authorOcName}</strong> · {c.authorRoleLabel} · {formatDateTime(c.createdAt)}
                      <p className="text-sm text-[#3F3933] mt-1">{c.note}</p>
                    </div>
                  </div>
                ))}
                {(isAdmin || approvedOcs.length > 0) && (m.status === 'open' || isAdmin) && (
                  <form onSubmit={(e) => handleClaim(e, m.id)} className="flex gap-2">
                    {!isAdmin && approvedOcs.length > 1 && (
                      <select value={claimOcs[m.id] || approvedOcs[0].id} onChange={(e) => setClaimOcs((prev) => ({ ...prev, [m.id]: e.target.value }))} className="border border-[#CEC6B6] bg-white px-2 text-xs">
                        {approvedOcs.map((oc) => <option key={oc.id} value={oc.id}>{ocLabel(oc)}</option>)}
                      </select>
                    )}
                    <input type="text" value={claimNotes[m.id] || ''} onChange={(e) => setClaimNotes((prev) => ({ ...prev, [m.id]: e.target.value }))} required placeholder="Bình luận nhận nhiệm vụ..." className="flex-1 border border-[#CEC6B6] px-3 py-2 text-sm" />
                    <button type="submit" className="px-4 py-2 bg-[#1A1816] text-white text-xs font-medium cursor-pointer">Nhận việc</button>
                  </form>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
