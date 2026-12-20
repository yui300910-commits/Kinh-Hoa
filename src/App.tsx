import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Bell,
  BookOpen,
  CloudUpload,
  Dices,
  FileText,
  Home,
  Landmark,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Radio,
  ShieldCheck,
  Target,
  Waves,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  type AdminPlayerSummary,
  type AnnouncementItem,
  type AppOverviewStats,
  type AuthSession,
  type ConfessionPost,
  type DossierRecord,
  type MissionItem,
  type ProductItem,
  type SocialPost,
  type SocialProfile,
  type StatRequest,
  type TaxSalaryRecord,
  type ThuyQuanPackage,
  type ThuyQuanRequest,
} from './shared/types';
import { apiRequest, formatCurrency, formatDateTime, setAuthToken } from './lib/api';
import {
  auth,
  backupAdminSnapshotToFirestore,
  signOutFirebase,
  testConnection,
} from './lib/firebase';
import { AuthModal } from './components/AuthModal';
import { AvatarCircle, Toast } from './components/UiPrimitives';
import { OverviewPage } from './pages/OverviewPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { ArtistStatsPage } from './pages/ArtistStatsPage';
import { DossiersPage } from './pages/DossiersPage';
import { MissionsPage } from './pages/MissionsPage';
import { SocialPage } from './pages/SocialPage';
import { ConfessionsPage } from './pages/ConfessionsPage';
import { ThuyQuanPage } from './pages/ThuyQuanPage';
import { ProductsPage } from './pages/ProductsPage';
import { TaxSalaryPage } from './pages/TaxSalaryPage';

type PageId =
  | 'overview'
  | 'announcements'
  | 'stats'
  | 'dossiers'
  | 'products'
  | 'missions'
  | 'social'
  | 'confessions'
  | 'thuyquan'
  | 'taxes';

const PAGE_LABELS: Record<PageId, string> = {
  overview: 'Tổng quan',
  announcements: 'Thông báo',
  stats: 'Random chỉ số nghệ sĩ',
  dossiers: 'Văn khố & Báo danh',
  products: 'Sản phẩm & Ấn phẩm',
  missions: 'Nhiệm vụ',
  social: 'Mạng xã hội OC',
  confessions: 'Confession ẩn danh',
  thuyquan: 'Thuê thuỷ quân',
  taxes: 'Thuế & Nhận lương',
};

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F5F0] p-6">
          <div className="max-w-md bg-white border border-[#E2DCD0] p-8 text-center space-y-4">
            <h1 className="font-serif text-2xl font-semibold text-[#1A1816]">
              Đã xảy ra gián đoạn hiển thị
            </h1>
            <p className="text-sm text-[#635B52]">
              Vui lòng tải lại trang để tiếp tục truy cập Kinh Hoa Văn Khố.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2 bg-[#8B1E2E] text-white text-sm font-medium cursor-pointer"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppContent() {
  const [page, setPage] = useState<PageId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const [session, setSession] = useState<AuthSession>({ role: 'guest' });
  const [loadingData, setLoadingData] = useState(true);
  const [backingUp, setBackingUp] = useState(false);

  // Domain Data (100% empty initially)
  const [stats, setStats] = useState<AppOverviewStats | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [statRequests, setStatRequests] = useState<StatRequest[]>([]);
  const [dossiers, setDossiers] = useState<DossierRecord[]>([]);
  const [missions, setMissions] = useState<MissionItem[]>([]);
  const [socialPosts, setSocialPosts] = useState<SocialPost[]>([]);
  const [socialProfiles, setSocialProfiles] = useState<SocialProfile[]>([]);
  const [confessions, setConfessions] = useState<ConfessionPost[]>([]);
  const [thuyQuanPackages, setThuyQuanPackages] = useState<ThuyQuanPackage[]>([]);
  const [thuyQuanOrders, setThuyQuanOrders] = useState<ThuyQuanRequest[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [taxRecords, setTaxRecords] = useState<TaxSalaryRecord[]>([]);
  const [adminPlayers, setAdminPlayers] = useState<AdminPlayerSummary[]>([]);

  // Prefill state when clicking "Thuê thuỷ quân" from MXH or Confession
  const [thuyQuanPrefill, setThuyQuanPrefill] = useState<{
    targetType: 'social' | 'confession' | 'other';
    targetId?: string;
    targetLabel: string;
  } | null>(null);

  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
  }, []);

  const refreshAll = useCallback(async (activeRole?: AuthSession['role']) => {
    const effectiveRole = activeRole ?? session.role;
    try {
      const [
        ovRes,
        annRes,
        statRes,
        dosRes,
        misRes,
        socRes,
        socPrfRes,
        cfsRes,
        prdRes,
      ] = await Promise.all([
        apiRequest<{ stats: AppOverviewStats; thuyQuanPackages: ThuyQuanPackage[] }>('/api/overview'),
        apiRequest<{ items: AnnouncementItem[] }>('/api/announcements'),
        apiRequest<{ items: StatRequest[] }>('/api/stat-requests'),
        apiRequest<{ items: DossierRecord[] }>('/api/dossiers'),
        apiRequest<{ items: MissionItem[] }>('/api/missions'),
        apiRequest<{ items: SocialPost[] }>('/api/social'),
        apiRequest<{ items: SocialProfile[] }>('/api/social/profiles'),
        apiRequest<{ items: ConfessionPost[] }>('/api/confessions'),
        apiRequest<{ items: ProductItem[] }>('/api/products'),
      ]);

      setStats(ovRes.stats);
      setThuyQuanPackages(ovRes.thuyQuanPackages);
      setAnnouncements(annRes.items);
      setStatRequests(statRes.items);
      setDossiers(dosRes.items);
      setMissions(misRes.items);
      setSocialPosts(socRes.items);
      setSocialProfiles(socPrfRes.items);
      setConfessions(cfsRes.items);
      setProducts(prdRes.items);

      if (effectiveRole === 'player' || effectiveRole === 'admin') {
        const [meRes, tqRes] = await Promise.all([
          apiRequest<AuthSession>('/api/auth/me'),
          apiRequest<{ items: ThuyQuanRequest[] }>('/api/thuy-quan'),
        ]);
        if (meRes.role === 'player' && meRes.player) {
          setSession((prev) => ({ ...prev, role: 'player', player: meRes.player }));
        }
        setThuyQuanOrders(tqRes.items);
      } else {
        setThuyQuanOrders([]);
      }

      if (effectiveRole === 'admin') {
        const taxRes = await apiRequest<{
          records: TaxSalaryRecord[];
          players: AdminPlayerSummary[];
        }>('/api/taxes');
        setTaxRecords(taxRes.records);
        setAdminPlayers(taxRes.players);
      } else {
        setTaxRecords([]);
        setAdminPlayers([]);
      }
    } catch (err) {
      console.error('Lỗi đồng bộ dữ liệu:', err);
    } finally {
      setLoadingData(false);
    }
  }, [session.role]);

  // Startup Firebase connection test & check existing admin Google login session
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && user.emailVerified) {
        try {
          const idToken = await user.getIdToken();
          const verified = await apiRequest<{ role: 'admin'; email: string }>(
            '/api/auth/verify-admin',
            {
              method: 'POST',
              headers: { Authorization: `Bearer ${idToken}` },
            },
          );
          setAuthToken(idToken);
          setSession({ role: 'admin', token: idToken, email: verified.email });
          await refreshAll('admin');
          return;
        } catch {
          // Fall through to guest
        }
      }
      await refreshAll();
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAuthenticated = async (next: AuthSession) => {
    setSession(next);
    await refreshAll(next.role);
  };

  const handleLogout = async () => {
    setAuthToken(null);
    if (session.role === 'admin') {
      await signOutFirebase().catch(() => {});
    }
    setSession({ role: 'guest' });
    setThuyQuanOrders([]);
    setTaxRecords([]);
    setAdminPlayers([]);
    setNotifOpen(false);
    if (page === 'taxes') setPage('overview');
    await refreshAll('guest');
    notify('Đã đăng xuất tài khoản.', 'info');
  };

  const handleMarkNotificationsRead = async () => {
    if (session.role !== 'player') return;
    try {
      await apiRequest('/api/notifications/read-all', { method: 'POST' });
      await refreshAll('player');
    } catch {
      // Non-blocking
    }
  };

  const handleCloudBackup = async () => {
    if (session.role !== 'admin') return;
    setBackingUp(true);
    try {
      await backupAdminSnapshotToFirestore({
        announcementsCount: announcements.length,
        dossiersCount: dossiers.length,
        statRequestsCount: statRequests.length,
        missionsCount: missions.length,
        thuyQuanCount: thuyQuanOrders.length,
        productsCount: products.length,
        taxRecordsCount: taxRecords.length,
        summaryNote: `Sao lưu lúc ${new Date().toLocaleString('vi-VN')}`,
      });
      notify('Đã sao lưu bản tóm tắt quản trị lên Firestore.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể sao lưu Firestore.', 'error');
    } finally {
      setBackingUp(false);
    }
  };

  const navigate = (nextPage: PageId) => {
    setPage(nextPage);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHireThuyQuan = (target: {
    targetType: 'social' | 'confession';
    targetId: string;
    targetLabel: string;
  }) => {
    setThuyQuanPrefill(target);
    navigate('thuyquan');
    notify('Đã điền sẵn mục tiêu vào biểu mẫu Thuê thuỷ quân.', 'info');
  };

  const navGroups: Array<{
    heading: string;
    items: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; badge?: number }>;
  }> = [
    {
      heading: 'Văn khố',
      items: [
        { id: 'overview', label: 'Tổng quan', icon: Home },
        { id: 'announcements', label: 'Thông báo', icon: Megaphone },
        { id: 'dossiers', label: 'Văn khố & Báo danh', icon: FileText, badge: session.role === 'admin' ? stats?.pendingDossiers : undefined },
        { id: 'products', label: 'Sản phẩm & Ấn phẩm', icon: BookOpen },
      ],
    },
    {
      heading: 'Chỉ số & Nghiệp vụ',
      items: [
        { id: 'stats', label: 'Random chỉ số', icon: Dices, badge: session.role === 'admin' ? stats?.pendingStatRequests : undefined },
        { id: 'missions', label: 'Nhiệm vụ', icon: Target },
        { id: 'thuyquan', label: 'Thuê thuỷ quân', icon: Waves, badge: session.role === 'admin' ? stats?.pendingThuyQuan : undefined },
      ],
    },
    {
      heading: 'Cộng đồng',
      items: [
        { id: 'social', label: 'Mạng xã hội OC', icon: Radio },
        { id: 'confessions', label: 'Confession ẩn danh', icon: MessageSquare },
      ],
    },
  ];

  if (session.role === 'admin') {
    navGroups.push({
      heading: 'Quản trị',
      items: [{ id: 'taxes', label: 'Thuế & Nhận lương', icon: Landmark }],
    });
  }

  const unreadCount = session.player?.unreadCount || 0;

  return (
    <div className="min-h-screen flex bg-[#F7F5F0] text-[#1A1816]">
      {/* Desktop Archival Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[#E2DCD0] bg-white sticky top-0 h-screen">
        <div className="px-6 py-6 border-b border-[#E2DCD0]">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="text-left cursor-pointer group"
          >
            <span className="block font-serif text-[1.45rem] font-semibold tracking-tight text-[#1A1816] group-hover:text-[#8B1E2E] transition-colors leading-none">
              Kinh Hoa
            </span>
            <span className="block text-[11px] tracking-[0.18em] uppercase text-[#856333] mt-1.5">
              Văn Khố Nghệ Giới
            </span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Điều hướng chính">
          {navGroups.map((group) => (
            <div key={group.heading} className="space-y-1">
              <p className="px-3 text-[11px] tracking-[0.12em] uppercase text-[#8A8176] mb-2">
                {group.heading}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F8EEF0] text-[#8B1E2E] font-medium'
                        : 'text-[#4D4740] hover:bg-[#F7F5F0] hover:text-[#1A1816]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2 : 1.5} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="font-mono text-xs tabular-nums text-[#8B1E2E] font-semibold">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-[#E2DCD0] bg-[#FBF9F5] space-y-3">
          {session.role === 'admin' ? (
            <>
              <div className="flex items-center gap-2 text-xs text-[#8B1E2E] font-medium">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="truncate">Quản trị viên</span>
              </div>
              <button
                type="button"
                onClick={handleCloudBackup}
                disabled={backingUp}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 border border-[#CEC6B6] bg-white hover:border-[#1A1816] text-xs font-medium text-[#1A1816] cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                {backingUp ? 'Đang sao lưu...' : 'Sao lưu Firestore'}
              </button>
            </>
          ) : session.role === 'player' && session.player ? (
            <div className="flex items-center gap-3">
              <AvatarCircle
                src={
                  session.player.socialProfiles?.[0]?.avatarUrl ||
                  session.player.approvedDossiers?.[0]?.avatarUrl
                }
                name={
                  session.player.socialProfiles?.[0]?.displayName ||
                  session.player.username
                }
                size="sm"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="font-mono text-xs font-medium text-[#1A1816] truncate">
                  {session.player.socialProfiles?.[0]?.displayName || session.player.username}
                </p>
                <p className="font-mono text-xs tabular-nums text-[#8B1E2E] font-medium">
                  {formatCurrency(session.player.balance)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#70685E] leading-relaxed">
              Khách vãng lai · Có thể xem văn khố &amp; gửi confession ẩn danh.
            </p>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1A1816]/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white border-r border-[#E2DCD0] flex flex-col h-full">
            <div className="px-5 py-4 border-b border-[#E2DCD0] flex items-center justify-between">
              <span className="font-serif text-xl font-semibold text-[#1A1816]">Kinh Hoa</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-[#70685E]"
                aria-label="Đóng menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {navGroups.map((group) => (
                <div key={group.heading} className="space-y-1">
                  <p className="px-3 text-[11px] tracking-[0.12em] uppercase text-[#8A8176]">
                    {group.heading}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = page === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm ${
                          active
                            ? 'bg-[#F8EEF0] text-[#8B1E2E] font-medium'
                            : 'text-[#4D4740]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                          {item.label}
                        </span>
                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span className="font-mono text-xs text-[#8B1E2E]">{item.badge}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Single-Line Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-[#E2DCD0] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#4D4740] hover:text-[#1A1816]"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#70685E] hidden sm:inline whitespace-nowrap">Văn khố</span>
              <span className="text-[#CEC6B6] hidden sm:inline">/</span>
              <span className="font-medium text-[#1A1816] truncate whitespace-nowrap">
                {PAGE_LABELS[page]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {session.role === 'player' && session.player && (
              <button
                type="button"
                onClick={() => navigate('social')}
                className="hidden sm:inline-flex items-center gap-2 pr-1 cursor-pointer"
                title="Mạng xã hội OC"
              >
                <AvatarCircle
                  src={
                    session.player.socialProfiles?.[0]?.avatarUrl ||
                    session.player.approvedDossiers?.[0]?.avatarUrl
                  }
                  name={
                    session.player.socialProfiles?.[0]?.displayName ||
                    session.player.username
                  }
                  size="xs"
                />
              </button>
            )}
            {session.role === 'player' && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    const next = !notifOpen;
                    setNotifOpen(next);
                    if (next && unreadCount > 0) handleMarkNotificationsRead();
                  }}
                  className="p-2 text-[#4D4740] hover:text-[#1A1816] relative cursor-pointer"
                  aria-label="Thông báo cá nhân"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 font-mono text-[10px] leading-none bg-[#8B1E2E] text-white px-1 py-0.5">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white border border-[#E2DCD0] shadow-sm z-40">
                    <div className="px-4 py-3 border-b border-[#E2DCD0] flex items-center justify-between">
                      <span className="text-xs font-medium text-[#1A1816]">Thông báo riêng tư</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-[#70685E] cursor-pointer"
                      >
                        Đóng
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#EFEBE3]">
                      {(session.player?.notifications || []).length === 0 ? (
                        <p className="p-4 text-xs text-[#70685E]">Chưa có thông báo mới.</p>
                      ) : (
                        session.player?.notifications.map((n) => (
                          <div key={n.id} className="p-3.5 space-y-1">
                            <p className="text-xs font-medium text-[#1A1816]">{n.title}</p>
                            <p className="text-xs text-[#554E46] leading-relaxed">{n.message}</p>
                            <p className="text-[11px] font-mono text-[#8A8176]">
                              {formatDateTime(n.createdAt)}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {session.role === 'guest' ? (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 bg-[#1A1816] hover:bg-[#332E29] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Đăng nhập
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#CEC6B6] hover:border-[#8B1E2E] hover:text-[#8B1E2E] text-xs font-medium text-[#1A1816] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Đăng xuất
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
          {loadingData ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-10 bg-[#EAE4D9] w-1/3" />
              <div className="h-64 bg-[#EAE4D9] w-full" />
              <div className="grid grid-cols-3 gap-4">
                <div className="h-28 bg-[#EAE4D9]" />
                <div className="h-28 bg-[#EAE4D9]" />
                <div className="h-28 bg-[#EAE4D9]" />
              </div>
            </div>
          ) : (
            <>
              {page === 'overview' && (
                <OverviewPage
                  stats={stats}
                  announcements={announcements}
                  session={session}
                  onNavigate={(p) => navigate(p as PageId)}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              )}
              {page === 'announcements' && (
                <AnnouncementsPage
                  items={announcements}
                  session={session}
                  onRefresh={() => refreshAll()}
                  notify={notify}
                />
              )}
              {page === 'stats' && (
                <ArtistStatsPage
                  items={statRequests}
                  session={session}
                  onRefresh={() => refreshAll()}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  onNavigateDossiers={() => navigate('dossiers')}
                  notify={notify}
                />
              )}
              {page === 'dossiers' && (
                <DossiersPage
                  dossiers={dossiers}
                  statRequests={statRequests}
                  session={session}
                  onRefresh={() => refreshAll()}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  onNavigateStats={() => navigate('stats')}
                  notify={notify}
                />
              )}
              {page === 'missions' && (
                <MissionsPage
                  items={missions}
                  session={session}
                  onRefresh={() => refreshAll()}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  notify={notify}
                />
              )}
              {page === 'social' && (
                <SocialPage
                  items={socialPosts}
                  profiles={socialProfiles}
                  session={session}
                  onRefresh={() => refreshAll()}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  onHireThuyQuan={handleHireThuyQuan}
                  notify={notify}
                />
              )}
              {page === 'confessions' && (
                <ConfessionsPage
                  items={confessions}
                  session={session}
                  onRefresh={() => refreshAll()}
                  onHireThuyQuan={handleHireThuyQuan}
                  notify={notify}
                />
              )}
              {page === 'thuyquan' && (
                <ThuyQuanPage
                  packages={thuyQuanPackages}
                  orders={thuyQuanOrders}
                  session={session}
                  prefillTarget={thuyQuanPrefill}
                  onClearPrefill={() => setThuyQuanPrefill(null)}
                  onRefresh={() => refreshAll()}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  notify={notify}
                />
              )}
              {page === 'products' && (
                <ProductsPage
                  items={products}
                  session={session}
                  onRefresh={() => refreshAll()}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  notify={notify}
                />
              )}
              {page === 'taxes' && (
                <TaxSalaryPage
                  session={session}
                  players={adminPlayers}
                  records={taxRecords}
                  onRefresh={() => refreshAll()}
                  notify={notify}
                />
              )}
            </>
          )}
        </main>

        <footer className="border-t border-[#E2DCD0] py-6 px-4 sm:px-8 text-xs text-[#70685E]">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>Kinh Hoa Văn Khố · Lưu trữ hồ sơ &amp; mạng lưới nghệ giới</span>
            <span>Quyền riêng tư &amp; kiểm duyệt nội bộ</span>
          </div>
        </footer>
      </div>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
        notify={notify}
      />

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
