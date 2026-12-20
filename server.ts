import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { initializeApp as initializeAdminApp, getApps } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { fileURLToPath } from 'url';
import {
  ADMIN_EMAIL,
  ARTIST_RANK_TIERS,
  DEFAULT_THUY_QUAN_PACKAGES,
  PRODUCT_CATEGORIES,
  type AdminPlayerSummary,
  type AnnouncementItem,
  type AppOverviewStats,
  type ArtistRankId,
  type ConfessionPost,
  type DossierRecord,
  type DossierType,
  type MissionCategory,
  type MissionItem,
  type PlayerNotification,
  type ProductCategory,
  type ProductItem,
  type SocialPost,
  type SocialProfile,
  type StatRequest,
  type TaxSalaryRecord,
  type ThuyQuanPackage,
  type ThuyQuanPackageId,
  type ThuyQuanRequest,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    firebaseProjectId = String(raw.projectId || '');
  } catch {
    firebaseProjectId = '';
  }
}

if (getApps().length === 0) {
  initializeAdminApp(firebaseProjectId ? { projectId: firebaseProjectId } : undefined);
}

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredPlayer {
  id: string;
  username: string;
  usernameLower: string;
  salt: string;
  passwordHash: string;
  balance: number;
  createdAt: string;
}

interface StoredSocialPost extends Omit<SocialPost, 'likedByMe'> {
  ownerPlayerId: string;
  likedByIds: string[];
}

interface StoredStore {
  players: StoredPlayer[];
  notifications: PlayerNotification[];
  announcements: AnnouncementItem[];
  statRequests: StatRequest[];
  dossiers: DossierRecord[];
  socialProfiles: SocialProfile[];
  missions: MissionItem[];
  socialPosts: StoredSocialPost[];
  confessions: ConfessionPost[];
  thuyQuanPackages: ThuyQuanPackage[];
  thuyQuanRequests: ThuyQuanRequest[];
  products: ProductItem[];
  taxRecords: TaxSalaryRecord[];
}

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'showbiz_store.json');

function createEmptyStore(): StoredStore {
  return {
    players: [],
    notifications: [],
    announcements: [],
    statRequests: [],
    dossiers: [],
    socialProfiles: [],
    missions: [],
    socialPosts: [],
    confessions: [],
    thuyQuanPackages: DEFAULT_THUY_QUAN_PACKAGES.map((p) => ({ ...p })),
    thuyQuanRequests: [],
    products: [],
    taxRecords: [],
  };
}

function loadStore(): StoredStore {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createEmptyStore();
      saveStore(initial);
      return initial;
    }
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8'));
    return {
      ...createEmptyStore(),
      ...parsed,
      thuyQuanPackages:
        Array.isArray(parsed.thuyQuanPackages) && parsed.thuyQuanPackages.length > 0
          ? parsed.thuyQuanPackages
          : DEFAULT_THUY_QUAN_PACKAGES.map((p) => ({ ...p })),
    };
  } catch {
    return createEmptyStore();
  }
}

function saveStore(nextStore: StoredStore): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(nextStore, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

const store = loadStore();

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signPlayerToken(playerId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: playerId,
      typ: 'player',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `khp.${payload}.${sig}`;
}

function verifyPlayerToken(token: string): string | null {
  if (!token.startsWith('khp.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (decoded.typ !== 'player' || typeof decoded.sub !== 'string') return null;
    if (typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded.sub;
  } catch {
    return null;
  }
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('data:image/')) {
    if (trimmed.length > 450_000) return undefined;
    if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
      return trimmed;
    }
    return undefined;
  }
  const capped = trimmed.slice(0, 500);
  if (capped.startsWith('/src/assets/') || capped.startsWith('/assets/')) return capped;
  try {
    const parsed = new URL(capped);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return undefined;
  } catch {
    return undefined;
  }
}

function getDossierDisplayName(d: DossierRecord): string {
  if (d.type === 'artist') return d.stageName || d.realName || 'Nghệ sĩ';
  if (d.type === 'company') return d.businessName || 'Doanh nghiệp';
  return d.fullName || 'Nhân sự';
}

function getDossierRoleLabel(d: DossierRecord): string {
  if (d.type === 'artist') {
    const parts = [d.rankLabel || 'Nghệ sĩ'];
    if (d.companyName) parts.push(d.companyName);
    return parts.join(' · ');
  }
  if (d.type === 'company') return d.businessModel || 'Doanh nghiệp';
  return d.profession || 'Nghề nghiệp khác';
}

function pushNotification(playerId: string, title: string, message: string) {
  store.notifications.unshift({
    id: makeId('ntf'),
    playerId,
    title: cleanText(title, 120),
    message: cleanText(message, 500),
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (store.notifications.length > 500) store.notifications = store.notifications.slice(0, 500);
}

interface AuthContext {
  role: 'guest' | 'player' | 'admin';
  adminEmail?: string;
  player?: StoredPlayer;
}

declare global {
  namespace Express {
    interface Request {
      authCtx: AuthContext;
    }
  }
}

async function resolveAuthMiddleware(req: Request, _res: Response, next: NextFunction) {
  req.authCtx = { role: 'guest' };
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return next();
  const token = authHeader.slice(7).trim();
  if (!token) return next();

  if (token.startsWith('khp.')) {
    const playerId = verifyPlayerToken(token);
    if (playerId) {
      const player = store.players.find((p) => p.id === playerId);
      if (player) req.authCtx = { role: 'player', player };
    }
    return next();
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    if (
      decoded.email &&
      decoded.email.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
      decoded.email_verified === true
    ) {
      req.authCtx = { role: 'admin', adminEmail: decoded.email.toLowerCase() };
    }
  } catch {
    // invalid token
  }
  return next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.authCtx.role !== 'admin') {
    res.status(403).json({ error: `Chức năng này chỉ dành riêng cho Quản trị viên (${ADMIN_EMAIL}).` });
    return;
  }
  next();
}

function requirePlayerOrAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.authCtx.role === 'guest') {
    res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản để thực hiện thao tác này.' });
    return;
  }
  next();
}

function sanitizeDossierForPublic(d: DossierRecord): DossierRecord {
  return { ...d, ownerPlayerId: '' };
}

function buildPlayerSummary(player: StoredPlayer) {
  const notifications = store.notifications.filter((n) => n.playerId === player.id).slice(0, 40);
  const approvedDossiers = store.dossiers
    .filter((d) => d.ownerPlayerId === player.id && d.status === 'approved')
    .map(sanitizeDossierForPublic);
  const socialProfiles = store.socialProfiles
    .filter((sp) => sp.ownerPlayerId === player.id)
    .map((sp) => ({
      ...sp,
      postCount: store.socialPosts.filter((p) => p.socialProfileId === sp.id).length,
    }));
  return {
    id: player.id,
    username: player.username,
    balance: player.balance,
    createdAt: player.createdAt,
    notifications,
    unreadCount: notifications.filter((n) => !n.read).length,
    approvedDossiers,
    socialProfiles,
  };
}

function sanitizeSocialPost(p: StoredSocialPost, currentActorId?: string): SocialPost {
  const { ownerPlayerId: _hidden, likedByIds, ...rest } = p;
  return {
    ...rest,
    likes: likedByIds.length,
    likedByMe: currentActorId ? likedByIds.includes(currentActorId) : false,
  };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));
app.use('/api', resolveAuthMiddleware);

app.get('/api/overview', (req: Request, res: Response) => {
  const isAdmin = req.authCtx.role === 'admin';
  const stats: AppOverviewStats = {
    announcementsCount: store.announcements.length,
    approvedArtists: store.dossiers.filter((d) => d.type === 'artist' && d.status === 'approved').length,
    approvedCompanies: store.dossiers.filter((d) => d.type === 'company' && d.status === 'approved').length,
    approvedOthers: store.dossiers.filter((d) => d.type === 'other' && d.status === 'approved').length,
    pendingDossiers: isAdmin ? store.dossiers.filter((d) => d.status === 'pending').length : 0,
    pendingStatRequests: isAdmin ? store.statRequests.filter((s) => s.status === 'pending').length : 0,
    missionsCount: store.missions.length,
    socialPostsCount: store.socialPosts.length,
    socialProfilesCount: store.socialProfiles.length,
    confessionsCount: store.confessions.length,
    productsCount: store.products.length,
    pendingThuyQuan: isAdmin ? store.thuyQuanRequests.filter((r) => r.status === 'pending').length : undefined,
  };
  res.json({ stats, thuyQuanPackages: store.thuyQuanPackages });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const username = cleanText(req.body?.username, 32);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
    res.status(400).json({ error: 'Tên đăng nhập phải từ 3–32 ký tự (chỉ gồm chữ cái không dấu, số, _, ., -).' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Mật khẩu phải từ 6 đến 128 ký tự.' });
    return;
  }
  const usernameLower = username.toLowerCase();
  if (store.players.some((p) => p.usernameLower === usernameLower)) {
    res.status(409).json({ error: 'Tên đăng nhập đã tồn tại. Vui lòng chọn tên khác.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const player: StoredPlayer = {
    id: makeId('plr'),
    username,
    usernameLower,
    salt,
    passwordHash: hashPassword(password, salt),
    balance: 0,
    createdAt: new Date().toISOString(),
  };
  store.players.push(player);
  saveStore(store);
  res.status(201).json({ role: 'player', token: signPlayerToken(player.id), player: buildPlayerSummary(player) });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const username = cleanText(req.body?.username, 32);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const player = store.players.find((p) => p.usernameLower === username.toLowerCase());
  if (!player || !verifyPassword(password, player.salt, player.passwordHash)) {
    res.status(401).json({ error: 'Sai tên đăng nhập hoặc mật khẩu.' });
    return;
  }
  res.json({ role: 'player', token: signPlayerToken(player.id), player: buildPlayerSummary(player) });
});

app.post('/api/auth/verify-admin', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  const idToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    res.status(401).json({ error: 'Thiếu mã xác thực Google.' });
    return;
  }
  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken);
    if (!decoded.email || decoded.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase() || decoded.email_verified !== true) {
      res.status(403).json({
        error: `Tài khoản Gmail này không có quyền quản trị. Chỉ duy nhất ${ADMIN_EMAIL} được phép truy cập quyền Quản trị.`,
      });
      return;
    }
    res.json({ role: 'admin', email: decoded.email.toLowerCase() });
  } catch {
    res.status(401).json({ error: 'Xác thực Google không hợp lệ hoặc đã hết hạn.' });
  }
});

app.get('/api/auth/me', (req: Request, res: Response) => {
  if (req.authCtx.role === 'admin') {
    res.json({ role: 'admin', email: req.authCtx.adminEmail });
    return;
  }
  if (req.authCtx.role === 'player' && req.authCtx.player) {
    res.json({ role: 'player', player: buildPlayerSummary(req.authCtx.player) });
    return;
  }
  res.json({ role: 'guest' });
});

app.post('/api/notifications/read-all', requirePlayerOrAdmin, (req: Request, res: Response) => {
  if (req.authCtx.player) {
    for (const n of store.notifications) {
      if (n.playerId === req.authCtx.player.id) n.read = true;
    }
    saveStore(store);
  }
  res.json({ ok: true });
});

app.get('/api/announcements', (_req: Request, res: Response) => {
  const sorted = [...store.announcements].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
  res.json({ items: sorted });
});

app.post('/api/announcements', requireAdmin, (req: Request, res: Response) => {
  const title = cleanText(req.body?.title, 180);
  const content = cleanText(req.body?.content, 4000);
  const allowedCats = ['Quy định', 'Sự kiện', 'Cập nhật', 'Hệ thống', 'Khẩn cấp'];
  const category = allowedCats.includes(req.body?.category) ? req.body.category : 'Cập nhật';
  if (!title || !content) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.' });
    return;
  }
  const now = new Date().toISOString();
  const item: AnnouncementItem = {
    id: makeId('ann'),
    title,
    category,
    content,
    pinned: Boolean(req.body?.pinned),
    createdAt: now,
    updatedAt: now,
  };
  store.announcements.unshift(item);
  saveStore(store);
  res.status(201).json({ item });
});

app.delete('/api/announcements/:id', requireAdmin, (req: Request, res: Response) => {
  const idx = store.announcements.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Không tìm thấy thông báo.' });
    return;
  }
  store.announcements.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/stat-requests', (req: Request, res: Response) => {
  const isAdmin = req.authCtx.role === 'admin';
  const currentPlayerId = req.authCtx.player?.id;
  const items = store.statRequests
    .filter((sr) => isAdmin || sr.status === 'rolled' || (currentPlayerId && sr.ownerPlayerId === currentPlayerId))
    .map((sr) => {
      const owner = store.players.find((p) => p.id === sr.ownerPlayerId);
      return {
        ...sr,
        ownerPlayerId: isAdmin || sr.ownerPlayerId === currentPlayerId ? sr.ownerPlayerId : '',
        ownerLabel: isAdmin ? owner?.username || 'Admin' : undefined,
      };
    });
  res.json({ items });
});

app.post('/api/stat-requests', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const ocName = cleanText(req.body?.ocName, 120);
  const role = cleanText(req.body?.role, 160);
  const managementCompany = cleanText(req.body?.managementCompany, 160) || 'Tự do';
  if (!ocName || !role) {
    res.status(400).json({ error: 'Vui lòng điền Tên OC và Vai trò.' });
    return;
  }
  const item: StatRequest = {
    id: makeId('stat'),
    ownerPlayerId: req.authCtx.role === 'admin' ? 'admin' : req.authCtx.player!.id,
    ocName,
    role,
    managementCompany,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  store.statRequests.unshift(item);
  saveStore(store);
  res.status(201).json({ item });
});

app.post('/api/stat-requests/:id/roll', requireAdmin, (req: Request, res: Response) => {
  const sr = store.statRequests.find((s) => s.id === req.params.id);
  if (!sr) {
    res.status(404).json({ error: 'Không tìm thấy đơn xin cấp chỉ số.' });
    return;
  }
  const tier = ARTIST_RANK_TIERS.find((t) => t.id === (req.body?.rankId as ArtistRankId));
  if (!tier) {
    res.status(400).json({ error: 'Vui lòng chọn cấp bậc nghệ sĩ hợp lệ.' });
    return;
  }
  const stats = {
    talent: crypto.randomInt(tier.min, tier.max + 1),
    beauty: crypto.randomInt(tier.min, tier.max + 1),
    popularity: crypto.randomInt(tier.min, tier.max + 1),
  };
  sr.status = 'rolled';
  sr.rankId = tier.id;
  sr.rankLabel = tier.label;
  sr.stats = stats;
  sr.rolledAt = new Date().toISOString();
  if (sr.linkedDossierId) {
    const d = store.dossiers.find((x) => x.id === sr.linkedDossierId);
    if (d) {
      d.rankLabel = tier.label;
      d.stats = stats;
    }
  }
  if (sr.ownerPlayerId && sr.ownerPlayerId !== 'admin') {
    pushNotification(
      sr.ownerPlayerId,
      'Đã cấp chỉ số nghệ sĩ',
      `OC "${sr.ocName}" đã được quay chỉ số (${tier.label}): Tài năng ${stats.talent} · Nhan sắc ${stats.beauty} · Nhân khí ${stats.popularity}.`,
    );
  }
  saveStore(store);
  res.json({ item: sr });
});

app.delete('/api/stat-requests/:id', requireAdmin, (req: Request, res: Response) => {
  const idx = store.statRequests.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Không tìm thấy đơn chỉ số.' });
    return;
  }
  store.statRequests.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/dossiers', (req: Request, res: Response) => {
  const isAdmin = req.authCtx.role === 'admin';
  const currentPlayerId = req.authCtx.player?.id;
  const items = store.dossiers
    .filter((d) => isAdmin || d.status === 'approved' || (currentPlayerId && d.ownerPlayerId === currentPlayerId))
    .map((d) => (isAdmin || d.ownerPlayerId === currentPlayerId ? d : sanitizeDossierForPublic(d)));
  res.json({ items });
});

app.post('/api/dossiers', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const type = req.body?.type as DossierType;
  if (!['artist', 'company', 'other'].includes(type)) {
    res.status(400).json({ error: 'Loại hồ sơ không hợp lệ.' });
    return;
  }
  const isAdmin = req.authCtx.role === 'admin';
  const ownerPlayerId = isAdmin ? 'admin' : req.authCtx.player!.id;
  const now = new Date().toISOString();

  if (type === 'artist') {
    const statRequestId = cleanText(req.body?.statRequestId, 80);
    const statReq = store.statRequests.find((s) => s.id === statRequestId);
    if (!statReq || statReq.status !== 'rolled' || !statReq.stats) {
      res.status(400).json({ error: 'Bắt buộc phải có kết quả Random Chỉ Số Nghệ Sĩ trước khi nộp hồ sơ báo danh.' });
      return;
    }
    if (!isAdmin && statReq.ownerPlayerId !== ownerPlayerId) {
      res.status(403).json({ error: 'Bạn chỉ được sử dụng phiếu chỉ số thuộc tài khoản của mình.' });
      return;
    }
    if (statReq.linkedDossierId) {
      res.status(409).json({ error: 'Phiếu chỉ số này đã được liên kết với một hồ sơ nghệ sĩ khác.' });
      return;
    }
    const stageName = cleanText(req.body?.stageName, 120);
    const genderAge = cleanText(req.body?.genderAge, 100);
    const debutDate = cleanText(req.body?.debutDate, 80);
    const scriptSummary = cleanText(req.body?.scriptSummary, 2500);
    if (!stageName || !genderAge || !debutDate || !scriptSummary) {
      res.status(400).json({ error: 'Vui lòng điền đủ thông tin bắt buộc.' });
      return;
    }
    if (!req.body?.avatarOriginConfirm) {
      res.status(400).json({ error: 'Vui lòng xác nhận hình ảnh đại diện là nghệ sĩ Trung Quốc hoặc Hàn Quốc.' });
      return;
    }
    const dossier: DossierRecord = {
      id: makeId('dos'),
      type: 'artist',
      ownerPlayerId,
      status: isAdmin ? 'approved' : 'pending',
      createdAt: now,
      updatedAt: now,
      realName: cleanText(req.body?.realName, 120),
      stageName,
      genderAge,
      debutDate,
      companyName: cleanText(req.body?.companyName, 140),
      scriptSummary,
      achievements: cleanText(req.body?.achievements, 1000),
      avatarUrl: cleanUrl(req.body?.avatarUrl),
      avatarOriginConfirm: true,
      statRequestId: statReq.id,
      rankLabel: statReq.rankLabel,
      stats: { ...statReq.stats },
      comments: [],
    };
    statReq.linkedDossierId = dossier.id;
    store.dossiers.unshift(dossier);
    saveStore(store);
    res.status(201).json({ item: dossier });
    return;
  }

  if (type === 'company') {
    const businessName = cleanText(req.body?.businessName, 160);
    const businessModel = cleanText(req.body?.businessModel, 160);
    const ownerDirector = cleanText(req.body?.ownerDirector, 120);
    const districtAddress = cleanText(req.body?.districtAddress, 180);
    const visionMission = cleanText(req.body?.visionMission, 1500);
    if (!businessName || !businessModel || !ownerDirector || !districtAddress || !visionMission) {
      res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin hồ sơ doanh nghiệp.' });
      return;
    }
    const dossier: DossierRecord = {
      id: makeId('dos'),
      type: 'company',
      ownerPlayerId,
      status: isAdmin ? 'approved' : 'pending',
      createdAt: now,
      updatedAt: now,
      businessName,
      businessModel,
      ownerDirector,
      districtAddress,
      initialScale: ['Nhỏ', 'Trung', 'Lớn'].includes(req.body?.initialScale) ? req.body.initialScale : 'Nhỏ',
      visionMission,
      avatarUrl: cleanUrl(req.body?.avatarUrl),
      comments: [],
    };
    store.dossiers.unshift(dossier);
    saveStore(store);
    res.status(201).json({ item: dossier });
    return;
  }

  const fullName = cleanText(req.body?.fullName, 120);
  const age = cleanText(req.body?.age, 40);
  const gender = cleanText(req.body?.gender, 40);
  const profession = cleanText(req.body?.profession, 140);
  const scriptSummary = cleanText(req.body?.scriptSummary, 2500);
  if (!fullName || !age || !gender || !profession || !scriptSummary) {
    res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin hồ sơ nghề nghiệp khác.' });
    return;
  }
  const dossier: DossierRecord = {
    id: makeId('dos'),
    type: 'other',
    ownerPlayerId,
    status: isAdmin ? 'approved' : 'pending',
    createdAt: now,
    updatedAt: now,
    fullName,
    age,
    gender,
    profession,
    companyName: cleanText(req.body?.companyName, 140),
    scriptSummary,
    avatarUrl: cleanUrl(req.body?.avatarUrl),
    comments: [],
  };
  store.dossiers.unshift(dossier);
  saveStore(store);
  res.status(201).json({ item: dossier });
});

app.post('/api/dossiers/:id/review', requireAdmin, (req: Request, res: Response) => {
  const d = store.dossiers.find((x) => x.id === req.params.id);
  if (!d) {
    res.status(404).json({ error: 'Không tìm thấy hồ sơ.' });
    return;
  }
  const decision = req.body?.decision === 'approved' ? 'approved' : 'rejected';
  const reason = cleanText(req.body?.reason, 400);
  d.status = decision;
  d.rejectionReason = decision === 'rejected' ? reason : undefined;
  d.updatedAt = new Date().toISOString();
  if (d.ownerPlayerId && d.ownerPlayerId !== 'admin') {
    pushNotification(
      d.ownerPlayerId,
      decision === 'approved' ? 'Hồ sơ báo danh đã được duyệt' : 'Hồ sơ báo danh bị từ chối',
      decision === 'approved'
        ? `Hồ sơ "${getDossierDisplayName(d)}" đã được xác nhận.`
        : `Hồ sơ "${getDossierDisplayName(d)}" bị từ chối.${reason ? ` Lý do: ${reason}` : ''}`,
    );
  }
  saveStore(store);
  res.json({ item: d });
});

app.post('/api/dossiers/:id/comments', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const d = store.dossiers.find((x) => x.id === req.params.id);
  if (!d) {
    res.status(404).json({ error: 'Không tìm thấy hồ sơ.' });
    return;
  }
  const content = cleanText(req.body?.content, 1200);
  if (!content) {
    res.status(400).json({ error: 'Vui lòng nhập nội dung bình luận.' });
    return;
  }
  const isAdmin = req.authCtx.role === 'admin';
  let authorOcName = 'Ban Quản Trị';
  let authorRole = 'Quản trị viên';
  let authorDossierId: string | undefined;
  let authorAvatarUrl: string | undefined;
  if (!isAdmin) {
    const chosen = store.dossiers.find(
      (x) => x.id === cleanText(req.body?.authorDossierId, 80) && x.ownerPlayerId === req.authCtx.player!.id,
    );
    if (chosen) {
      authorOcName = getDossierDisplayName(chosen);
      authorRole = getDossierRoleLabel(chosen);
      authorDossierId = chosen.id;
      authorAvatarUrl = chosen.avatarUrl;
    } else {
      authorOcName = cleanText(req.body?.ocName, 100) || 'Thành viên báo danh';
      authorRole = 'Chờ xác nhận hồ sơ';
      const fallbackSocial = store.socialProfiles.find((sp) => sp.ownerPlayerId === req.authCtx.player!.id);
      authorAvatarUrl = fallbackSocial?.avatarUrl;
    }
  }
  d.comments.push({
    id: makeId('dcmt'),
    authorOcName,
    authorRole,
    authorDossierId,
    authorAvatarUrl,
    content,
    isAdmin,
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  res.status(201).json({ item: sanitizeDossierForPublic(d) });
});

app.delete('/api/dossiers/:id', requireAdmin, (req: Request, res: Response) => {
  const idx = store.dossiers.findIndex((x) => x.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Không tìm thấy hồ sơ.' });
    return;
  }
  const [removed] = store.dossiers.splice(idx, 1);
  if (removed.statRequestId) {
    const sr = store.statRequests.find((s) => s.id === removed.statRequestId);
    if (sr) sr.linkedDossierId = undefined;
  }
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/missions', (_req: Request, res: Response) => {
  res.json({ items: store.missions });
});

app.post('/api/missions', requireAdmin, (req: Request, res: Response) => {
  const title = cleanText(req.body?.title, 180);
  const description = cleanText(req.body?.description, 3000);
  const rewardText = cleanText(req.body?.rewardText, 240);
  const allowed: MissionCategory[] = ['Cá nhân', 'Doanh nghiệp', 'Nghệ sĩ', 'Sự kiện', 'Khác'];
  const category: MissionCategory = allowed.includes(req.body?.category) ? req.body.category : 'Cá nhân';
  if (!title || !description || !rewardText) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ thông tin nhiệm vụ.' });
    return;
  }
  const item: MissionItem = {
    id: makeId('mis'),
    title,
    category,
    description,
    rewardText,
    deadline: cleanText(req.body?.deadline, 80) || undefined,
    status: 'open',
    comments: [],
    createdAt: new Date().toISOString(),
  };
  store.missions.unshift(item);
  saveStore(store);
  res.status(201).json({ item });
});

app.patch('/api/missions/:id/status', requireAdmin, (req: Request, res: Response) => {
  const m = store.missions.find((x) => x.id === req.params.id);
  if (!m) {
    res.status(404).json({ error: 'Không tìm thấy nhiệm vụ.' });
    return;
  }
  m.status = req.body?.status === 'closed' ? 'closed' : 'open';
  saveStore(store);
  res.json({ item: m });
});

app.post('/api/missions/:id/comments', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const m = store.missions.find((x) => x.id === req.params.id);
  if (!m) {
    res.status(404).json({ error: 'Không tìm thấy nhiệm vụ.' });
    return;
  }
  if (m.status === 'closed' && req.authCtx.role !== 'admin') {
    res.status(400).json({ error: 'Nhiệm vụ này đã đóng nhận.' });
    return;
  }
  const note = cleanText(req.body?.note, 600);
  if (!note) {
    res.status(400).json({ error: 'Vui lòng nhập nội dung nhận nhiệm vụ.' });
    return;
  }
  if (req.authCtx.role === 'admin') {
    m.comments.push({
      id: makeId('mcmt'),
      authorDossierId: 'admin',
      authorOcName: 'Ban Quản Trị',
      authorOcType: 'other',
      authorRoleLabel: 'Quản trị viên',
      note,
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.status(201).json({ item: m });
    return;
  }
  const oc = store.dossiers.find(
    (d) =>
      d.id === cleanText(req.body?.dossierId, 80) &&
      d.ownerPlayerId === req.authCtx.player!.id &&
      d.status === 'approved',
  );
  if (!oc) {
    res.status(403).json({ error: 'Chỉ OC đã được duyệt báo danh mới được bình luận nhận nhiệm vụ.' });
    return;
  }
  m.comments.push({
    id: makeId('mcmt'),
    authorDossierId: oc.id,
    authorOcName: getDossierDisplayName(oc),
    authorOcType: oc.type,
    authorRoleLabel: getDossierRoleLabel(oc),
    authorAvatarUrl: oc.avatarUrl,
    note,
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  res.status(201).json({ item: m });
});

app.delete('/api/missions/:id', requireAdmin, (req: Request, res: Response) => {
  const idx = store.missions.findIndex((x) => x.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Không tìm thấy nhiệm vụ.' });
    return;
  }
  store.missions.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

// ---- Social Profiles (Đăng ký tài khoản MXH trước khi đăng bài) ----
function sanitizeSocialProfile(sp: SocialProfile): SocialProfile {
  const { ownerPlayerId: _hidden, ...rest } = sp;
  return {
    ...rest,
    postCount: store.socialPosts.filter((p) => p.socialProfileId === sp.id).length,
  };
}

app.get('/api/social/profiles', (_req: Request, res: Response) => {
  res.json({ items: store.socialProfiles.map(sanitizeSocialProfile) });
});

app.post('/api/social/profiles', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const isAdmin = req.authCtx.role === 'admin';
  const ownerPlayerId = isAdmin ? 'admin' : req.authCtx.player!.id;
  const displayName = cleanText(req.body?.displayName, 80);
  const rawHandle = cleanText(req.body?.handle, 32).replace(/^@+/, '').toLowerCase();
  const roleLabel = cleanText(req.body?.roleLabel, 80) || 'Thành viên OC';
  const bio = cleanText(req.body?.bio, 400);
  const avatarUrl = cleanUrl(req.body?.avatarUrl);
  const coverUrl = cleanUrl(req.body?.coverUrl);
  const linkedDossierIdRaw = cleanText(req.body?.linkedDossierId, 80);

  if (!displayName) {
    res.status(400).json({ error: 'Vui lòng nhập Tên hiển thị MXH.' });
    return;
  }
  if (!/^[a-z0-9_.]{3,28}$/.test(rawHandle)) {
    res.status(400).json({ error: 'ID tài khoản (@handle) từ 3–28 ký tự (chữ thường không dấu, số, _ hoặc .).' });
    return;
  }
  if (store.socialProfiles.some((sp) => sp.handle.toLowerCase() === rawHandle)) {
    res.status(409).json({ error: `@${rawHandle} đã được sử dụng. Vui lòng chọn ID khác.` });
    return;
  }
  if (!avatarUrl) {
    res.status(400).json({ error: 'Vui lòng tải lên hoặc dán đường dẫn ảnh đại diện (avt) cho tài khoản MXH.' });
    return;
  }

  let linkedDossierId: string | undefined;
  if (linkedDossierIdRaw) {
    const found = store.dossiers.find(
      (d) => d.id === linkedDossierIdRaw && (isAdmin || d.ownerPlayerId === ownerPlayerId) && d.status === 'approved',
    );
    if (!found) {
      res.status(400).json({ error: 'Hồ sơ OC liên kết không hợp lệ hoặc chưa được duyệt.' });
      return;
    }
    linkedDossierId = found.id;
  }

  const now = new Date().toISOString();
  const profile: SocialProfile = {
    id: makeId('sprf'),
    ownerPlayerId,
    linkedDossierId,
    displayName,
    handle: rawHandle,
    roleLabel,
    bio,
    avatarUrl,
    coverUrl,
    createdAt: now,
    updatedAt: now,
  };
  store.socialProfiles.unshift(profile);
  saveStore(store);
  res.status(201).json({ item: sanitizeSocialProfile(profile) });
});

app.put('/api/social/profiles/:id', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const isAdmin = req.authCtx.role === 'admin';
  const profile = store.socialProfiles.find((sp) => sp.id === req.params.id);
  if (!profile) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản MXH.' });
    return;
  }
  if (!isAdmin && profile.ownerPlayerId !== req.authCtx.player!.id) {
    res.status(403).json({ error: 'Bạn chỉ có thể chỉnh sửa tài khoản MXH của chính mình.' });
    return;
  }
  const displayName = cleanText(req.body?.displayName, 80);
  const roleLabel = cleanText(req.body?.roleLabel, 80);
  const bio = cleanText(req.body?.bio, 400);
  if (displayName) profile.displayName = displayName;
  if (roleLabel) profile.roleLabel = roleLabel;
  if (typeof req.body?.bio === 'string') profile.bio = bio;
  if (typeof req.body?.avatarUrl === 'string') {
    const cleaned = cleanUrl(req.body.avatarUrl);
    if (cleaned) profile.avatarUrl = cleaned;
  }
  if (typeof req.body?.coverUrl === 'string') {
    profile.coverUrl = req.body.coverUrl.trim() ? cleanUrl(req.body.coverUrl) : undefined;
  }
  profile.updatedAt = new Date().toISOString();

  // Propagate latest avatar / displayName / roleLabel onto existing posts & comments by this profile
  for (const post of store.socialPosts) {
    if (post.socialProfileId === profile.id) {
      post.authorOcName = profile.displayName;
      post.authorRoleLabel = profile.roleLabel;
      post.authorAvatarUrl = profile.avatarUrl;
    }
    for (const cmt of post.comments) {
      if (cmt.socialProfileId === profile.id) {
        cmt.authorOcName = profile.displayName;
        cmt.authorRoleLabel = profile.roleLabel;
        cmt.authorAvatarUrl = profile.avatarUrl;
      }
    }
  }
  saveStore(store);
  res.json({ item: sanitizeSocialProfile(profile) });
});

app.get('/api/social', (req: Request, res: Response) => {
  const actorId = req.authCtx.role === 'admin' ? 'admin' : req.authCtx.player?.id;
  res.json({ items: store.socialPosts.map((p) => sanitizeSocialPost(p, actorId)) });
});

app.post('/api/social', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const content = cleanText(req.body?.content, 4000);
  if (!content) {
    res.status(400).json({ error: 'Vui lòng nhập nội dung bài đăng.' });
    return;
  }
  const title = cleanText(req.body?.title, 160) || undefined;
  const templateType = cleanText(req.body?.templateType, 80) || 'Bài đăng tự do';
  const imageUrl = cleanUrl(req.body?.imageUrl);
  const requestedProfileId = cleanText(req.body?.socialProfileId, 80);

  if (req.authCtx.role === 'admin') {
    const profile = requestedProfileId
      ? store.socialProfiles.find((sp) => sp.id === requestedProfileId)
      : undefined;
    const post: StoredSocialPost = {
      id: makeId('soc'),
      ownerPlayerId: 'admin',
      socialProfileId: profile?.id,
      authorDossierId: profile?.linkedDossierId,
      authorOcName: profile ? profile.displayName : cleanText(req.body?.customOcName, 100) || 'Văn Khố Nghệ Giới',
      authorHandle: profile ? profile.handle : 'vankho_official',
      authorRoleLabel: profile ? profile.roleLabel : 'Kênh Chính Thức',
      authorType: 'admin',
      authorAvatarUrl: profile?.avatarUrl,
      templateType,
      title,
      content,
      imageUrl,
      likedByIds: [],
      likes: 0,
      comments: [],
      thuyQuanBoostCount: 0,
      createdAt: new Date().toISOString(),
    };
    store.socialPosts.unshift(post);
    saveStore(store);
    res.status(201).json({ item: sanitizeSocialPost(post, 'admin') });
    return;
  }

  const profile = store.socialProfiles.find(
    (sp) => sp.id === requestedProfileId && sp.ownerPlayerId === req.authCtx.player!.id,
  );
  if (!profile) {
    res.status(403).json({
      error: 'Bạn cần đăng ký tài khoản MXH (có ảnh đại diện & @handle) trước khi đăng bài.',
    });
    return;
  }
  const linkedOc = profile.linkedDossierId
    ? store.dossiers.find((d) => d.id === profile.linkedDossierId)
    : undefined;

  const post: StoredSocialPost = {
    id: makeId('soc'),
    ownerPlayerId: req.authCtx.player!.id,
    socialProfileId: profile.id,
    authorDossierId: linkedOc?.id,
    authorOcName: profile.displayName,
    authorHandle: profile.handle,
    authorRoleLabel: profile.roleLabel,
    authorType: linkedOc?.type || 'other',
    authorAvatarUrl: profile.avatarUrl,
    templateType,
    title,
    content,
    imageUrl,
    likedByIds: [],
    likes: 0,
    comments: [],
    thuyQuanBoostCount: 0,
    createdAt: new Date().toISOString(),
  };
  store.socialPosts.unshift(post);
  saveStore(store);
  res.status(201).json({ item: sanitizeSocialPost(post, req.authCtx.player!.id) });
});

app.post('/api/social/:id/like', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const post = store.socialPosts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'Không tìm thấy bài đăng.' });
    return;
  }
  const actorId = req.authCtx.role === 'admin' ? 'admin' : req.authCtx.player!.id;
  const idx = post.likedByIds.indexOf(actorId);
  if (idx === -1) post.likedByIds.push(actorId);
  else post.likedByIds.splice(idx, 1);
  saveStore(store);
  res.json({ item: sanitizeSocialPost(post, actorId) });
});

app.post('/api/social/:id/comments', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const post = store.socialPosts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'Không tìm thấy bài đăng.' });
    return;
  }
  const content = cleanText(req.body?.content, 1000);
  if (!content) {
    res.status(400).json({ error: 'Vui lòng nhập nội dung bình luận.' });
    return;
  }
  const requestedProfileId = cleanText(req.body?.socialProfileId, 80);
  let socialProfileId: string | undefined;
  let authorOcName = 'Ban Biên Tập';
  let authorHandle: string | undefined = 'vankho_official';
  let authorRoleLabel = 'Chính thức';
  let authorAvatarUrl: string | undefined;

  if (req.authCtx.role === 'admin') {
    const profile = requestedProfileId
      ? store.socialProfiles.find((sp) => sp.id === requestedProfileId)
      : undefined;
    if (profile) {
      socialProfileId = profile.id;
      authorOcName = profile.displayName;
      authorHandle = profile.handle;
      authorRoleLabel = profile.roleLabel;
      authorAvatarUrl = profile.avatarUrl;
    }
  } else {
    const profile = store.socialProfiles.find(
      (sp) => sp.id === requestedProfileId && sp.ownerPlayerId === req.authCtx.player!.id,
    );
    if (!profile) {
      res.status(403).json({
        error: 'Vui lòng đăng ký tài khoản MXH trước khi bình luận.',
      });
      return;
    }
    socialProfileId = profile.id;
    authorOcName = profile.displayName;
    authorHandle = profile.handle;
    authorRoleLabel = profile.roleLabel;
    authorAvatarUrl = profile.avatarUrl;
  }
  post.comments.push({
    id: makeId('scmt'),
    socialProfileId,
    authorOcName,
    authorHandle,
    authorRoleLabel,
    authorAvatarUrl,
    content,
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  const actorId = req.authCtx.role === 'admin' ? 'admin' : req.authCtx.player!.id;
  res.status(201).json({ item: sanitizeSocialPost(post, actorId) });
});

app.delete('/api/social/:id', requireAdmin, (req: Request, res: Response) => {
  const idx = store.socialPosts.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Không tìm thấy bài đăng.' });
    return;
  }
  store.socialPosts.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/confessions', (_req: Request, res: Response) => {
  res.json({ items: store.confessions });
});

app.post('/api/confessions', (req: Request, res: Response) => {
  const content = cleanText(req.body?.content, 3000);
  const allowedMoods: ConfessionPost['mood'][] = ['Trung lập', 'Tâng bốc', 'Hạ bệ', 'Tin đồn', 'Tự sự'];
  if (!content || content.length < 5) {
    res.status(400).json({ error: 'Nội dung confession tối thiểu 5 ký tự.' });
    return;
  }
  const item: ConfessionPost = {
    id: makeId('cfs'),
    targetName: cleanText(req.body?.targetName, 140) || undefined,
    mood: allowedMoods.includes(req.body?.mood) ? req.body.mood : 'Trung lập',
    content,
    thuyQuanBoostCount: 0,
    createdAt: new Date().toISOString(),
  };
  store.confessions.unshift(item);
  saveStore(store);
  res.status(201).json({ item });
});

app.delete('/api/confessions/:id', requireAdmin, (req: Request, res: Response) => {
  const idx = store.confessions.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Không tìm thấy confession.' });
    return;
  }
  store.confessions.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/thuy-quan/packages', (_req: Request, res: Response) => {
  res.json({ packages: store.thuyQuanPackages });
});

app.put('/api/thuy-quan/packages', requireAdmin, (req: Request, res: Response) => {
  const updates = Array.isArray(req.body?.packages) ? req.body.packages : null;
  if (!updates) {
    res.status(400).json({ error: 'Dữ liệu bảng giá không hợp lệ.' });
    return;
  }
  for (const u of updates) {
    const pkg = store.thuyQuanPackages.find((p) => p.id === u.id);
    if (pkg) {
      if (typeof u.price === 'number' && Number.isFinite(u.price) && u.price >= 0) pkg.price = Math.round(u.price);
      if (typeof u.name === 'string' && u.name.trim()) pkg.name = cleanText(u.name, 100);
      if (typeof u.description === 'string') pkg.description = cleanText(u.description, 400);
    }
  }
  saveStore(store);
  res.json({ packages: store.thuyQuanPackages });
});

app.get('/api/thuy-quan', requirePlayerOrAdmin, (req: Request, res: Response) => {
  if (req.authCtx.role === 'admin') {
    const items = store.thuyQuanRequests.map((r) => {
      const plr = store.players.find((p) => p.id === r.requesterPlayerId);
      return { ...r, requesterUsername: plr?.username || (r.requesterPlayerId === 'admin' ? 'Admin' : 'Ẩn') };
    });
    res.json({ items });
    return;
  }
  const mine = store.thuyQuanRequests
    .filter((r) => r.requesterPlayerId === req.authCtx.player!.id)
    .map(({ requesterUsername: _strip, ...rest }) => rest);
  res.json({ items: mine });
});

app.post('/api/thuy-quan', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const pkg = store.thuyQuanPackages.find((p) => p.id === (req.body?.packageId as ThuyQuanPackageId));
  if (!pkg) {
    res.status(400).json({ error: 'Vui lòng chọn gói thuỷ quân hợp lệ.' });
    return;
  }
  const targetLabel = cleanText(req.body?.targetLabel, 200);
  const directionContent = cleanText(req.body?.directionContent, 2000);
  if (!targetLabel || !directionContent) {
    res.status(400).json({ error: 'Vui lòng điền mục tiêu và nội dung định hướng.' });
    return;
  }
  const order: ThuyQuanRequest = {
    id: makeId('tq'),
    requesterPlayerId: req.authCtx.role === 'admin' ? 'admin' : req.authCtx.player!.id,
    requesterOcName: cleanText(req.body?.requesterOcName, 120) || 'Ẩn danh',
    targetType: ['social', 'confession', 'other'].includes(req.body?.targetType) ? req.body.targetType : 'other',
    targetId: cleanText(req.body?.targetId, 80) || undefined,
    targetLabel,
    packageId: pkg.id,
    packageName: pkg.name,
    price: pkg.price,
    directionContent,
    privateNote: cleanText(req.body?.privateNote, 800) || undefined,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  store.thuyQuanRequests.unshift(order);
  saveStore(store);
  res.status(201).json({ item: order });
});

app.post('/api/thuy-quan/:id/review', requireAdmin, (req: Request, res: Response) => {
  const order = store.thuyQuanRequests.find((r) => r.id === req.params.id);
  if (!order || order.status !== 'pending') {
    res.status(400).json({ error: 'Không tìm thấy đơn hoặc đơn đã được xử lý.' });
    return;
  }
  const decision = req.body?.decision === 'approved' ? 'approved' : 'rejected';
  const adminNote = cleanText(req.body?.adminNote, 500);
  if (decision === 'approved') {
    if (order.requesterPlayerId && order.requesterPlayerId !== 'admin') {
      const plr = store.players.find((p) => p.id === order.requesterPlayerId);
      if (!plr) {
        res.status(404).json({ error: 'Không tìm thấy tài khoản người thuê.' });
        return;
      }
      if (plr.balance < order.price) {
        res.status(400).json({
          error: `Số dư của "${plr.username}" hiện có ${plr.balance} điểm, không đủ ${order.price} điểm để duyệt.`,
        });
        return;
      }
      plr.balance -= order.price;
      store.taxRecords.unshift({
        id: makeId('tax'),
        playerId: plr.id,
        playerUsername: plr.username,
        ocName: order.requesterOcName,
        type: 'adjustment',
        amount: order.price,
        reason: `Thanh toán thuê thuỷ quân: ${order.packageName} (${order.targetLabel})`,
        periodLabel: new Date().toLocaleDateString('vi-VN'),
        balanceAfter: plr.balance,
        createdAt: new Date().toISOString(),
      });
      pushNotification(
        plr.id,
        'Đơn thuê thuỷ quân đã được chấp nhận',
        `Đơn "${order.packageName}" đã được duyệt và trừ ${order.price.toLocaleString('vi-VN')} điểm. Số dư còn lại: ${plr.balance.toLocaleString('vi-VN')} điểm.`,
      );
    }
    if (order.targetType === 'social' && order.targetId) {
      const sp = store.socialPosts.find((p) => p.id === order.targetId);
      if (sp) sp.thuyQuanBoostCount += 1;
    } else if (order.targetType === 'confession' && order.targetId) {
      const cf = store.confessions.find((c) => c.id === order.targetId);
      if (cf) cf.thuyQuanBoostCount += 1;
    }
  } else if (order.requesterPlayerId && order.requesterPlayerId !== 'admin') {
    pushNotification(
      order.requesterPlayerId,
      'Yêu cầu thuê thuỷ quân không được chấp nhận',
      `Yêu cầu "${order.packageName}" cho "${order.targetLabel}" bị từ chối và không bị trừ điểm.${adminNote ? ` Lý do: ${adminNote}` : ''}`,
    );
  }
  order.status = decision;
  order.adminNote = adminNote || undefined;
  order.reviewedAt = new Date().toISOString();
  saveStore(store);
  res.json({ item: order });
});

app.get('/api/products', (_req: Request, res: Response) => {
  res.json({ items: store.products });
});

app.post('/api/products', requirePlayerOrAdmin, (req: Request, res: Response) => {
  const category = req.body?.category as ProductCategory;
  if (!PRODUCT_CATEGORIES.includes(category)) {
    res.status(400).json({ error: 'Danh mục sản phẩm không hợp lệ.' });
    return;
  }
  const title = cleanText(req.body?.title, 200);
  const creatorOcName = cleanText(req.body?.creatorOcName, 140);
  const details = cleanText(req.body?.details, 5000);
  if (!title || !creatorOcName || !details) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ thông tin sản phẩm.' });
    return;
  }
  const isAdmin = req.authCtx.role === 'admin';
  if (!isAdmin) {
    const hasApproved = store.dossiers.some((d) => d.ownerPlayerId === req.authCtx.player!.id && d.status === 'approved');
    if (!hasApproved) {
      res.status(403).json({ error: 'Cần có ít nhất 1 hồ sơ OC đã duyệt báo danh để cập nhật sản phẩm.' });
      return;
    }
  }
  const item: ProductItem = {
    id: makeId('prd'),
    category,
    title,
    creatorOcName,
    companyName: cleanText(req.body?.companyName, 140) || undefined,
    releaseDate: cleanText(req.body?.releaseDate, 80) || new Date().toISOString().slice(0, 10),
    summary: cleanText(req.body?.summary, 400) || details.slice(0, 180),
    details,
    imageUrl: cleanUrl(req.body?.imageUrl),
    externalLink: cleanUrl(req.body?.externalLink),
    createdByPlayerId: isAdmin ? 'admin' : req.authCtx.player!.id,
    createdAt: new Date().toISOString(),
  };
  store.products.unshift(item);
  saveStore(store);
  res.status(201).json({ item });
});

app.delete('/api/products/:id', requireAdmin, (req: Request, res: Response) => {
  const idx = store.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
    return;
  }
  store.products.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/taxes', requireAdmin, (_req: Request, res: Response) => {
  const players: AdminPlayerSummary[] = store.players.map((p) => {
    const owned = store.dossiers.filter((d) => d.ownerPlayerId === p.id);
    return {
      id: p.id,
      username: p.username,
      balance: p.balance,
      createdAt: p.createdAt,
      dossierCount: owned.length,
      approvedOcNames: owned.filter((d) => d.status === 'approved').map(getDossierDisplayName),
    };
  });
  res.json({ records: store.taxRecords, players });
});

app.post('/api/taxes', requireAdmin, (req: Request, res: Response) => {
  const playerId = cleanText(req.body?.playerId, 80);
  const type = req.body?.type === 'tax' ? 'tax' : req.body?.type === 'adjustment' ? 'adjustment' : 'salary';
  const rawAmount = Number(req.body?.amount);
  if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 1_000_000_000) {
    res.status(400).json({ error: 'Số tiền/điểm phải lớn hơn 0 và hợp lệ.' });
    return;
  }
  const amount = Math.round(rawAmount);
  const plr = store.players.find((p) => p.id === playerId);
  if (!plr) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản người chơi.' });
    return;
  }
  if (type === 'tax' || (type === 'adjustment' && req.body?.direction === 'deduct')) {
    plr.balance = Math.max(0, plr.balance - amount);
  } else {
    plr.balance += amount;
  }
  const record: TaxSalaryRecord = {
    id: makeId('tax'),
    playerId: plr.id,
    playerUsername: plr.username,
    ocName: cleanText(req.body?.ocName, 120) || plr.username,
    type,
    amount,
    reason: cleanText(req.body?.reason, 300) || (type === 'tax' ? 'Thu thuế định kỳ' : 'Phát lương định kỳ'),
    periodLabel: cleanText(req.body?.periodLabel, 60) || new Date().toLocaleDateString('vi-VN'),
    balanceAfter: plr.balance,
    createdAt: new Date().toISOString(),
  };
  store.taxRecords.unshift(record);
  pushNotification(
    plr.id,
    type === 'tax' ? 'Thông báo khấu trừ thuế' : type === 'salary' ? 'Thông báo nhận lương' : 'Cập nhật số dư',
    `${record.reason} (${record.periodLabel}): ${type === 'tax' ? '-' : '+'}${amount.toLocaleString('vi-VN')} điểm. Số dư hiện tại: ${plr.balance.toLocaleString('vi-VN')} điểm.`,
  );
  saveStore(store);
  res.status(201).json({ record, newBalance: plr.balance });
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Không tìm thấy endpoint API.' });
});

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kinh Hoa Văn Khố đang chạy tại http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Lỗi khởi động máy chủ:', err);
  process.exit(1);
});
