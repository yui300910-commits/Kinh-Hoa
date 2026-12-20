import React, { useMemo, useState } from 'react';
import { Copy, ExternalLink, Plus, Trash2 } from 'lucide-react';
import {
  PRODUCT_CATEGORIES,
  type AuthSession,
  type ProductCategory,
  type ProductItem,
} from '../shared/types';
import { SECTION_PHOTOS } from '../shared/media';
import { PRODUCT_TEMPLATES } from '../shared/templates';
import { apiRequest, formatDateShort, isSafeMediaUrl } from '../lib/api';
import { EmptyState, PageHeroBanner, SafeImage } from '../components/UiPrimitives';
import { ImageUploadField } from '../components/ImageUploadField';

interface ProductsPageProps {
  items: ProductItem[];
  session: AuthSession;
  onRefresh: () => Promise<void>;
  onOpenAuth: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ProductsPage({
  items,
  session,
  onRefresh,
  onOpenAuth,
  notify,
}: ProductsPageProps) {
  const isAdmin = session.role === 'admin';
  const isSignedIn = session.role !== 'guest';

  const [filterCat, setFilterCat] = useState<'all' | ProductCategory>('all');
  const [showForm, setShowForm] = useState(false);

  const [category, setCategory] = useState<ProductCategory>('Âm nhạc');
  const [title, setTitle] = useState('');
  const [creatorOcName, setCreatorOcName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [releaseDate, setReleaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [details, setDetails] = useState(PRODUCT_TEMPLATES['Âm nhạc']);
  const [imageUrl, setImageUrl] = useState('');
  const [externalLink, setExternalLink] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filtered = useMemo(
    () => (filterCat === 'all' ? items : items.filter((p) => p.category === filterCat)),
    [items, filterCat],
  );

  const handleCategoryChange = (nextCat: ProductCategory) => {
    setCategory(nextCat);
    setDetails(PRODUCT_TEMPLATES[nextCat]);
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(PRODUCT_TEMPLATES[category]);
      notify(`Đã sao chép mẫu "${category}".`, 'info');
    } catch {
      notify('Không thể sao chép mẫu.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          category,
          title,
          creatorOcName,
          companyName,
          releaseDate,
          summary: details.slice(0, 200),
          details,
          imageUrl,
          externalLink,
        }),
      });
      setTitle('');
      setCreatorOcName('');
      setCompanyName('');
      setImageUrl('');
      setExternalLink('');
      setDetails(PRODUCT_TEMPLATES[category]);
      setShowForm(false);
      await onRefresh();
      notify('Đã cập nhật sản phẩm mới vào văn khố.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể đăng sản phẩm.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/products/${id}`, { method: 'DELETE' });
      await onRefresh();
      notify('Đã gỡ sản phẩm.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xoá sản phẩm.', 'error');
    }
  };

  return (
    <div className="space-y-8 animate-reveal">
      <PageHeroBanner
        imageSrc={SECTION_PHOTOS.pressEditorialProducts}
        imageAlt="Bàn biên tập tạp chí, đĩa nhạc và ấn phẩm nghệ giới"
        kicker="Ấn Phẩm & Tác Phẩm Showbiz"
        title="Sản Phẩm & Hoạt Động"
        description="Cập nhật âm nhạc, phim ảnh, trailer, show giải trí, sự kiện, tạp chí, thương hiệu và tuần san kèm mẫu đăng chuẩn cho từng hạng mục."
        action={
          <button
            type="button"
            onClick={() => {
              if (!isSignedIn) {
                onOpenAuth();
                return;
              }
              setShowForm((v) => !v);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Đóng biểu mẫu' : 'Cập nhật sản phẩm'}
          </button>
        }
      />

      {/* Editorial Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E2DCD0] bg-white items-stretch">
        <div className="lg:col-span-5 relative min-h-[190px] bg-[#1A1816] border-b lg:border-b-0 lg:border-r border-[#E2DCD0] overflow-hidden">
          <img
            src={SECTION_PHOTOS.pressEditorialProducts}
            alt="Ấn phẩm, đĩa vinyl và kịch bản phim ảnh"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center gap-3">
          <p className="text-xs tracking-[0.14em] uppercase text-[#856333]">
            Kho lưu trữ ấn phẩm &amp; mẫu chuẩn
          </p>
          <h2 className="font-serif text-2xl font-semibold text-[#1A1816]">
            8 hạng mục cập nhật chính thức
          </h2>
          <p className="text-sm text-[#554E46] leading-relaxed">
            Khi chọn bất kỳ hạng mục nào bên dưới trong biểu mẫu đăng bài, hệ thống sẽ tự động nạp sẵn mẫu chuẩn tương ứng để đảm bảo hồ sơ tác phẩm đồng bộ và đầy đủ thông tin.
          </p>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E2DCD0] p-6 sm:p-8 space-y-5 animate-reveal"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DCD0] pb-4">
            <h2 className="font-serif text-xl font-semibold text-[#1A1816]">Đăng sản phẩm mới</h2>
            <button
              type="button"
              onClick={handleCopyTemplate}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B1E2E] hover:underline cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Sao chép mẫu "{category}"
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">Hạng mục</label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as ProductCategory)}
                className="w-full border border-[#CEC6B6] bg-white px-3 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                Tên sản phẩm / Ấn phẩm *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={200}
                className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                Ngày phát hành
              </label>
              <input
                type="date"
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                className="w-full border border-[#CEC6B6] px-3 py-2.5 text-sm font-mono focus:border-[#8B1E2E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                Nghệ sĩ / Nhân vật / Đơn vị thực hiện *
              </label>
              <input
                type="text"
                value={creatorOcName}
                onChange={(e) => setCreatorOcName(e.target.value)}
                required
                maxLength={140}
                className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                Công ty chủ quản / Đơn vị phát hành
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                maxLength={140}
                className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
              Nội dung chi tiết (theo mẫu {category}) *
            </label>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              required
              rows={9}
              maxLength={5000}
              className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm font-mono leading-relaxed focus:border-[#8B1E2E] focus:outline-none"
            />
          </div>

          <div className="space-y-4">
            <ImageUploadField
              label="Ảnh bìa / Poster sản phẩm"
              value={imageUrl}
              onChange={setImageUrl}
              aspect="banner"
              hint="Tải trực tiếp poster/ảnh bìa từ máy hoặc dán link https://..."
            />
            <div>
              <label className="block text-xs font-medium text-[#4D4740] mb-1.5">
                Đường dẫn liên kết (nếu có)
              </label>
              <input
                type="url"
                value={externalLink}
                onChange={(e) => setExternalLink(e.target.value)}
                maxLength={500}
                className="w-full border border-[#CEC6B6] px-3.5 py-2.5 text-sm focus:border-[#8B1E2E] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 bg-[#8B1E2E] hover:bg-[#6E1623] disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
            >
              {submitting ? 'Đang lưu...' : 'Công bố sản phẩm'}
            </button>
          </div>
        </form>
      )}

      {/* Segmented Category Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFEBE3] border border-[#E2DCD0]">
        {(['all', ...PRODUCT_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              filterCat === cat
                ? 'bg-white text-[#1A1816] shadow-xs'
                : 'text-[#635B52] hover:text-[#1A1816]'
            }`}
          >
            {cat === 'all' ? 'Tất cả' : cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Chưa có sản phẩm nào trong mục này"
          description="Khi nghệ sĩ hoặc doanh nghiệp cập nhật âm nhạc, phim, tạp chí, thương hiệu hay tuần san, ấn phẩm sẽ xuất hiện tại đây."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((item) => (
            <article key={item.id} className="bg-white border border-[#E2DCD0] overflow-hidden flex flex-col">
              {item.imageUrl && isSafeMediaUrl(item.imageUrl) && (
                <div className="h-52 bg-[#EFEBE3] border-b border-[#E2DCD0] overflow-hidden">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.title}
                    fallbackLabel={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#70685E]">
                    <span>
                      <span className="font-medium text-[#856333]">{item.category}</span>
                      <span className="mx-1.5">·</span>
                      <span className="tabular-nums">{formatDateShort(item.releaseDate)}</span>
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="text-[#70685E] hover:text-[#8B1E2E] cursor-pointer"
                        aria-label="Xoá sản phẩm"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-[#1A1816]">{item.title}</h3>
                  <p className="text-xs text-[#554E46]">
                    Thực hiện: <strong>{item.creatorOcName}</strong>
                    {item.companyName ? ` · ${item.companyName}` : ''}
                  </p>
                  <pre className="text-xs font-sans text-[#3F3933] leading-relaxed whitespace-pre-wrap bg-[#FBF9F5] border border-[#EFEBE3] p-3.5">
                    {item.details}
                  </pre>
                </div>
                {item.externalLink && isSafeMediaUrl(item.externalLink) && (
                  <a
                    href={item.externalLink}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B1E2E] hover:underline"
                  >
                    Mở liên kết tham khảo <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
