import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Lock, XCircle } from 'lucide-react';
import type {
  AuthSession,
  ThuyQuanPackage,
  ThuyQuanPackageId,
  ThuyQuanRequest,
} from '../shared/types';
import { SECTION_PHOTOS } from '../shared/media';
import { THUY_QUAN_TEMPLATE } from '../shared/templates';
import { apiRequest, formatCurrency, formatDateTime } from '../lib/api';
import { EmptyState, PageHeroBanner } from '../components/UiPrimitives';

interface ThuyQuanPageProps {
  packages: ThuyQuanPackage[];
  orders: ThuyQuanRequest[];
  session: AuthSession;
  prefillTarget: {
    targetType: 'social' | 'confession' | 'other';
    targetId?: string;
    targetLabel: string;
  } | null;
  onClearPrefill: () => void;
  onRefresh: () => Promise<void>;
  onOpenAuth: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ThuyQuanPage({
  packages,
  orders,
  session,
  prefillTarget,
  onClearPrefill,
  onRefresh,
  onOpenAuth,
  notify,
}: ThuyQuanPageProps) {
  const isAdmin = session.role === 'admin';
  const isSignedIn = session.role !== 'guest';

  const [packageId, setPackageId] = useState<ThuyQuanPackageId>('khen_ngoi');
  const [requesterOcName, setRequesterOcName] = useState('');
  const [targetType, setTargetType] = useState<'social' | 'confession' | 'other'>('other');
  const [targetId, setTargetId] = useState<string | undefined>(undefined);
  const [targetLabel, setTargetLabel] = useState('');
  const [directionContent, setDirectionContent] = useState('');
  const [privateNote, setPrivateNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [editingPrices, setEditingPrices] = useState(false);
  const [draftPackages, setDraftPackages] = useState<ThuyQuanPackage[]>(packages);

  useEffect(() => {
    setDraftPackages(packages);
  }, [packages]);

  useEffect(() => {
    if (prefillTarget) {
      setTargetType(prefillTarget.targetType);
      setTargetId(prefillTarget.targetId);
      setTargetLabel(prefillTarget.targetLabel);
    }
  }, [prefillTarget]);

  const selectedPkg = packages.find((p) => p.id === packageId) || packages[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/thuy-quan', {
        method: 'POST',
        body: JSON.stringify({
          packageId,
          requesterOcName: requesterOcName.trim() || 'Ẩn danh',
          targetType,
          targetId,
          targetLabel: targetLabel.trim(),
          directionContent: directionContent.trim(),
          privateNote: privateNote.trim(),
        }),
      });
      setTargetLabel('');
      setTargetId(undefined);
      setTargetType('other');
      setDirectionContent('');
      setPrivateNote('');
      onClearPrefill();
      await onRefresh();
      notify('Đã gửi hồ sơ thuê thuỷ quân riêng tư tới Quản trị viên.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể gửi yêu cầu.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id: string, decision: 'approved' | 'rejected') => {
    try {
      await apiRequest(`/api/thuy-quan/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, adminNote: adminNotes[id] || '' }),
      });
      await onRefresh();
      notify(
        decision === 'approved'
          ? 'Đã duyệt đơn thuê thuỷ quân và trừ tiền trực tiếp từ tài khoản người thuê.'
          : 'Đã từ chối yêu cầu và gửi thông báo lại cho người chơi.',
        decision === 'approved' ? 'success' : 'info',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xử lý đơn.', 'error');
    }
  };

  const handleSavePrices = async () => {
    try {
      await apiRequest('/api/thuy-quan/packages', {
        method: 'PUT',
        body: JSON.stringify({ packages: draftPackages }),
      });
      setEditingPrices(false);
      await onRefresh();
      notify('Đã cập nhật bảng giá dịch vụ thuỷ quân.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể cập nhật giá.', 'error');
    }
  };

  const copyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(THUY_QUAN_TEMPLATE);
      notify('Đã sao chép mẫu [HỒ SƠ THUÊ THUỶ QUÂN].', 'info');
    } catch {
      notify('Không thể sao chép.', 'error');
    }
  };

  return (
    <div className="space-y-10 animate-reveal">
      <PageHeroBanner
        imageSrc={SECTION_PHOTOS.financeLedgerOffice}
        imageAlt="Văn phòng điều phối truyền thông và sổ cái bảo mật"
        kicker="Dịch Vụ Truyền Thông Bảo Mật"
        title="Thuê Thuỷ Quân"
        description="Danh sách người thuê được bảo mật tuyệt đối — chỉ duy nhất Quản trị viên mới có thể xem và duyệt. Nếu duyệt sẽ trừ tiền trực tiếp; nếu từ chối sẽ gửi thông báo lại cho người chơi."
        action={
          isAdmin ? (
            <button
              type="button"
              onClick={() => setEditingPrices((v) => !v)}
              className="px-4 py-2 border border-[#CEC6B6] hover:border-[#1A1816] text-xs font-medium cursor-pointer"
            >
              {editingPrices ? 'Huỷ sửa bảng giá' : 'Chỉnh sửa bảng giá'}
            </button>
          ) : undefined
        }
      />

      {/* Price Table */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2DCD0] pb-2">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1816]">Bảng Giá Dịch Vụ</h2>
          {session.role === 'player' && session.player && (
            <span className="text-xs text-[#4D4740]">
              Số dư hiện tại:{' '}
              <strong className="font-mono tabular-nums text-[#8B1E2E]">
                {formatCurrency(session.player.balance)}
              </strong>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-[#E2DCD0] border border-[#E2DCD0]">
          {(editingPrices ? draftPackages : packages).map((pkg, idx) => (
            <div
              key={pkg.id}
              className={`bg-white p-6 flex flex-col justify-between gap-4 ${
                packageId === pkg.id && !editingPrices ? 'ring-1 ring-inset ring-[#8B1E2E]' : ''
              }`}
            >
              <div className="space-y-2">
                {editingPrices ? (
                  <>
                    <input
                      type="text"
                      value={pkg.name}
                      onChange={(e) => {
                        const copy = [...draftPackages];
                        copy[idx] = { ...copy[idx], name: e.target.value };
                        setDraftPackages(copy);
                      }}
                      className="w-full border border-[#CEC6B6] px-2.5 py-1.5 text-sm font-medium"
                    />
                    <input
                      type="number"
                      min={0}
                      value={pkg.price}
                      onChange={(e) => {
                        const copy = [...draftPackages];
                        copy[idx] = { ...copy[idx], price: Number(e.target.value) };
                        setDraftPackages(copy);
                      }}
                      className="w-full border border-[#CEC6B6] px-2.5 py-1.5 text-sm font-mono tabular-nums"
                    />
                    <textarea
                      value={pkg.description}
                      rows={2}
                      onChange={(e) => {
                        const copy = [...draftPackages];
                        copy[idx] = { ...copy[idx], description: e.target.value };
                        setDraftPackages(copy);
                      }}
                      className="w-full border border-[#CEC6B6] px-2.5 py-1.5 text-xs"
                    />
                  </>
                ) : (
                  <>
                    <p className="text-xs text-[#856333]">{pkg.scaleText}</p>
                    <h3 className="font-serif text-xl font-semibold text-[#1A1816]">{pkg.name}</h3>
                    <p className="text-xs text-[#635B52] leading-relaxed">{pkg.description}</p>
                  </>
                )}
              </div>

              {!editingPrices && (
                <div className="flex items-center justify-between pt-3 border-t border-[#EFEBE3]">
                  <span className="font-mono text-base font-semibold tabular-nums text-[#8B1E2E]">
                    {formatCurrency(pkg.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPackageId(pkg.id)}
                    className={`text-xs font-medium cursor-pointer ${
                      packageId === pkg.id
                        ? 'text-[#1A1816] underline'
                        : 'text-[#8B1E2E] hover:underline'
                    }`}
                  >
                    {packageId === pkg.id ? 'Đang chọn' : 'Chọn gói này'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        {editingPrices && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSavePrices}
              className="px-5 py-2 bg-[#8B1E2E] text-white text-sm font-medium cursor-pointer"
            >
              Lưu bảng giá mới
            </button>
          </div>
        )}
      </section>

      {/* Order Form */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-[#E2DCD0] p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#EFEBE3]">
            <h2 className="font-serif text-xl font-semibold text-[#1A1816]">
              [HỒ SƠ THUÊ THUỶ QUÂN]
            </h2>
            <span className="inline-flex items-center gap-1 text-xs text-[#70685E]">
              <Lock className="w-3.5 h-3.5" /> Bảo mật tuyệt đối
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                • Gói dịch vụ
              </label>
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value as ThuyQuanPackageId)}
                className="w-full border border-[#CEC6B6] bg-white px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              >
                {packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name} — {formatCurrency(pkg.price)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                • Tên OC / Bí danh đại diện
              </label>
              <input
                type="text"
                value={requesterOcName}
                onChange={(e) => setRequesterOcName(e.target.value)}
                maxLength={120}
                placeholder="Để trống nếu muốn ẩn danh"
                className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                • Nền tảng mục tiêu
              </label>
              <select
                value={targetType}
                onChange={(e) => {
                  setTargetType(e.target.value as 'social' | 'confession' | 'other');
                  setTargetId(undefined);
                }}
                className="w-full border border-[#CEC6B6] bg-white px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              >
                <option value="social">Mạng xã hội OC</option>
                <option value="confession">Confession</option>
                <option value="other">Mục tiêu khác</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                • Mục tiêu / ID bài viết *
              </label>
              <input
                type="text"
                value={targetLabel}
                onChange={(e) => setTargetLabel(e.target.value)}
                required
                maxLength={200}
                placeholder="Ví dụ: Confession #cfs_... hoặc tên nghệ sĩ / bài MXH"
                className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
              • Hướng dẫn nội dung định hướng *
            </label>
            <textarea
              value={directionContent}
              onChange={(e) => setDirectionContent(e.target.value)}
              required
              rows={4}
              maxLength={2000}
              placeholder="Mô tả giọng điệu, từ khoá cần đẩy hoặc kịch bản bình luận..."
              className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm leading-relaxed focus:border-[#8B1E2E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
              • Lưu ý riêng tư cho Quản trị viên
            </label>
            <textarea
              value={privateNote}
              onChange={(e) => setPrivateNote(e.target.value)}
              rows={2}
              maxLength={800}
              className="w-full border border-[#CEC6B6] px-3.5 py-2 text-sm focus:border-[#8B1E2E] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E2DCD0]">
            <p className="text-xs text-[#635B52]">
              Chi phí dự kiến:{' '}
              <strong className="font-mono tabular-nums text-[#8B1E2E]">
                {selectedPkg ? formatCurrency(selectedPkg.price) : '0 điểm'}
              </strong>{' '}
              (chỉ trừ khi được duyệt)
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
            >
              {isSignedIn
                ? submitting
                  ? 'Đang gửi...'
                  : 'Gửi hồ sơ thuê thuỷ quân'
                : 'Đăng nhập để gửi đơn'}
            </button>
          </div>
        </form>

        <aside className="lg:col-span-5 bg-[#FBF9F5] border border-[#E2DCD0] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-medium text-[#1A1816]">Mẫu hồ sơ chuẩn</h3>
            <button
              type="button"
              onClick={copyTemplate}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#8B1E2E] hover:underline cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Sao chép
            </button>
          </div>
          <pre className="bg-white border border-[#E2DCD0] p-4 text-xs font-mono text-[#3F3933] leading-relaxed whitespace-pre-wrap">
            {THUY_QUAN_TEMPLATE}
          </pre>
          <p className="text-xs text-[#70685E] leading-relaxed">
            Mọi danh tính người thuê đều bị khoá quyền truy cập với người chơi khác. Duy nhất Quản trị viên mới nhìn thấy danh sách đầy đủ và có quyền duyệt/từ chối.
          </p>
        </aside>
      </section>

      {/* Private Order Queue */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#1A1816]">
          {isAdmin ? 'Danh sách người thuê thuỷ quân (Chỉ Quản trị)' : 'Lịch sử đơn thuê của riêng bạn'}
        </h2>
        {!isSignedIn ? (
          <EmptyState
            title="Nội dung riêng tư được bảo vệ"
            description="Vui lòng đăng nhập tài khoản để theo dõi trạng thái các đơn thuê thuỷ quân của riêng bạn."
            action={
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-2.5 bg-[#1A1816] text-white text-sm font-medium cursor-pointer"
              >
                Đăng nhập tài khoản
              </button>
            }
          />
        ) : orders.length === 0 ? (
          <EmptyState
            title="Chưa có yêu cầu thuê thuỷ quân nào"
            description={
              isAdmin
                ? 'Khi người chơi gửi đơn thuê thuỷ quân, toàn bộ thông tin sẽ hiện bí mật tại đây.'
                : 'Các đơn thuê riêng tư của bạn sẽ hiển thị tại đây cùng thông báo duyệt hoặc từ chối.'
            }
          />
        ) : (
          <div className="bg-white border border-[#E2DCD0] divide-y divide-[#E2DCD0]">
            {orders.map((ord) => (
              <div key={ord.id} className="p-6 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#70685E]">
                      <span className="font-mono">{ord.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#856333]">{ord.packageName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-[#8B1E2E]">{formatCurrency(ord.price)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          ord.status === 'approved'
                            ? 'text-[#2E593F] font-medium'
                            : ord.status === 'rejected'
                            ? 'text-[#8B1E2E] font-medium'
                            : 'text-[#856333] font-medium'
                        }
                      >
                        {ord.status === 'approved'
                          ? 'Đã duyệt (Đã trừ điểm)'
                          : ord.status === 'rejected'
                          ? 'Không được chấp nhận'
                          : 'Chờ duyệt'}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg font-medium text-[#1A1816]">
                      Mục tiêu: {ord.targetLabel}
                    </h3>
                    <p className="text-xs text-[#554E46]">
                      Đại diện: {ord.requesterOcName}
                      {isAdmin && ord.requesterUsername ? ` · Tài khoản thuê: ${ord.requesterUsername}` : ''}
                      {' · '}
                      <span className="font-mono tabular-nums">{formatDateTime(ord.createdAt)}</span>
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#3F3933] leading-relaxed whitespace-pre-line bg-[#FBF9F5] border border-[#E2DCD0] p-3.5">
                  {ord.directionContent}
                </p>
                {ord.privateNote && (
                  <p className="text-xs text-[#635B52]">Ghi chú riêng: {ord.privateNote}</p>
                )}
                {ord.adminNote && (
                  <p className="text-xs text-[#8B1E2E]">Phản hồi từ Quản trị viên: {ord.adminNote}</p>
                )}

                {isAdmin && ord.status === 'pending' && (
                  <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={adminNotes[ord.id] || ''}
                      onChange={(e) =>
                        setAdminNotes((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      placeholder="Ghi chú duyệt hoặc lý do từ chối gửi cho người chơi..."
                      className="flex-1 border border-[#CEC6B6] px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleReview(ord.id, 'approved')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#2E593F] text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt &amp; Trừ tiền
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReview(ord.id, 'rejected')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-[#8B1E2E] text-[#8B1E2E] text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Không duyệt
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
