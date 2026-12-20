import React, { useState } from 'react';
import { X, ShieldCheck, UserPlus, LogIn } from 'lucide-react';
import { ADMIN_EMAIL, type AuthSession } from '../shared/types';
import { apiRequest, setAuthToken } from '../lib/api';
import { signInAdminWithGoogle, signOutFirebase } from '../lib/firebase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (session: AuthSession) => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function AuthModal({ open, onClose, onAuthenticated, notify }: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register' | 'admin'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handlePlayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (tab === 'register' && password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setLoading(true);
    try {
      const endpoint = tab === 'register' ? '/api/auth/register' : '/api/auth/login';
      const data = await apiRequest<{
        role: 'player';
        token: string;
        player: AuthSession['player'];
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password }),
      });
      setAuthToken(data.token);
      onAuthenticated({ role: 'player', token: data.token, player: data.player });
      notify(
        tab === 'register'
          ? 'Đăng ký tài khoản người chơi thành công.'
          : `Chào mừng trở lại, ${data.player?.username}.`,
        'success',
      );
      setPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác thực tài khoản.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const { idToken } = await signInAdminWithGoogle();
      const verified = await apiRequest<{ role: 'admin'; email: string }>('/api/auth/verify-admin', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      setAuthToken(idToken);
      onAuthenticated({ role: 'admin', token: idToken, email: verified.email });
      notify('Đã đăng nhập với quyền Quản trị viên tối cao.', 'success');
      onClose();
    } catch (err) {
      await signOutFirebase().catch(() => {});
      setError(
        err instanceof Error
          ? err.message
          : `Chỉ duy nhất tài khoản ${ADMIN_EMAIL} được phép đăng nhập Quản trị.`,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1816]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E2DCD0] animate-reveal">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#E2DCD0]">
          <div>
            <p className="text-xs tracking-[0.14em] uppercase text-[#856333] mb-0.5">
              Xác thực truy cập
            </p>
            <h2 id="auth-modal-title" className="font-serif text-2xl font-semibold text-[#1A1816]">
              Kinh Hoa Văn Khố
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#70685E] hover:text-[#1A1816] transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 border-b border-[#E2DCD0] text-xs font-medium">
          <button
            type="button"
            onClick={() => { setTab('login'); setError(''); }}
            className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'login'
                ? 'border-[#8B1E2E] text-[#8B1E2E] bg-[#F8EEF0]/40'
                : 'border-transparent text-[#635B52] hover:text-[#1A1816]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" /> Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => { setTab('register'); setError(''); }}
            className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'register'
                ? 'border-[#8B1E2E] text-[#8B1E2E] bg-[#F8EEF0]/40'
                : 'border-transparent text-[#635B52] hover:text-[#1A1816]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" /> Đăng ký
          </button>
          <button
            type="button"
            onClick={() => { setTab('admin'); setError(''); }}
            className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'admin'
                ? 'border-[#8B1E2E] text-[#8B1E2E] bg-[#F8EEF0]/40'
                : 'border-transparent text-[#635B52] hover:text-[#1A1816]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Quản trị
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 border border-[#8B1E2E]/40 bg-[#FDF5F6] px-3.5 py-2.5 text-xs text-[#6E1623] leading-relaxed">
              {error}
            </div>
          )}

          {tab === 'admin' ? (
            <div className="space-y-4">
              <p className="text-sm text-[#4D4740] leading-relaxed">
                Khu vực Quản trị được bảo vệ tuyệt đối. Chỉ duy nhất địa chỉ Gmail được chỉ định mới có quyền đăng nhập để quay chỉ số, duyệt hồ sơ, kiểm duyệt thuỷ quân, đăng thông báo, tạo nhiệm vụ và quản lý thuế/lương.
              </p>
              <div className="bg-[#F7F5F0] border border-[#E2DCD0] px-4 py-3 text-xs text-[#4D4740]">
                <span className="text-[#70685E]">Quyền hạn: </span>
                <span className="font-mono font-medium text-[#1A1816]">Quản trị viên duy nhất</span>
              </div>
              <button
                type="button"
                onClick={handleAdminGoogleSignIn}
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#8B1E2E] hover:bg-[#6E1623] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {loading ? 'Đang xác thực...' : 'Đăng nhập Quản trị bằng Gmail'}
              </button>
            </div>
          ) : (
            <form onSubmit={handlePlayerSubmit} className="space-y-4">
              <p className="text-xs text-[#70685E] leading-relaxed">
                Người chơi chỉ cần đăng ký và đăng nhập bằng <strong>tên đăng nhập &amp; mật khẩu</strong>, không cần liên kết Gmail hay mạng xã hội cá nhân.
              </p>
              <div>
                <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                  Tên đăng nhập
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ví dụ: linh_anh_oc"
                  required
                  minLength={3}
                  maxLength={32}
                  autoComplete="username"
                  className="w-full border border-[#CEC6B6] bg-white px-3.5 py-2.5 text-sm text-[#1A1816] focus:border-[#8B1E2E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                  Mật khẩu
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  required
                  minLength={6}
                  maxLength={128}
                  autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                  className="w-full border border-[#CEC6B6] bg-white px-3.5 py-2.5 text-sm text-[#1A1816] focus:border-[#8B1E2E] focus:outline-none"
                />
              </div>
              {tab === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                    Xác nhận mật khẩu
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu"
                    required
                    minLength={6}
                    maxLength={128}
                    autoComplete="new-password"
                    className="w-full border border-[#CEC6B6] bg-white px-3.5 py-2.5 text-sm text-[#1A1816] focus:border-[#8B1E2E] focus:outline-none"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#1A1816] hover:bg-[#332E29] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {loading
                  ? 'Đang xử lý...'
                  : tab === 'register'
                  ? 'Tạo tài khoản người chơi'
                  : 'Đăng nhập tài khoản'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
