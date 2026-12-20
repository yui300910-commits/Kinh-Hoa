import React, { useMemo, useState } from 'react';
import { CheckCircle2, MessageSquare, Plus, Search, Trash2, XCircle } from 'lucide-react';
import type { AuthSession, DossierRecord, DossierType, StatRequest } from '../shared/types';
import { SECTION_PHOTOS } from '../shared/media';
import { ARTIST_DOSSIER_RULES, GENERAL_DOSSIER_RULES } from '../shared/templates';
import { apiRequest, formatDateShort, formatDateTime, isSafeMediaUrl } from '../lib/api';
import { AvatarCircle, EmptyState, PageHeroBanner, SafeImage } from '../components/UiPrimitives';
import { ImageUploadField } from '../components/ImageUploadField';

interface DossiersPageProps {
  dossiers: DossierRecord[];
  statRequests: StatRequest[];
  session: AuthSession;
  onRefresh: () => Promise<void>;
  onOpenAuth: () => void;
  onNavigateStats: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function DossiersPage({
  dossiers,
  statRequests,
  session,
  onRefresh,
  onOpenAuth,
  onNavigateStats,
  notify,
}: DossiersPageProps) {
  const isAdmin = session.role === 'admin';
  const isSignedIn = session.role !== 'guest';

  const [filterType, setFilterType] = useState<'all' | DossierType>('all');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [formType, setFormType] = useState<DossierType>('artist');
  const [submitting, setSubmitting] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [commentOcId, setCommentOcId] = useState('');
  const [commentFallbackName, setCommentFallbackName] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const [statRequestId, setStatRequestId] = useState('');
  const [realName, setRealName] = useState('');
  const [stageName, setStageName] = useState('');
  const [genderAge, setGenderAge] = useState('');
  const [debutDate, setDebutDate] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [scriptSummary, setScriptSummary] = useState('');
  const [achievements, setAchievements] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarOriginConfirm, setAvatarOriginConfirm] = useState(false);

  const [businessName, setBusinessName] = useState('');
  const [businessModel, setBusinessModel] = useState('');
  const [ownerDirector, setOwnerDirector] = useState('');
  const [districtAddress, setDistrictAddress] = useState('');
  const [initialScale, setInitialScale] = useState<'Nhỏ' | 'Trung' | 'Lớn'>('Nhỏ');
  const [visionMission, setVisionMission] = useState('');

  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [profession, setProfession] = useState('');

  const availableRolledStats = useMemo(() => {
    return statRequests.filter((sr) => {
      if (sr.status !== 'rolled' || sr.linkedDossierId) return false;
      if (isAdmin) return true;
      return sr.ownerPlayerId === session.player?.id;
    });
  }, [statRequests, isAdmin, session.player?.id]);

  const filteredDossiers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dossiers.filter((d) => {
      if (filterType !== 'all' && d.type !== filterType) return false;
      if (!q) return true;
      return [d.stageName, d.realName, d.businessName, d.businessModel, d.fullName, d.profession, d.companyName, d.rankLabel]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [dossiers, filterType, search]);

  const selectedDossier = useMemo(() => dossiers.find((d) => d.id === selectedId) || null, [dossiers, selectedId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    setSubmitting(true);
    try {
      const payload =
        formType === 'artist'
          ? { type: 'artist', statRequestId, realName, stageName, genderAge, debutDate, companyName, scriptSummary, achievements, avatarUrl, avatarOriginConfirm }
          : formType === 'company'
          ? { type: 'company', businessName, businessModel, ownerDirector, districtAddress, initialScale, visionMission, avatarUrl }
          : { type: 'other', fullName, age, gender, profession, companyName, scriptSummary, avatarUrl };
      await apiRequest('/api/dossiers', { method: 'POST', body: JSON.stringify(payload) });
      setStatRequestId(''); setRealName(''); setStageName(''); setGenderAge(''); setDebutDate(''); setCompanyName(''); setScriptSummary(''); setAchievements(''); setAvatarUrl(''); setAvatarOriginConfirm(false);
      setBusinessName(''); setBusinessModel(''); setOwnerDirector(''); setDistrictAddress(''); setVisionMission('');
      setFullName(''); setAge(''); setGender(''); setProfession('');
      setShowForm(false);
      await onRefresh();
      notify(isAdmin ? 'Đã tạo và phê duyệt hồ sơ.' : 'Đã nộp hồ sơ báo danh. Chờ Quản trị viên xác nhận.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể nộp hồ sơ.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id: string, decision: 'approved' | 'rejected') => {
    try {
      await apiRequest(`/api/dossiers/${id}/review`, { method: 'POST', body: JSON.stringify({ decision, reason: decision === 'rejected' ? rejectReason : '' }) });
      setRejectReason('');
      await onRefresh();
      notify(decision === 'approved' ? 'Đã duyệt hồ sơ.' : 'Đã từ chối hồ sơ.', decision === 'approved' ? 'success' : 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể duyệt hồ sơ.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/dossiers/${id}`, { method: 'DELETE' });
      setSelectedId(null);
      await onRefresh();
      notify('Đã xoá hồ sơ.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xoá hồ sơ.', 'error');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDossier) return;
    if (!isSignedIn) { onOpenAuth(); return; }
    try {
      await apiRequest(`/api/dossiers/${selectedDossier.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: commentText, authorDossierId: commentOcId, ocName: commentFallbackName }),
      });
      setCommentText('');
      await onRefresh();
      notify('Đã gửi bình luận.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể gửi bình luận.', 'error');
    }
  };

  const getDisplayName = (d: DossierRecord) => (d.type === 'artist' ? d.stageName || d.realName || 'Nghệ sĩ' : d.type === 'company' ? d.businessName || 'Doanh nghiệp' : d.fullName || 'Nhân sự');
  const getTypeLabel = (t: DossierType) => (t === 'artist' ? 'Nghệ sĩ' : t === 'company' ? 'Doanh nghiệp' : 'Nghề nghiệp khác');
  const getStatusLabel = (s: DossierRecord['status']) => (s === 'approved' ? 'Đã duyệt' : s === 'rejected' ? 'Từ chối' : 'Chờ xác nhận');

  return (
    <div className="space-y-8 animate-reveal">
      <PageHeroBanner
        imageSrc={SECTION_PHOTOS.heroShowbizHall}
        imageAlt="Đại sảnh lưu trữ hồ sơ nghệ giới Kinh Hoa"
        kicker="Lưu Trữ & Xét Duyệt Hồ Sơ"
        title="Văn Khố & Báo Danh"
        description="Danh mục khởi tạo hoàn toàn trống. Nghệ sĩ bắt buộc hoàn tất Random Chỉ Số trước khi nộp mẫu I. Báo danh Nghệ sĩ."
        action={
          <button
            type="button"
            onClick={() => { if (!isSignedIn) { onOpenAuth(); return; } setShowForm((v) => !v); }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Đóng biểu mẫu' : 'Nộp hồ sơ báo danh'}
          </button>
        }
      />

      {showForm && (
        <section className="bg-white border border-[#E2DCD0] p-6 sm:p-8 space-y-6 animate-reveal">
          <div className="flex flex-wrap gap-2 border-b border-[#E2DCD0] pb-4">
            {[
              { id: 'artist' as const, label: 'I. Báo danh Nghệ sĩ' },
              { id: 'company' as const, label: 'II. Báo danh Doanh nghiệp' },
              { id: 'other' as const, label: 'III. Báo danh Nghề nghiệp khác' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFormType(tab.id)}
                className={`px-4 py-2 text-sm font-medium border cursor-pointer ${formType === tab.id ? 'border-[#8B1E2E] bg-[#8B1E2E] text-white' : 'border-[#CEC6B6] bg-white text-[#4D4740]'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-4">
              {formType === 'artist' && (
                <>
                  <div className="bg-[#FBF9F5] border border-[#E2DCD0] p-4 space-y-2">
                    <label className="block text-xs font-medium text-[#8B1E2E]">• Phiếu Random Chỉ Số (Bắt buộc trước khi báo danh nghệ sĩ)</label>
                    {availableRolledStats.length === 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#635B52]">
                        <span>Chưa có phiếu chỉ số nào được Quản trị viên quay random.</span>
                        <button type="button" onClick={onNavigateStats} className="text-[#8B1E2E] font-medium hover:underline cursor-pointer">Đi tới Random Chỉ Số</button>
                      </div>
                    ) : (
                      <select value={statRequestId} onChange={(e) => setStatRequestId(e.target.value)} required className="w-full border border-[#CEC6B6] bg-white px-3.5 py-2.5 text-sm">
                        <option value="">-- Chọn phiếu chỉ số đã quay --</option>
                        {availableRolledStats.map((sr) => (
                          <option key={sr.id} value={sr.id}>{sr.ocName} · {sr.rankLabel} (T:{sr.stats?.talent} / B:{sr.stats?.beauty} / P:{sr.stats?.popularity})</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Họ tên thật (nếu có)</label>
                      <input type="text" value={realName} onChange={(e) => setRealName(e.target.value)} className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Nghệ danh chính thức *</label>
                      <input type="text" value={stageName} onChange={(e) => setStageName(e.target.value)} required className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Giới tính, tuổi tác *</label>
                      <input type="text" value={genderAge} onChange={(e) => setGenderAge(e.target.value)} required className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Ngày xuất đạo *</label>
                      <input type="text" value={debutDate} onChange={(e) => setDebutDate(e.target.value)} required className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Công ty chủ quản (nếu có)</label>
                    <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Tóm tắt kịch bản nhân vật *</label>
                    <textarea value={scriptSummary} onChange={(e) => setScriptSummary(e.target.value)} required rows={4} className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Thành tích (nếu có)</label>
                    <textarea value={achievements} onChange={(e) => setAchievements(e.target.value)} rows={2} className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                  </div>
                  <ImageUploadField
                    label="• Hình ảnh đại diện (AVT)"
                    value={avatarUrl}
                    onChange={setAvatarUrl}
                    aspect="avatar"
                    hint="Chỉ nhận hình ảnh đại diện là nghệ sĩ Trung Quốc và Hàn Quốc. Tải trực tiếp từ máy hoặc dán link https://."
                  />
                  <label className="flex items-start gap-2.5 text-xs text-[#4D4740] leading-relaxed cursor-pointer">
                    <input type="checkbox" checked={avatarOriginConfirm} onChange={(e) => setAvatarOriginConfirm(e.target.checked)} required className="accent-[#8B1E2E] mt-0.5 w-4 h-4 shrink-0" />
                    <span>Tôi xác nhận hình ảnh đại diện sử dụng là nghệ sĩ Trung Quốc và Hàn Quốc.</span>
                  </label>
                </>
              )}

              {formType === 'company' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Tên doanh nghiệp *</label>
                      <input type="text" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Mô hình hoạt động *</label>
                      <input type="text" value={businessModel} onChange={(e) => setBusinessModel(e.target.value)} required placeholder="Giải trí / Truyền thông / Studio / Hãng phim / YXH..." className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Chủ quản *</label>
                      <input type="text" value={ownerDirector} onChange={(e) => setOwnerDirector(e.target.value)} required className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Quy mô khởi điểm *</label>
                      <select value={initialScale} onChange={(e) => setInitialScale(e.target.value as 'Nhỏ' | 'Trung' | 'Lớn')} className="w-full border border-[#CEC6B6] bg-white px-3.5 py-2.5 text-sm">
                        <option value="Nhỏ">Nhỏ</option>
                        <option value="Trung">Trung</option>
                        <option value="Lớn">Lớn</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Địa chỉ quận hoạt động *</label>
                    <input type="text" value={districtAddress} onChange={(e) => setDistrictAddress(e.target.value)} required className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Tầm nhìn, sứ mệnh (ngắn gọn) *</label>
                    <textarea value={visionMission} onChange={(e) => setVisionMission(e.target.value)} required rows={4} className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                  </div>
                  <ImageUploadField
                    label="• Logo / Ảnh đại diện doanh nghiệp (tuỳ chọn)"
                    value={avatarUrl}
                    onChange={setAvatarUrl}
                    aspect="avatar"
                    hint="Hiển thị tròn trên danh bạ và bình luận của doanh nghiệp."
                  />
                </>
              )}

              {formType === 'other' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Họ tên *</label>
                      <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Nghề nghiệp *</label>
                      <input type="text" value={profession} onChange={(e) => setProfession(e.target.value)} required className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Tuổi tác *</label>
                      <input type="text" value={age} onChange={(e) => setAge(e.target.value)} required className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Giới tính *</label>
                      <input type="text" value={gender} onChange={(e) => setGender(e.target.value)} required className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Công ty chủ quản (nếu có)</label>
                    <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4D4740] mb-1.5">• Tóm tắt kịch bản nhân vật *</label>
                    <textarea value={scriptSummary} onChange={(e) => setScriptSummary(e.target.value)} required rows={4} className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm" />
                  </div>
                  <ImageUploadField
                    label="• Hình ảnh đại diện (AVT)"
                    value={avatarUrl}
                    onChange={setAvatarUrl}
                    aspect="avatar"
                    hint="Tải trực tiếp từ máy hoặc dán link ảnh https://."
                  />
                </>
              )}

              <button type="submit" disabled={submitting || (formType === 'artist' && availableRolledStats.length === 0)} className="px-6 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] disabled:opacity-50 text-white text-sm font-medium cursor-pointer">
                {submitting ? 'Đang nộp...' : 'Nộp hồ sơ báo danh'}
              </button>
            </div>

            <aside className="lg:col-span-4 bg-[#FBF9F5] border border-[#E2DCD0] p-5 space-y-3">
              <h3 className="font-serif text-lg font-semibold text-[#1A1816]">LƯU Ý</h3>
              <ul className="space-y-2.5 text-xs text-[#4D4740] leading-relaxed list-disc list-inside">
                {(formType === 'artist' ? ARTIST_DOSSIER_RULES : GENERAL_DOSSIER_RULES).map((rule) => <li key={rule}>{rule}</li>)}
              </ul>
            </aside>
          </form>
        </section>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFEBE3] border border-[#E2DCD0]">
          {[
            { id: 'all' as const, label: 'Tất cả' },
            { id: 'artist' as const, label: 'Nghệ sĩ' },
            { id: 'company' as const, label: 'Doanh nghiệp' },
            { id: 'other' as const, label: 'Nghề nghiệp khác' },
          ].map((f) => (
            <button key={f.id} type="button" onClick={() => setFilterType(f.id)} className={`px-3.5 py-1.5 text-xs font-medium cursor-pointer ${filterType === f.id ? 'bg-white text-[#1A1816]' : 'text-[#635B52]'}`}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#70685E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên OC, công ty, nghề nghiệp..." className="w-full border border-[#CEC6B6] bg-white pl-9 pr-3 py-2 text-sm" />
        </div>
      </div>

      {filteredDossiers.length === 0 ? (
        <EmptyState title="Văn khố hiện đang trống" description="Chưa có hồ sơ nghệ sĩ, doanh nghiệp hay nhân sự nào được ghi danh ở danh mục này." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDossiers.map((d) => {
            const title = getDisplayName(d);
            return (
              <article key={d.id} className="bg-white border border-[#E2DCD0] flex flex-col justify-between overflow-hidden">
                <div>
                  <div className="h-36 bg-[#EFEBE3] border-b border-[#E2DCD0] overflow-hidden relative">
                    <SafeImage
                      src={isSafeMediaUrl(d.avatarUrl) ? d.avatarUrl : SECTION_PHOTOS.heroShowbizHall}
                      alt={title}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center gap-3 -mt-10 relative z-10">
                      <AvatarCircle
                        src={isSafeMediaUrl(d.avatarUrl) ? d.avatarUrl : undefined}
                        name={title}
                        size="lg"
                        ring
                      />
                      <div className="pt-5 min-w-0">
                        <p className="text-[11px] text-[#70685E] truncate">
                          <span className="text-[#856333] font-medium">{getTypeLabel(d.type)}</span> · {getStatusLabel(d.status)}
                        </p>
                      </div>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#1A1816]">{title}</h3>
                    <p className="text-[11px] font-mono text-[#70685E]">{formatDateShort(d.createdAt)}</p>
                    {d.type === 'artist' && d.stats && (
                      <div className="grid grid-cols-3 border-y border-[#EFEBE3] py-2 text-center font-mono tabular-nums text-xs">
                        <div><span className="block text-[11px] font-sans text-[#70685E]">Talent</span>{d.stats.talent}</div>
                        <div className="border-x border-[#EFEBE3]"><span className="block text-[11px] font-sans text-[#70685E]">Beauty</span>{d.stats.beauty}</div>
                        <div><span className="block text-[11px] font-sans text-[#70685E]">Popularity</span>{d.stats.popularity}</div>
                      </div>
                    )}
                    <p className="text-xs text-[#554E46] line-clamp-2">{d.type === 'company' ? d.visionMission : d.scriptSummary}</p>
                  </div>
                </div>
                <div className="px-5 py-3 border-t border-[#E2DCD0] flex items-center justify-between text-xs bg-[#FBF9F5]">
                  <span className="inline-flex items-center gap-1 text-[#70685E]"><MessageSquare className="w-3.5 h-3.5" /> {d.comments.length} phản hồi</span>
                  <button type="button" onClick={() => setSelectedId(d.id)} className="font-medium text-[#8B1E2E] hover:underline cursor-pointer">Xem hồ sơ</button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedDossier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1816]/45 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl bg-white border border-[#E2DCD0] max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-[#E2DCD0]">
              <div className="flex items-center gap-3.5 min-w-0">
                <AvatarCircle
                  src={isSafeMediaUrl(selectedDossier.avatarUrl) ? selectedDossier.avatarUrl : undefined}
                  name={getDisplayName(selectedDossier)}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="text-xs text-[#856333]">{getTypeLabel(selectedDossier.type)} · {getStatusLabel(selectedDossier.status)}</p>
                  <h2 className="font-serif text-2xl font-semibold truncate">{getDisplayName(selectedDossier)}</h2>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} className="text-xs text-[#635B52] shrink-0 cursor-pointer">Đóng</button>
            </div>
            <div className="p-6 space-y-6">
              {isAdmin && (
                <div className="bg-[#FBF9F5] border border-[#E2DCD0] p-4 space-y-3">
                  <input type="text" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Lý do (nếu từ chối)..." className="w-full border border-[#CEC6B6] bg-white px-3 py-2 text-xs" />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => handleReview(selectedDossier.id, 'approved')} className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2E593F] text-white text-xs font-medium cursor-pointer"><CheckCircle2 className="w-3.5 h-3.5" /> Duyệt</button>
                    <button type="button" onClick={() => handleReview(selectedDossier.id, 'rejected')} className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#8B1E2E] text-[#8B1E2E] text-xs font-medium cursor-pointer"><XCircle className="w-3.5 h-3.5" /> Từ chối</button>
                    <button type="button" onClick={() => handleDelete(selectedDossier.id)} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#70685E] ml-auto cursor-pointer"><Trash2 className="w-3.5 h-3.5" /> Xoá</button>
                  </div>
                </div>
              )}
              <dl className="divide-y divide-[#E2DCD0] text-sm">
                <div className="py-2 grid grid-cols-3"><dt className="text-[#70685E]">Mô tả</dt><dd className="col-span-2 whitespace-pre-line">{selectedDossier.type === 'company' ? selectedDossier.visionMission : selectedDossier.scriptSummary}</dd></div>
                {selectedDossier.companyName && <div className="py-2 grid grid-cols-3"><dt className="text-[#70685E]">Công ty chủ quản</dt><dd className="col-span-2">{selectedDossier.companyName}</dd></div>}
                {selectedDossier.stats && <div className="py-2 grid grid-cols-3"><dt className="text-[#70685E]">Chỉ số ({selectedDossier.rankLabel})</dt><dd className="col-span-2 font-mono tabular-nums">Talent {selectedDossier.stats.talent} · Beauty {selectedDossier.stats.beauty} · Popularity {selectedDossier.stats.popularity}</dd></div>}
              </dl>
              <div className="space-y-3 pt-4 border-t border-[#E2DCD0]">
                <h3 className="font-serif text-lg">Bình luận &amp; Báo danh trực thuộc ({selectedDossier.comments.length})</h3>
                {selectedDossier.comments.map((c) => (
                  <div key={c.id} className="bg-[#FBF9F5] border border-[#E2DCD0] p-3 flex items-start gap-2.5 text-xs">
                    <AvatarCircle
                      src={isSafeMediaUrl(c.authorAvatarUrl) ? c.authorAvatarUrl : undefined}
                      name={c.authorOcName}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="font-medium">{c.authorOcName}</span> · <span className="text-[#856333]">{c.authorRole}</span> · <span className="text-[#70685E]">{formatDateTime(c.createdAt)}</span>
                      <p className="text-sm text-[#3F3933] mt-1">{c.content}</p>
                    </div>
                  </div>
                ))}
                <form onSubmit={handleAddComment} className="space-y-2">
                  {session.role === 'player' && (
                    <div className="grid grid-cols-2 gap-2">
                      <select value={commentOcId} onChange={(e) => setCommentOcId(e.target.value)} className="border border-[#CEC6B6] bg-white px-2.5 py-1.5 text-xs">
                        <option value="">-- Tên tạm --</option>
                        {(session.player?.approvedDossiers || []).map((oc) => <option key={oc.id} value={oc.id}>{getDisplayName(oc)}</option>)}
                      </select>
                      {!commentOcId && <input type="text" value={commentFallbackName} onChange={(e) => setCommentFallbackName(e.target.value)} placeholder="Tên OC..." className="border border-[#CEC6B6] px-2.5 py-1.5 text-xs" />}
                    </div>
                  )}
                  <textarea value={commentText} onChange={(e) => setCommentText(e.target.value)} required rows={2} placeholder="Viết bình luận..." className="w-full border border-[#CEC6B6] px-3 py-2 text-sm" />
                  <button type="submit" className="px-4 py-1.5 bg-[#1A1816] text-white text-xs font-medium cursor-pointer">Gửi bình luận</button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
