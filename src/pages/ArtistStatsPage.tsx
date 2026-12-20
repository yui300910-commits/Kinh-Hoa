import React, { useState } from 'react';
import { ArrowRight, Check, Copy, Dices, Trash2 } from 'lucide-react';
import { ARTIST_RANK_TIERS, type ArtistRankId, type AuthSession, type StatRequest } from '../shared/types';
import { SECTION_PHOTOS } from '../shared/media';
import { STAT_REQUEST_TEMPLATE } from '../shared/templates';
import { apiRequest, formatDateTime } from '../lib/api';
import { EmptyState, PageHeroBanner } from '../components/UiPrimitives';

interface ArtistStatsPageProps {
  items: StatRequest[];
  session: AuthSession;
  onRefresh: () => Promise<void>;
  onOpenAuth: () => void;
  onNavigateDossiers: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ArtistStatsPage({
  items,
  session,
  onRefresh,
  onOpenAuth,
  onNavigateDossiers,
  notify,
}: ArtistStatsPageProps) {
  const isAdmin = session.role === 'admin';
  const isSignedIn = session.role !== 'guest';

  const [ocName, setOcName] = useState('');
  const [role, setRole] = useState('');
  const [managementCompany, setManagementCompany] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [selectedTiers, setSelectedTiers] = useState<Record<string, ArtistRankId>>({});
  const [rollingId, setRollingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(STAT_REQUEST_TEMPLATE);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      notify('Đã sao chép mẫu [XIN CẤP CHỈ SỐ].', 'info');
    } catch {
      notify('Không thể truy cập khay nhớ tạm.', 'error');
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/stat-requests', {
        method: 'POST',
        body: JSON.stringify({ ocName: ocName.trim(), role: role.trim(), managementCompany: managementCompany.trim() || 'Tự do' }),
      });
      setOcName('');
      setRole('');
      setManagementCompany('');
      await onRefresh();
      notify('Đã gửi đơn xin cấp chỉ số. Vui lòng chờ Quản trị viên quay ngẫu nhiên.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể gửi đơn xin cấp chỉ số.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRollStats = async (sr: StatRequest) => {
    const rankId = selectedTiers[sr.id] || 'tan_binh';
    setRollingId(sr.id);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const res = await apiRequest<{ item: StatRequest }>(`/api/stat-requests/${sr.id}/roll`, {
        method: 'POST',
        body: JSON.stringify({ rankId }),
      });
      await onRefresh();
      const s = res.item.stats;
      notify(`Đã quay chỉ số cho ${sr.ocName} (${res.item.rankLabel}): Talent ${s?.talent} · Beauty ${s?.beauty} · Popularity ${s?.popularity}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể quay chỉ số.', 'error');
    } finally {
      setRollingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/stat-requests/${id}`, { method: 'DELETE' });
      await onRefresh();
      notify('Đã xoá phiếu chỉ số.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xoá phiếu.', 'error');
    }
  };

  const pendingItems = items.filter((i) => i.status === 'pending');
  const rolledItems = items.filter((i) => i.status === 'rolled');

  return (
    <div className="space-y-10 animate-reveal">
      <PageHeroBanner
        imageSrc={SECTION_PHOTOS.studioCastingStats}
        imageAlt="Phòng studio tuyển chọn và đánh giá chỉ số nghệ sĩ"
        kicker="Chỉ Dành Cho Nghệ Sĩ"
        title="Random Chỉ Số Nghệ Sĩ"
        description="Bắt buộc hoàn tất bước xin cấp và quay chỉ số ngẫu nhiên trước khi làm hồ sơ Báo danh Nghệ sĩ. Chỉ duy nhất Quản trị viên mới có quyền thực hiện quay chỉ số."
        action={
          <button
            type="button"
            onClick={onNavigateDossiers}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#CEC6B6] hover:border-[#1A1816] text-sm font-medium text-[#1A1816] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sang trang Báo danh <ArrowRight className="w-4 h-4" />
          </button>
        }
      />

      <section className="border border-[#E2DCD0] bg-white p-6 sm:p-8 space-y-5">
        <div>
          <p className="text-xs tracking-[0.14em] uppercase text-[#856333] mb-1">
            II. Cơ chế tính điểm và thăng hạng
          </p>
          <h2 className="font-serif text-2xl font-semibold text-[#1A1816]">
            Cấp bậc nghệ sĩ và chỉ số random ban đầu
          </h2>
          <p className="text-xs text-[#635B52] mt-1">
            Khi hoàn thành hồ sơ, mỗi nghệ sĩ sẽ được Quản trị viên quay ngẫu nhiên điểm số cho từng hạng mục: Talent (Tài năng), Beauty (Nhan sắc) và Popularity (Nhân khí).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[540px]">
            <thead>
              <tr className="border-b border-[#CEC6B6] text-left text-xs text-[#70685E]">
                <th className="py-2.5 pr-4 font-medium">Cấp Bậc Nghệ Sĩ</th>
                <th className="py-2.5 px-3 font-medium text-right">Tài Năng (Talent)</th>
                <th className="py-2.5 px-3 font-medium text-right">Nhan Sắc (Beauty)</th>
                <th className="py-2.5 pl-3 font-medium text-right">Nhân Khí (Popularity)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DCD0] font-mono tabular-nums text-[13px]">
              {ARTIST_RANK_TIERS.map((tier) => (
                <tr key={tier.id} className="hover:bg-[#FBF9F5]">
                  <td className="py-3 pr-4 font-sans font-medium text-[#1A1816]">{tier.label}</td>
                  <td className="py-3 px-3 text-right text-[#4D4740]">{tier.min} – {tier.max}</td>
                  <td className="py-3 px-3 text-right text-[#4D4740]">{tier.min} – {tier.max}</td>
                  <td className="py-3 pl-3 text-right text-[#4D4740]">{tier.min} – {tier.max}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form onSubmit={handleSubmitRequest} className="lg:col-span-7 bg-white border border-[#E2DCD0] p-6 sm:p-8 space-y-5">
          <div className="border-b border-[#E2DCD0] pb-4">
            <h2 className="font-serif text-xl font-semibold text-[#1A1816]">[XIN CẤP CHỈ SỐ]</h2>
            <p className="text-xs text-[#70685E] mt-1">
              Chỉ áp dụng cho vai trò Nghệ sĩ. Sau khi Quản trị viên quay xong, phiếu sẽ tự động mở khoá để nộp hồ sơ Báo danh Nghệ sĩ.
            </p>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Tên OC</label>
              <input type="text" value={ocName} onChange={(e) => setOcName(e.target.value)} required maxLength={120} className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Vai trò</label>
              <input type="text" value={role} onChange={(e) => setRole(e.target.value)} required maxLength={160} placeholder="Ví dụ: Ca sĩ solo / Diễn viên / Thần tượng / Người mẫu" className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Công ty quản lý</label>
              <input type="text" value={managementCompany} onChange={(e) => setManagementCompany(e.target.value)} maxLength={160} placeholder="Tên công ty chủ quản hoặc để trống nếu nghệ sĩ tự do" className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none" />
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#E2DCD0]">
            <span className="text-xs text-[#70685E]">{isSignedIn ? 'Sẵn sàng gửi đơn' : 'Cần đăng nhập tài khoản để gửi đơn'}</span>
            <button type="submit" disabled={submitting} className="px-5 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] disabled:opacity-60 text-white text-sm font-medium cursor-pointer">
              {isSignedIn ? (submitting ? 'Đang gửi...' : 'Gửi đơn xin cấp chỉ số') : 'Đăng nhập để gửi đơn'}
            </button>
          </div>
        </form>

        <aside className="lg:col-span-5 bg-[#FBF9F5] border border-[#E2DCD0] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif text-lg font-medium text-[#1A1816]">Mẫu hồ sơ chuẩn</h3>
            <button type="button" onClick={handleCopyTemplate} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B1E2E] hover:underline cursor-pointer">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Đã sao chép' : 'Sao chép mẫu'}
            </button>
          </div>
          <pre className="bg-white border border-[#E2DCD0] p-4 text-xs font-mono text-[#3F3933] leading-relaxed whitespace-pre-wrap">
            {STAT_REQUEST_TEMPLATE}
          </pre>
        </aside>
      </section>

      {(pendingItems.length > 0 || isAdmin) && (
        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1816]">
            {isAdmin ? 'Hàng chờ quay random (Chỉ Quản trị)' : 'Đơn của bạn đang chờ quay chỉ số'}
          </h2>
          {pendingItems.length === 0 ? (
            <EmptyState title="Không có đơn nào đang chờ quay" description="Khi nghệ sĩ gửi đơn [XIN CẤP CHỈ SỐ], danh sách sẽ hiện tại đây để Quản trị viên chọn cấp bậc và quay số ngẫu nhiên." />
          ) : (
            <div className="bg-white border border-[#E2DCD0] divide-y divide-[#E2DCD0]">
              {pendingItems.map((sr) => (
                <div key={sr.id} className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#70685E]">
                      <span className="font-mono">{sr.id}</span>
                      <span>·</span>
                      <span>Chờ quay random</span>
                      {isAdmin && sr.ownerLabel && <span>· Tài khoản: {sr.ownerLabel}</span>}
                      <span>·</span>
                      <span className="tabular-nums">{formatDateTime(sr.createdAt)}</span>
                    </div>
                    <h3 className="font-serif text-xl font-medium text-[#1A1816]">{sr.ocName}</h3>
                    <p className="text-sm text-[#554E46]">Vai trò: {sr.role} · Công ty quản lý: {sr.managementCompany}</p>
                  </div>
                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <select
                        value={selectedTiers[sr.id] || 'tan_binh'}
                        onChange={(e) => setSelectedTiers((prev) => ({ ...prev, [sr.id]: e.target.value as ArtistRankId }))}
                        className="border border-[#CEC6B6] bg-white px-3 py-2 text-sm"
                      >
                        {ARTIST_RANK_TIERS.map((tier) => (
                          <option key={tier.id} value={tier.id}>{tier.label} ({tier.min}–{tier.max})</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRollStats(sr)}
                        disabled={rollingId === sr.id}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[#8B1E2E] hover:bg-[#6E1623] text-white text-sm font-medium cursor-pointer"
                      >
                        <Dices className={`w-4 h-4 ${rollingId === sr.id ? 'animate-spin' : ''}`} />
                        {rollingId === sr.id ? 'Đang quay...' : 'Quay random'}
                      </button>
                      <button type="button" onClick={() => handleDelete(sr.id)} className="p-2 border border-[#E2DCD0] text-[#70685E] hover:text-[#8B1E2E] cursor-pointer" aria-label="Xoá đơn">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#1A1816]">Bảng Chỉ Số Nghệ Sĩ Đã Cấp</h2>
        {rolledItems.length === 0 ? (
          <EmptyState title="Chưa có chỉ số nghệ sĩ nào được quay" description="Toàn bộ kết quả quay random chính thức sẽ được lưu trữ công khai tại đây." />
        ) : (
          <div className="bg-white border border-[#E2DCD0] overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#CEC6B6] bg-[#FBF9F5] text-left text-xs text-[#70685E]">
                  <th className="py-3 px-4 font-medium">Nghệ sĩ / OC</th>
                  <th className="py-3 px-4 font-medium">Vai trò &amp; Công ty</th>
                  <th className="py-3 px-4 font-medium">Cấp bậc</th>
                  <th className="py-3 px-3 font-medium text-right">Talent</th>
                  <th className="py-3 px-3 font-medium text-right">Beauty</th>
                  <th className="py-3 px-3 font-medium text-right">Popularity</th>
                  <th className="py-3 px-4 font-medium text-right">Hồ sơ</th>
                  {isAdmin && <th className="py-3 px-4 font-medium text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DCD0]">
                {rolledItems.map((sr) => (
                  <tr key={sr.id} className="hover:bg-[#FBF9F5]">
                    <td className="py-3.5 px-4">
                      <p className="font-serif text-base font-medium text-[#1A1816]">{sr.ocName}</p>
                      <p className="text-xs font-mono text-[#70685E]">{sr.id}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[#4D4740]">
                      <p>{sr.role}</p>
                      <p className="text-xs text-[#70685E]">{sr.managementCompany}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[#856333] font-medium">{sr.rankLabel}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium">{sr.stats?.talent ?? 0}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium">{sr.stats?.beauty ?? 0}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium">{sr.stats?.popularity ?? 0}</td>
                    <td className="py-3.5 px-4 text-right text-xs">
                      {sr.linkedDossierId ? <span className="text-[#2E593F] font-medium">Đã báo danh</span> : <span className="text-[#8B1E2E] font-medium">Sẵn sàng báo danh</span>}
                    </td>
                    {isAdmin && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <select
                            value={selectedTiers[sr.id] || sr.rankId || 'tan_binh'}
                            onChange={(e) => setSelectedTiers((prev) => ({ ...prev, [sr.id]: e.target.value as ArtistRankId }))}
                            className="border border-[#CEC6B6] bg-white px-2 py-1 text-xs"
                          >
                            {ARTIST_RANK_TIERS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                          </select>
                          <button type="button" onClick={() => handleRollStats(sr)} disabled={rollingId === sr.id} className="text-xs font-medium text-[#8B1E2E] hover:underline cursor-pointer">
                            Quay lại
                          </button>
                          <button type="button" onClick={() => handleDelete(sr.id)} className="text-xs text-[#70685E] hover:text-[#8B1E2E] cursor-pointer">Xoá</button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
