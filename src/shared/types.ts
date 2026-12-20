export const ADMIN_EMAIL = 'yui300910@gmail.com';

export type DossierType = 'artist' | 'company' | 'other';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type ArtistRankId =
  | 'tan_binh'
  | 'trien_vong'
  | 'chinh_thuc'
  | 'hang_dau'
  | 'quoc_dan';

export interface ArtistRankTier {
  id: ArtistRankId;
  label: string;
  min: number;
  max: number;
}

export const ARTIST_RANK_TIERS: ArtistRankTier[] = [
  { id: 'tan_binh', label: 'Tân binh', min: 0, max: 100 },
  { id: 'trien_vong', label: 'Nghệ sĩ triển vọng', min: 1000, max: 1500 },
  { id: 'chinh_thuc', label: 'Nghệ sĩ chính thức', min: 2000, max: 3000 },
  { id: 'hang_dau', label: 'Nghệ sĩ hàng đầu', min: 4000, max: 5000 },
  { id: 'quoc_dan', label: 'Nghệ sĩ quốc dân', min: 7000, max: 8000 },
];

export interface ArtistStats {
  talent: number;
  beauty: number;
  popularity: number;
}

export interface StatRequest {
  id: string;
  ownerPlayerId: string;
  ownerLabel?: string;
  ocName: string;
  role: string;
  managementCompany: string;
  status: 'pending' | 'rolled';
  rankId?: ArtistRankId;
  rankLabel?: string;
  stats?: ArtistStats;
  linkedDossierId?: string;
  rolledAt?: string;
  createdAt: string;
}

export interface DossierComment {
  id: string;
  authorOcName: string;
  authorRole: string;
  authorDossierId?: string;
  authorAvatarUrl?: string;
  content: string;
  isAdmin: boolean;
  createdAt: string;
}

export interface DossierRecord {
  id: string;
  type: DossierType;
  ownerPlayerId: string;
  status: ApprovalStatus;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  realName?: string;
  stageName?: string;
  genderAge?: string;
  debutDate?: string;
  companyName?: string;
  scriptSummary?: string;
  achievements?: string;
  avatarUrl?: string;
  avatarOriginConfirm?: boolean;
  statRequestId?: string;
  rankLabel?: string;
  stats?: ArtistStats;
  businessName?: string;
  businessModel?: string;
  ownerDirector?: string;
  districtAddress?: string;
  initialScale?: 'Nhỏ' | 'Trung' | 'Lớn';
  visionMission?: string;
  fullName?: string;
  age?: string;
  gender?: string;
  profession?: string;
  comments: DossierComment[];
}

export interface SocialProfile {
  id: string;
  ownerPlayerId?: string; // Stripped on public responses
  linkedDossierId?: string;
  displayName: string;
  handle: string;
  roleLabel: string;
  bio: string;
  avatarUrl?: string;
  coverUrl?: string;
  postCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  category: 'Quy định' | 'Sự kiện' | 'Cập nhật' | 'Hệ thống' | 'Khẩn cấp';
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MissionCategory = 'Cá nhân' | 'Doanh nghiệp' | 'Nghệ sĩ' | 'Sự kiện' | 'Khác';

export interface MissionComment {
  id: string;
  authorDossierId: string;
  authorOcName: string;
  authorOcType: DossierType;
  authorRoleLabel: string;
  authorAvatarUrl?: string;
  note: string;
  createdAt: string;
}

export interface MissionItem {
  id: string;
  title: string;
  category: MissionCategory;
  description: string;
  rewardText: string;
  deadline?: string;
  status: 'open' | 'closed';
  comments: MissionComment[];
  createdAt: string;
}

export interface SocialPost {
  id: string;
  socialProfileId?: string;
  authorDossierId?: string;
  authorOcName: string;
  authorHandle?: string;
  authorRoleLabel: string;
  authorType: DossierType | 'admin';
  authorAvatarUrl?: string;
  templateType: string;
  title?: string;
  content: string;
  imageUrl?: string;
  likes: number;
  likedByMe?: boolean;
  comments: SocialComment[];
  thuyQuanBoostCount: number;
  createdAt: string;
}

export interface SocialComment {
  id: string;
  socialProfileId?: string;
  authorOcName: string;
  authorHandle?: string;
  authorRoleLabel: string;
  authorAvatarUrl?: string;
  content: string;
  isSeeding?: boolean;
  createdAt: string;
}

export interface ConfessionPost {
  id: string;
  targetName?: string;
  mood: 'Trung lập' | 'Tâng bốc' | 'Hạ bệ' | 'Tin đồn' | 'Tự sự';
  content: string;
  thuyQuanBoostCount: number;
  createdAt: string;
}

export type ThuyQuanPackageId = 'khen_ngoi' | 'hot_search' | 'ha_be' | 'tay_trang' | 'bung_no';

export interface ThuyQuanPackage {
  id: ThuyQuanPackageId;
  name: string;
  price: number;
  description: string;
  scaleText: string;
}

export const DEFAULT_THUY_QUAN_PACKAGES: ThuyQuanPackage[] = [
  {
    id: 'khen_ngoi',
    name: 'Gói Tâng Bốc & Khen Ngợi',
    price: 500,
    description: 'Triển khai bình luận tích cực, tạo hiệu ứng thiện cảm và đẩy hình ảnh đẹp trên mạng xã hội hoặc confession.',
    scaleText: '50 – 100 bình luận định hướng',
  },
  {
    id: 'hot_search',
    name: 'Gói Đẩy Chủ Đề & Hot Search',
    price: 1200,
    description: 'Kéo tương tác đồng loạt để chủ đề hoặc sản phẩm nhanh chóng chiếm sóng thảo luận cộng đồng.',
    scaleText: '200 – 400 lượt tương tác',
  },
  {
    id: 'ha_be',
    name: 'Gói Hạ Bệ & Dẫn Hướng Dư Luận',
    price: 1800,
    description: 'Triển khai bình luận trái chiều, khuếch đại nghi vấn hoặc làm giảm độ tín nhiệm của mục tiêu chỉ định.',
    scaleText: '300 – 500 bình luận dẫn hướng',
  },
  {
    id: 'tay_trang',
    name: 'Gói Dập Tin Đồn & Kiểm Soát Khủng Hoảng',
    price: 1500,
    description: 'Phủ sóng thông tin đính chính, trung hoà bình luận tiêu cực và chuyển hướng dư luận sang chủ đề khác.',
    scaleText: '250 – 450 lượt bình luận',
  },
  {
    id: 'bung_no',
    name: 'Gói Bùng Nổ Truyền Thông Toàn Diện',
    price: 3000,
    description: 'Chiến dịch phủ sóng quy mô lớn kết hợp đẩy chủ đề, điều hướng bình luận và khuếch đại độ nhận diện.',
    scaleText: '1.000+ lượt tương tác đa kênh',
  },
];

export interface ThuyQuanRequest {
  id: string;
  requesterPlayerId?: string;
  requesterUsername?: string;
  requesterOcName: string;
  targetType: 'social' | 'confession' | 'other';
  targetId?: string;
  targetLabel: string;
  packageId: ThuyQuanPackageId;
  packageName: string;
  price: number;
  directionContent: string;
  privateNote?: string;
  status: ApprovalStatus;
  adminNote?: string;
  reviewedAt?: string;
  createdAt: string;
}

export type ProductCategory =
  | 'Âm nhạc'
  | 'Phim'
  | 'Trailer âm nhạc / Phim'
  | 'Show giải trí'
  | 'Sự kiện'
  | 'Tạp chí'
  | 'Thương hiệu'
  | 'Tuần san';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Âm nhạc',
  'Phim',
  'Trailer âm nhạc / Phim',
  'Show giải trí',
  'Sự kiện',
  'Tạp chí',
  'Thương hiệu',
  'Tuần san',
];

export interface ProductItem {
  id: string;
  category: ProductCategory;
  title: string;
  creatorOcName: string;
  companyName?: string;
  releaseDate: string;
  summary: string;
  details: string;
  imageUrl?: string;
  externalLink?: string;
  createdByPlayerId: string;
  createdAt: string;
}

export interface TaxSalaryRecord {
  id: string;
  playerId: string;
  playerUsername: string;
  ocName: string;
  type: 'salary' | 'tax' | 'adjustment';
  amount: number;
  reason: string;
  periodLabel: string;
  balanceAfter: number;
  createdAt: string;
}

export interface PlayerNotification {
  id: string;
  playerId: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface PlayerProfileSummary {
  id: string;
  username: string;
  balance: number;
  createdAt: string;
  notifications: PlayerNotification[];
  unreadCount: number;
  approvedDossiers: DossierRecord[];
  socialProfiles: SocialProfile[];
}

export interface AdminPlayerSummary {
  id: string;
  username: string;
  balance: number;
  createdAt: string;
  dossierCount: number;
  approvedOcNames: string[];
}

export interface AuthSession {
  role: 'guest' | 'player' | 'admin';
  token?: string;
  email?: string;
  player?: PlayerProfileSummary;
}

export interface AppOverviewStats {
  announcementsCount: number;
  approvedArtists: number;
  approvedCompanies: number;
  approvedOthers: number;
  pendingDossiers: number;
  pendingStatRequests: number;
  missionsCount: number;
  socialPostsCount: number;
  socialProfilesCount: number;
  confessionsCount: number;
  productsCount: number;
  pendingThuyQuan?: number;
}
