import React, { useEffect, useState } from 'react';
import {
  Copy,
  Edit3,
  Heart,
  Megaphone,
  MessageSquare,
  Send,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AuthSession, DossierRecord, SocialPost, SocialProfile } from '../shared/types';
import { SECTION_PHOTOS } from '../shared/media';
import { SOCIAL_POST_TEMPLATES } from '../shared/templates';
import { apiRequest, formatDateTime, isSafeMediaUrl } from '../lib/api';
import {
  AvatarCircle,
  EmptyState,
  PageHeroBanner,
  SafeImage,
} from '../components/UiPrimitives';
import { ImageUploadField } from '../components/ImageUploadField';

interface SocialPageProps {
  items: SocialPost[];
  profiles: SocialProfile[];
  session: AuthSession;
  onRefresh: () => Promise<void>;
  onOpenAuth: () => void;
  onHireThuyQuan: (target: { targetType: 'social'; targetId: string; targetLabel: string }) => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type SocialTab = 'feed' | 'register' | 'directory';

function getDossierLabel(d: DossierRecord): string {
  if (d.type === 'artist') return d.stageName || d.realName || 'Nghệ sĩ';
  if (d.type === 'company') return d.businessName || 'Doanh nghiệp';
  return d.fullName || 'Nhân sự';
}

function getDossierRole(d: DossierRecord): string {
  if (d.type === 'artist') return d.rankLabel || 'Nghệ sĩ';
  if (d.type === 'company') return d.businessModel || 'Doanh nghiệp';
  return d.profession || 'Nhân sự';
}

export function SocialPage({
  items,
  profiles,
  session,
  onRefresh,
  onOpenAuth,
  onHireThuyQuan,
  notify,
}: SocialPageProps) {
  const isAdmin = session.role === 'admin';
  const isSignedIn = session.role !== 'guest';
  const myProfiles = session.player?.socialProfiles || [];
  const approvedOcs = session.player?.approvedDossiers || [];

  const [tab, setTab] = useState<SocialTab>('feed');

  // Composer state
  const [activeProfileId, setActiveProfileId] = useState('');
  const [customOcName, setCustomOcName] = useState('Văn Khố Nghệ Giới');
  const [templateType, setTemplateType] = useState('Bài đăng tự do');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [submittingPost, setSubmittingPost] = useState(false);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  // Register / Edit MXH profile state
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regHandle, setRegHandle] = useState('');
  const [regRoleLabel, setRegRoleLabel] = useState('');
  const [regBio, setRegBio] = useState('');
  const [regAvatarUrl, setRegAvatarUrl] = useState('');
  const [regCoverUrl, setRegCoverUrl] = useState('');
  const [regLinkedDossierId, setRegLinkedDossierId] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const usableProfiles = isAdmin ? profiles : myProfiles;

  useEffect(() => {
    if (!activeProfileId && myProfiles.length > 0 && !isAdmin) {
      setActiveProfileId(myProfiles[0].id);
    }
  }, [myProfiles, activeProfileId, isAdmin]);

  const currentComposerProfile = usableProfiles.find((p) => p.id === activeProfileId) || (isAdmin ? undefined : myProfiles[0]);

  const resetProfileForm = () => {
    setEditingProfileId(null);
    setRegDisplayName('');
    setRegHandle('');
    setRegRoleLabel('');
    setRegBio('');
    setRegAvatarUrl('');
    setRegCoverUrl('');
    setRegLinkedDossierId('');
  };

  const startEditProfile = (p: SocialProfile) => {
    setEditingProfileId(p.id);
    setRegDisplayName(p.displayName);
    setRegHandle(p.handle);
    setRegRoleLabel(p.roleLabel);
    setRegBio(p.bio);
    setRegAvatarUrl(p.avatarUrl || '');
    setRegCoverUrl(p.coverUrl || '');
    setRegLinkedDossierId(p.linkedDossierId || '');
    setTab('register');
  };

  const handleLinkOcChange = (dossierId: string) => {
    setRegLinkedDossierId(dossierId);
    const oc = approvedOcs.find((d) => d.id === dossierId);
    if (oc && !editingProfileId) {
      if (!regDisplayName) setRegDisplayName(getDossierLabel(oc));
      if (!regRoleLabel) setRegRoleLabel(getDossierRole(oc));
      if (!regAvatarUrl && oc.avatarUrl) setRegAvatarUrl(oc.avatarUrl);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    if (!regAvatarUrl.trim()) {
      notify('Vui lòng tải lên hoặc dán link ảnh đại diện (avt) cho tài khoản MXH.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      if (editingProfileId) {
        await apiRequest(`/api/social/profiles/${editingProfileId}`, {
          method: 'PUT',
          body: JSON.stringify({
            displayName: regDisplayName,
            roleLabel: regRoleLabel,
            bio: regBio,
            avatarUrl: regAvatarUrl,
            coverUrl: regCoverUrl,
          }),
        });
        notify('Đã cập nhật hồ sơ & ảnh đại diện tài khoản MXH.', 'success');
      } else {
        const res = await apiRequest<{ item: SocialProfile }>('/api/social/profiles', {
          method: 'POST',
          body: JSON.stringify({
            displayName: regDisplayName,
            handle: regHandle,
            roleLabel: regRoleLabel || 'Thành viên OC',
            bio: regBio,
            avatarUrl: regAvatarUrl,
            coverUrl: regCoverUrl,
            linkedDossierId: regLinkedDossierId || undefined,
          }),
        });
        setActiveProfileId(res.item.id);
        notify(`Đã đăng ký tài khoản MXH @${res.item.handle} thành công!`, 'success');
      }
      resetProfileForm();
      await onRefresh();
      setTab('feed');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể lưu tài khoản MXH.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    if (!isAdmin && myProfiles.length === 0) {
      setTab('register');
      notify('Vui lòng đăng ký tài khoản MXH có ảnh đại diện trước khi đăng bài.', 'info');
      return;
    }
    setSubmittingPost(true);
    try {
      await apiRequest('/api/social', {
        method: 'POST',
        body: JSON.stringify({
          socialProfileId: isAdmin ? activeProfileId || undefined : activeProfileId || myProfiles[0]?.id,
          customOcName: isAdmin ? customOcName : undefined,
          templateType,
          title,
          content,
          imageUrl,
        }),
      });
      setTitle('');
      setContent('');
      setImageUrl('');
      await onRefresh();
      notify('Đã đăng bài lên Mạng xã hội OC.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể đăng bài.', 'error');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    try {
      await apiRequest(`/api/social/${postId}/like`, { method: 'POST' });
      await onRefresh();
    } catch {
      // ignore
    }
  };

  const handleComment = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    if (!isAdmin && myProfiles.length === 0) {
      setTab('register');
      notify('Bạn cần đăng ký tài khoản MXH trước khi bình luận.', 'info');
      return;
    }
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    try {
      await apiRequest(`/api/social/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({
          content: text,
          socialProfileId: isAdmin ? activeProfileId || undefined : activeProfileId || myProfiles[0]?.id,
        }),
      });
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể bình luận.', 'error');
    }
  };

  return (
    <div className="space-y-8 animate-reveal">
      <PageHeroBanner
        imageSrc={SECTION_PHOTOS.socialRedcarpetNight}
        imageAlt="Thảm đỏ và ánh đèn sự kiện mạng xã hội nghệ giới"
        kicker="Không Gian Nhập Vai Riêng Biệt"
        title="Mạng Xã Hội OC"
        description="Bắt buộc đăng ký tài khoản MXH kèm ảnh đại diện (avt) và @handle trước khi đăng bài hoặc bình luận. Ẩn 100% thông tin tài khoản thật."
        action={
          <button
            type="button"
            onClick={() => {
              if (!isSignedIn) {
                onOpenAuth();
                return;
              }
              resetProfileForm();
              setTab('register');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] text-white text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Đăng ký tài khoản MXH
          </button>
        }
      />

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2DCD0] pb-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFEBE3] border border-[#E2DCD0]">
          {[
            { id: 'feed' as const, label: `Bảng tin (${items.length})` },
            { id: 'register' as const, label: editingProfileId ? 'Sửa tài khoản MXH' : 'Đăng ký tài khoản MXH' },
            { id: 'directory' as const, label: `Danh bạ MXH (${profiles.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'bg-white text-[#1A1816] shadow-xs' : 'text-[#635B52] hover:text-[#1A1816]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {!isAdmin && myProfiles.length > 0 && (
          <div className="flex items-center gap-2.5 text-xs text-[#4D4740]">
            <span>Tài khoản đang dùng:</span>
            <AvatarCircle
              src={currentComposerProfile?.avatarUrl}
              name={currentComposerProfile?.displayName || 'OC'}
              size="xs"
            />
            <select
              value={activeProfileId || myProfiles[0].id}
              onChange={(e) => setActiveProfileId(e.target.value)}
              className="border border-[#CEC6B6] bg-white px-2.5 py-1.5 text-xs font-medium"
            >
              {myProfiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName} (@{p.handle})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB: REGISTER / EDIT MXH PROFILE */}
      {tab === 'register' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 bg-white border border-[#E2DCD0] p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#EFEBE3] pb-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1A1816]">
                  {editingProfileId ? 'Cập nhật tài khoản MXH' : 'Đăng ký tài khoản MXH mới'}
                </h2>
                <p className="text-xs text-[#70685E] mt-0.5">
                  Ảnh đại diện (avt) sẽ hiển thị cạnh tên nhân vật trên mọi bài đăng và bình luận.
                </p>
              </div>
              {editingProfileId && (
                <button
                  type="button"
                  onClick={resetProfileForm}
                  className="text-xs text-[#8B1E2E] hover:underline cursor-pointer"
                >
                  Tạo mới
                </button>
              )}
            </div>

            {!isSignedIn && (
              <div className="bg-[#FDF5F6] border border-[#8B1E2E]/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E1623]">
                <span>Bạn cần đăng nhập tài khoản trước khi đăng ký trang cá nhân MXH.</span>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="px-3.5 py-1.5 bg-[#8B1E2E] text-white font-medium cursor-pointer"
                >
                  Đăng nhập
                </button>
              </div>
            )}

            {!editingProfileId && approvedOcs.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                  Liên kết hồ sơ OC đã duyệt (tuỳ chọn — tự động điền thông tin &amp; avt)
                </label>
                <select
                  value={regLinkedDossierId}
                  onChange={(e) => handleLinkOcChange(e.target.value)}
                  className="w-full border border-[#CEC6B6] bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="">-- Tự tạo tài khoản MXH riêng --</option>
                  {approvedOcs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {getDossierLabel(d)} ({getDossierRole(d)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                  Tên hiển thị MXH <span className="text-[#8B1E2E]">*</span>
                </label>
                <input
                  type="text"
                  value={regDisplayName}
                  onChange={(e) => setRegDisplayName(e.target.value)}
                  required
                  maxLength={80}
                  placeholder="Ví dụ: Lâm Tư Kỳ / Studio Ánh Dương"
                  className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                  ID tài khoản (@handle) <span className="text-[#8B1E2E]">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#70685E]">@</span>
                  <input
                    type="text"
                    value={regHandle}
                    onChange={(e) => setRegHandle(e.target.value.replace(/^@+/, '').toLowerCase())}
                    required
                    disabled={Boolean(editingProfileId)}
                    maxLength={28}
                    placeholder="lamtuky.official"
                    className="w-full border border-[#CEC6B6] bg-white disabled:bg-[#F5F2EC] pl-7 pr-3.5 py-2.5 text-sm font-mono focus:border-[#8B1E2E] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                Chức danh / Phân loại tài khoản
              </label>
              <input
                type="text"
                value={regRoleLabel}
                onChange={(e) => setRegRoleLabel(e.target.value)}
                maxLength={80}
                placeholder="Ví dụ: Diễn viên / Ca sĩ solo / Tài khoản YXH / Fanclub / Studio"
                className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                Tiểu sử ngắn (Bio)
              </label>
              <textarea
                value={regBio}
                onChange={(e) => setRegBio(e.target.value)}
                rows={3}
                maxLength={400}
                placeholder="Giới thiệu ngắn về nhân vật hoặc kênh truyền thông này..."
                className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              />
            </div>

            <div className="pt-2 border-t border-[#EFEBE3] space-y-5">
              <ImageUploadField
                label="Ảnh đại diện (AVT)"
                value={regAvatarUrl}
                onChange={setRegAvatarUrl}
                aspect="avatar"
                required
                hint="Khuyến nghị ảnh chân dung sắc nét (có thể tải trực tiếp từ máy hoặc dán link https://)."
              />
              <ImageUploadField
                label="Ảnh bìa trang cá nhân (tuỳ chọn)"
                value={regCoverUrl}
                onChange={setRegCoverUrl}
                aspect="banner"
                hint="Ảnh ngang hiển thị phía trên khung hồ sơ MXH."
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-[#E2DCD0]">
              <button
                type="button"
                onClick={() => {
                  resetProfileForm();
                  setTab('feed');
                }}
                className="px-4 py-2.5 border border-[#CEC6B6] text-sm text-[#4D4740] cursor-pointer"
              >
                Huỷ
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
              >
                {savingProfile
                  ? 'Đang lưu...'
                  : editingProfileId
                  ? 'Lưu thay đổi'
                  : 'Hoàn tất đăng ký MXH'}
              </button>
            </div>
          </form>

          {/* Live Preview + My Existing Profiles */}
          <aside className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E2DCD0] overflow-hidden">
              <p className="px-4 py-2.5 text-[11px] tracking-[0.14em] uppercase text-[#856333] border-b border-[#EFEBE3] bg-[#FBF9F5]">
                Xem trước thẻ trang cá nhân
              </p>
              <div className="h-32 bg-[#2B2622] relative overflow-hidden">
                <SafeImage
                  src={isSafeMediaUrl(regCoverUrl) ? regCoverUrl : SECTION_PHOTOS.socialRedcarpetNight}
                  alt="Ảnh bìa xem trước"
                  className="w-full h-full object-cover opacity-85"
                />
              </div>
              <div className="px-5 pb-5">
                <div className="-mt-12 mb-3 relative z-10 inline-block">
                  <AvatarCircle
                    src={isSafeMediaUrl(regAvatarUrl) ? regAvatarUrl : undefined}
                    name={regDisplayName || 'OC'}
                    size="xl"
                    ring
                  />
                </div>
                <h3 className="font-serif text-xl font-semibold text-[#1A1816]">
                  {regDisplayName || 'Tên hiển thị MXH'}
                </h3>
                <p className="text-xs font-mono text-[#856333]">
                  @{regHandle || 'ten_tai_khoan'}
                </p>
                <p className="text-xs text-[#70685E] mt-1">
                  {regRoleLabel || 'Chức danh / Phân loại'}
                </p>
                <p className="text-sm text-[#4D4740] mt-3 leading-relaxed">
                  {regBio || 'Tiểu sử ngắn của nhân vật sẽ hiển thị tại đây.'}
                </p>
              </div>
            </div>

            {usableProfiles.length > 0 && (
              <div className="bg-white border border-[#E2DCD0] p-5 space-y-3">
                <h3 className="font-serif text-lg font-semibold text-[#1A1816] border-b border-[#EFEBE3] pb-2">
                  {isAdmin ? 'Toàn bộ tài khoản MXH' : 'Tài khoản MXH của bạn'} ({usableProfiles.length})
                </h3>
                <div className="divide-y divide-[#EFEBE3]">
                  {usableProfiles.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarCircle src={p.avatarUrl} name={p.displayName} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1A1816] truncate">{p.displayName}</p>
                          <p className="text-xs font-mono text-[#70685E] truncate">@{p.handle}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => startEditProfile(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#CEC6B6] text-xs text-[#4D4740] hover:border-[#8B1E2E] hover:text-[#8B1E2E] cursor-pointer shrink-0"
                      >
                        <Edit3 className="w-3 h-3" /> Sửa
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* TAB: DIRECTORY */}
      {tab === 'directory' && (
        profiles.length === 0 ? (
          <EmptyState
            title="Chưa có tài khoản MXH nào đăng ký"
            description="Hãy là người đầu tiên đăng ký hồ sơ MXH kèm ảnh đại diện (avt) và @handle."
            action={
              <button
                type="button"
                onClick={() => {
                  if (!isSignedIn) {
                    onOpenAuth();
                    return;
                  }
                  resetProfileForm();
                  setTab('register');
                }}
                className="px-5 py-2.5 bg-[#8B1E2E] text-white text-sm font-medium cursor-pointer"
              >
                Đăng ký tài khoản MXH
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {profiles.map((p) => (
              <article key={p.id} className="bg-white border border-[#E2DCD0] overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="h-28 bg-[#2B2622] overflow-hidden">
                    <SafeImage
                      src={isSafeMediaUrl(p.coverUrl) ? p.coverUrl : SECTION_PHOTOS.socialRedcarpetNight}
                      alt={`Ảnh bìa của ${p.displayName}`}
                      className="w-full h-full object-cover opacity-80"
                    />
                  </div>
                  <div className="px-5 pb-5">
                    <div className="-mt-10 mb-3 relative z-10 inline-block">
                      <AvatarCircle
                        src={isSafeMediaUrl(p.avatarUrl) ? p.avatarUrl : undefined}
                        name={p.displayName}
                        size="lg"
                        ring
                      />
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#1A1816]">{p.displayName}</h3>
                    <p className="text-xs font-mono text-[#856333]">@{p.handle}</p>
                    <p className="text-xs text-[#70685E] mt-0.5">{p.roleLabel}</p>
                    {p.bio && (
                      <p className="text-xs text-[#4D4740] leading-relaxed mt-2.5 line-clamp-3">
                        {p.bio}
                      </p>
                    )}
                  </div>
                </div>
                <div className="px-5 py-3 border-t border-[#EFEBE3] bg-[#FBF9F5] flex items-center justify-between text-xs text-[#70685E]">
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Users className="w-3.5 h-3.5" /> {p.postCount ?? 0} bài đăng
                  </span>
                  {(isAdmin || myProfiles.some((mp) => mp.id === p.id)) && (
                    <button
                      type="button"
                      onClick={() => startEditProfile(p)}
                      className="text-[#8B1E2E] font-medium hover:underline cursor-pointer"
                    >
                      Chỉnh sửa
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {/* TAB: FEED */}
      {tab === 'feed' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            {/* Gate if signed in player hasn't registered MXH yet */}
            {!isAdmin && isSignedIn && myProfiles.length === 0 ? (
              <div className="bg-white border border-[#8B1E2E]/40 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="space-y-1.5">
                  <p className="text-xs tracking-[0.14em] uppercase text-[#8B1E2E] font-medium">
                    Bước bắt buộc trước khi đăng bài
                  </p>
                  <h2 className="font-serif text-xl font-semibold text-[#1A1816]">
                    Đăng ký tài khoản MXH kèm ảnh đại diện (avt)
                  </h2>
                  <p className="text-sm text-[#554E46] leading-relaxed">
                    Mọi bài viết và bình luận đều hiển thị avatar và @handle riêng biệt để ẩn tuyệt đối thông tin thật.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('register')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" /> Đăng ký ngay
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreatePost} className="bg-white border border-[#E2DCD0] p-6 space-y-4">
                <div className="flex items-center gap-3 pb-3 border-b border-[#EFEBE3]">
                  <AvatarCircle
                    src={currentComposerProfile?.avatarUrl}
                    name={isAdmin && !currentComposerProfile ? customOcName : currentComposerProfile?.displayName || 'OC'}
                    size="md"
                  />
                  <div className="flex-1 min-w-0">
                    {isAdmin ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={activeProfileId}
                          onChange={(e) => setActiveProfileId(e.target.value)}
                          className="border border-[#CEC6B6] bg-white px-3 py-1.5 text-xs"
                        >
                          <option value="">-- Kênh Chính Thức (Admin) --</option>
                          {profiles.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.displayName} (@{p.handle})
                            </option>
                          ))}
                        </select>
                        {!activeProfileId && (
                          <input
                            type="text"
                            value={customOcName}
                            onChange={(e) => setCustomOcName(e.target.value)}
                            placeholder="Tên hiển thị..."
                            className="border border-[#CEC6B6] px-3 py-1.5 text-xs"
                          />
                        )}
                      </div>
                    ) : isSignedIn && myProfiles.length > 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-[#1A1816]">
                            {currentComposerProfile?.displayName}
                          </p>
                          <p className="text-xs font-mono text-[#70685E]">
                            @{currentComposerProfile?.handle} · {currentComposerProfile?.roleLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => currentComposerProfile && startEditProfile(currentComposerProfile)}
                          className="text-xs text-[#8B1E2E] hover:underline cursor-pointer"
                        >
                          Đổi avt
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-[#635B52]">
                        Đăng nhập &amp; đăng ký tài khoản MXH để bắt đầu đăng bài.
                      </p>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tiêu đề ngắn (tuỳ chọn)..."
                  className="w-full border border-[#CEC6B6] px-3.5 py-2 text-sm focus:border-[#8B1E2E] focus:outline-none"
                />
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                  rows={4}
                  placeholder="Chia sẻ cập nhật, hình ảnh hoặc tin tức nhân vật..."
                  className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm leading-relaxed focus:border-[#8B1E2E] focus:outline-none"
                />
                <ImageUploadField
                  label="Ảnh đính kèm bài viết (tuỳ chọn)"
                  value={imageUrl}
                  onChange={setImageUrl}
                  aspect="banner"
                  hint="Tải ảnh trực tiếp từ máy hoặc dán đường dẫn https://..."
                />
                <div className="flex justify-end pt-2 border-t border-[#EFEBE3]">
                  <button
                    type="submit"
                    disabled={submittingPost}
                    className="inline-flex items-center gap-2 px-5 py-2 bg-[#8B1E2E] hover:bg-[#6E1623] disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> {submittingPost ? 'Đang đăng...' : 'Đăng bài'}
                  </button>
                </div>
              </form>
            )}

            {items.length === 0 ? (
              <EmptyState
                title="Bảng tin mạng xã hội đang trống"
                description="Hãy đăng ký tài khoản MXH kèm ảnh đại diện và đăng bài viết đầu tiên tại đây."
              />
            ) : (
              <div className="space-y-5">
                {items.map((post) => (
                  <article key={post.id} className="bg-white border border-[#E2DCD0] p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarCircle
                          src={isSafeMediaUrl(post.authorAvatarUrl) ? post.authorAvatarUrl : undefined}
                          name={post.authorOcName}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <p className="font-serif text-base font-semibold text-[#1A1816] truncate">
                              {post.authorOcName}
                            </p>
                            {post.authorHandle && (
                              <span className="text-xs font-mono text-[#856333]">
                                @{post.authorHandle}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#70685E]">
                            {post.authorRoleLabel} · {formatDateTime(post.createdAt)}
                          </p>
                        </div>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            apiRequest(`/api/social/${post.id}`, { method: 'DELETE' }).then(onRefresh)
                          }
                          className="text-[#70685E] hover:text-[#8B1E2E] cursor-pointer"
                          aria-label="Xoá bài đăng"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {post.title && (
                      <h3 className="font-serif text-xl font-medium text-[#1A1816]">{post.title}</h3>
                    )}
                    <div className="text-sm text-[#3F3933] leading-relaxed whitespace-pre-line">
                      {post.content}
                    </div>
                    {post.imageUrl && isSafeMediaUrl(post.imageUrl) && (
                      <SafeImage
                        src={post.imageUrl}
                        alt={post.title || post.authorOcName}
                        className="w-full max-h-[420px] object-cover border border-[#E2DCD0]"
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFEBE3] text-xs">
                      <div className="flex items-center gap-4 text-[#635B52]">
                        <button
                          type="button"
                          onClick={() => handleLike(post.id)}
                          className="inline-flex items-center gap-1 cursor-pointer hover:text-[#8B1E2E]"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              post.likedByMe ? 'fill-[#8B1E2E] text-[#8B1E2E]' : ''
                            }`}
                          />{' '}
                          {post.likes}
                        </button>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" /> {post.comments.length}
                        </span>
                        {post.thuyQuanBoostCount > 0 && (
                          <span className="text-[#856333] font-medium">
                            Đã chạy thuỷ quân ({post.thuyQuanBoostCount})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onHireThuyQuan({
                            targetType: 'social',
                            targetId: post.id,
                            targetLabel: `Bài MXH của ${post.authorOcName}`,
                          })
                        }
                        className="inline-flex items-center gap-1 text-[#8B1E2E] font-medium hover:underline cursor-pointer"
                      >
                        <Megaphone className="w-3.5 h-3.5" /> Thuê thuỷ quân cho bài này
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {post.comments.map((c) => (
                        <div
                          key={c.id}
                          className="bg-[#FBF9F5] border border-[#E2DCD0] px-3.5 py-2.5 flex items-start gap-2.5"
                        >
                          <AvatarCircle
                            src={isSafeMediaUrl(c.authorAvatarUrl) ? c.authorAvatarUrl : undefined}
                            name={c.authorOcName}
                            size="xs"
                          />
                          <div className="min-w-0 flex-1 text-xs">
                            <div className="flex flex-wrap items-baseline gap-x-1.5">
                              <strong className="text-[#1A1816]">{c.authorOcName}</strong>
                              {c.authorHandle && (
                                <span className="font-mono text-[#856333]">@{c.authorHandle}</span>
                              )}
                              <span className="text-[#70685E]">· {c.authorRoleLabel}</span>
                            </div>
                            <p className="text-sm text-[#3F3933] mt-0.5 leading-snug">{c.content}</p>
                          </div>
                        </div>
                      ))}

                      {(isAdmin || myProfiles.length > 0) && (
                        <form onSubmit={(e) => handleComment(e, post.id)} className="flex items-center gap-2">
                          <AvatarCircle
                            src={currentComposerProfile?.avatarUrl}
                            name={currentComposerProfile?.displayName || 'OC'}
                            size="xs"
                          />
                          <input
                            type="text"
                            value={commentInputs[post.id] || ''}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                            placeholder="Bình luận bằng tài khoản MXH..."
                            className="flex-1 border border-[#CEC6B6] bg-white px-3 py-1.5 text-xs focus:border-[#8B1E2E] focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="px-3.5 py-1.5 bg-[#1A1816] hover:bg-[#332E29] text-white text-xs font-medium cursor-pointer"
                          >
                            Gửi
                          </button>
                        </form>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <aside className="lg:col-span-4 bg-white border border-[#E2DCD0] p-5 space-y-4">
            <h3 className="font-serif text-lg font-semibold border-b border-[#EFEBE3] pb-3">
              Mẫu Bài Đăng Mạng Xã Hội
            </h3>
            {SOCIAL_POST_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="space-y-2 pb-4 border-b border-[#EFEBE3] last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#1A1816]">{tpl.label}</p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(tpl.content);
                        notify(`Đã sao chép "${tpl.label}".`, 'info');
                      }}
                      className="text-[#70685E] hover:text-[#1A1816] cursor-pointer"
                      aria-label={`Sao chép mẫu ${tpl.label}`}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTemplateType(tpl.label);
                        setContent(tpl.content);
                      }}
                      className="text-xs text-[#8B1E2E] font-medium hover:underline cursor-pointer"
                    >
                      Dùng mẫu
                    </button>
                  </div>
                </div>
                <pre className="bg-[#FBF9F5] border border-[#E2DCD0] p-2.5 text-[11px] font-mono text-[#554E46] whitespace-pre-wrap">
                  {tpl.content}
                </pre>
              </div>
            ))}
          </aside>
        </div>
      )}
    </div>
  );
}
