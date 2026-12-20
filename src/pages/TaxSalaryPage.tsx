import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import type {
  AdminPlayerSummary,
  AuthSession,
  TaxSalaryRecord,
} from '../shared/types';
import { SECTION_PHOTOS } from '../shared/media';
import { apiRequest, formatCurrency, formatDateTime } from '../lib/api';
import { EmptyState, PageHeroBanner } from '../components/UiPrimitives';

interface TaxSalaryPageProps {
  session: AuthSession;
  players: AdminPlayerSummary[];
  records: TaxSalaryRecord[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function TaxSalaryPage({
  session,
  players,
  records,
  onRefresh,
  notify,
}: TaxSalaryPageProps) {
  const [playerId, setPlayerId] = useState('');
  const [type, setType] = useState<'salary' | 'tax' | 'adjustment'>('salary');
  const [direction, setDirection] = useState<'add' | 'deduct'>('add');
  const [amount, setAmount] = useState('');
  const [periodLabel, setPeriodLabel] = useState(
    `Kỳ ${new Date().getMonth() + 1}/${new Date().getFullYear()}`,
  );
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Strict client + server RBAC gate
  if (session.role !== 'admin') {
    return (
      <div className="py-20 text-center space-y-4">
        <div className="w-12 h-12 mx-auto border border-[#E2DCD0] bg-white flex items-center justify-center text-[#8B1E2E]">
          <Lock className="w-5 h-5" />
        </div>
        <h1 className="font-serif text-2xl font-semibold text-[#1A1816]">
          Khu vực bị hạn chế truy cập
        </h1>
        <p className="text-sm text-[#635B52] max-w-md mx-auto leading-relaxed">
          Trang Thuế &amp; Nhận lương chỉ dành riêng cho Quản trị viên.
        </p>
      </div>
    );
  }

  const totalTreasuryBalance = players.reduce((acc, p) => acc + p.balance, 0);
  const totalSalaryPaid = records
    .filter((r) => r.type === 'salary')
    .reduce((acc, r) => acc + r.amount, 0);
  const totalTaxCollected = records
    .filter((r) => r.type === 'tax')
    .reduce((acc, r) => acc + r.amount, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!playerId || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      notify('Vui lòng chọn tài khoản và nhập số điểm hợp lệ.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const targetPlayer = players.find((p) => p.id === playerId);
      await apiRequest('/api/taxes', {
        method: 'POST',
        body: JSON.stringify({
          playerId,
          ocName: targetPlayer?.approvedOcNames[0] || targetPlayer?.username || '',
          type,
          direction,
          amount: numericAmount,
          periodLabel,
          reason,
        }),
      });
      setAmount('');
      setReason('');
      await onRefresh();
      notify('Đã ghi sổ tài chính và cập nhật số dư tài khoản.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể ghi sổ.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 animate-reveal">
      <PageHeroBanner
        imageSrc={SECTION_PHOTOS.financeLedgerOffice}
        imageAlt="Phòng kế toán và lưu trữ sổ thuế nội bộ"
        kicker="Sổ Cái Nội Bộ — Chỉ Quản Trị"
        title="Thuế & Nhận Lương"
        description="Quản lý phát lương, thu thuế định kỳ và điều chỉnh số dư tài khoản người chơi. Mọi giao dịch tự động gửi thông báo riêng tới tài khoản liên quan."
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#E2DCD0] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E2DCD0]">
        <div className="p-6">
          <p className="text-xs text-[#70685E] mb-1.5">Tổng quỹ tài khoản lưu hành</p>
          <p className="font-mono text-2xl font-medium tabular-nums text-[#1A1816]">
            {formatCurrency(totalTreasuryBalance)}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#70685E] mb-1.5">Tổng lương đã chi</p>
          <p className="font-mono text-2xl font-medium tabular-nums text-[#2E593F]">
            {formatCurrency(totalSalaryPaid)}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#70685E] mb-1.5">Tổng thuế đã thu</p>
          <p className="font-mono text-2xl font-medium tabular-nums text-[#8B1E2E]">
            {formatCurrency(totalTaxCollected)}
          </p>
        </div>
      </div>

      {/* Form + Players Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-[#E2DCD0] p-6 space-y-4"
        >
          <h2 className="font-serif text-xl font-semibold text-[#1A1816] border-b border-[#EFEBE3] pb-3">
            Lập phiếu Thu / Chi
          </h2>

          <div>
            <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
              Tài khoản người chơi
            </label>
            <select
              value={playerId}
              onChange={(e) => setPlayerId(e.target.value)}
              required
              className="w-full border border-[#CEC6B6] bg-white px-3 py-2.5 text-sm"
            >
              <option value="">-- Chọn tài khoản --</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.username} — Số dư: {formatCurrency(p.balance)}
                  {p.approvedOcNames.length ? ` (${p.approvedOcNames.join(', ')})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">Nghiệp vụ</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'salary' | 'tax' | 'adjustment')}
                className="w-full border border-[#CEC6B6] bg-white px-3 py-2.5 text-sm"
              >
                <option value="salary">Phát lương (+)</option>
                <option value="tax">Thu thuế (-)</option>
                <option value="adjustment">Điều chỉnh số dư</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                Số tiền / Điểm
              </label>
              <input
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full border border-[#CEC6B6] px-3 py-2.5 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          {type === 'adjustment' && (
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                Chiều điều chỉnh
              </label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as 'add' | 'deduct')}
                className="w-full border border-[#CEC6B6] bg-white px-3 py-2 text-sm"
              >
                <option value="add">Cộng thêm điểm (+)</option>
                <option value="deduct">Khấu trừ điểm (-)</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#4D4740] mb-1.5">Kỳ / Tháng</label>
            <input
              type="text"
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              maxLength={60}
              className="w-full border border-[#CEC6B6] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4D4740] mb-1.5">Lý do / Ghi chú</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
              placeholder="Ví dụ: Lương tháng 12 / Thuế thu nhập cá nhân"
              className="w-full border border-[#CEC6B6] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || players.length === 0}
            className="w-full py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
          >
            {submitting ? 'Đang xử lý...' : 'Xác nhận ghi sổ'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E2DCD0] overflow-x-auto">
            <div className="px-5 py-4 border-b border-[#E2DCD0]">
              <h2 className="font-serif text-xl font-semibold text-[#1A1816]">
                Danh sách tài khoản người chơi ({players.length})
              </h2>
            </div>
            {players.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#70685E]">
                Chưa có người chơi nào đăng ký tài khoản.
              </div>
            ) : (
              <table className="w-full text-sm border-collapse min-w-[500px]">
                <thead>
                  <tr className="border-b border-[#E2DCD0] bg-[#FBF9F5] text-left text-xs text-[#70685E]">
                    <th className="py-2.5 px-4 font-medium">Tên đăng nhập</th>
                    <th className="py-2.5 px-4 font-medium">OC đã duyệt</th>
                    <th className="py-2.5 px-4 font-medium text-right">Số dư hiện tại</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DCD0]">
                  {players.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-mono text-xs text-[#1A1816]">{p.username}</td>
                      <td className="py-3 px-4 text-xs text-[#554E46]">
                        {p.approvedOcNames.length ? p.approvedOcNames.join(', ') : 'Chưa có'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#1A1816]">
                        {formatCurrency(p.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="font-serif text-xl font-semibold text-[#1A1816]">Lịch sử sổ cái</h2>
            {records.length === 0 ? (
              <EmptyState
                title="Sổ cái chưa có giao dịch"
                description="Mọi khoản phát lương, thu thuế và khấu trừ thuỷ quân sẽ tự động lưu vết tại đây."
              />
            ) : (
              <div className="bg-white border border-[#E2DCD0] overflow-x-auto">
                <table className="w-full text-sm border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-[#E2DCD0] bg-[#FBF9F5] text-left text-xs text-[#70685E]">
                      <th className="py-2.5 px-4 font-medium">Thời gian</th>
                      <th className="py-2.5 px-4 font-medium">Tài khoản</th>
                      <th className="py-2.5 px-4 font-medium">Loại &amp; Nội dung</th>
                      <th className="py-2.5 px-4 font-medium text-right">Biến động</th>
                      <th className="py-2.5 px-4 font-medium text-right">Sau GD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DCD0] text-xs">
                    {records.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#70685E] whitespace-nowrap">
                          {formatDateTime(r.createdAt)}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#1A1816]">{r.playerUsername}</td>
                        <td className="py-3 px-4 text-[#3F3933]">
                          <span className="font-medium">
                            {r.type === 'salary'
                              ? 'Nhận lương'
                              : r.type === 'tax'
                              ? 'Thu thuế'
                              : 'Điều chỉnh'}
                          </span>
                          {' · '}
                          {r.reason}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                            r.type === 'tax' ? 'text-[#8B1E2E]' : 'text-[#2E593F]'
                          }`}
                        >
                          {r.type === 'tax' ? '-' : ''}
                          {r.amount.toLocaleString('vi-VN')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1A1816] whitespace-nowrap">
                          {r.balanceAfter.toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
