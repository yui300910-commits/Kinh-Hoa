import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, Link2 } from 'lucide-react';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  aspect?: 'avatar' | 'banner';
  required?: boolean;
}

async function compressImageFile(file: File, maxDim: number, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 430_000) {
          const smaller = canvas.toDataURL('image/jpeg', 0.65);
          resolve(smaller);
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ImageUploadField({
  label,
  value,
  onChange,
  hint,
  aspect = 'avatar',
  required = false,
}: ImageUploadFieldProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showUrl, setShowUrl] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/')) {
      setError('Vui lòng chọn đúng định dạng tệp hình ảnh (JPG, PNG, WebP).');
      return;
    }
    setBusy(true);
    try {
      const maxDim = aspect === 'avatar' ? 480 : 1080;
      const dataUrl = await compressImageFile(file, maxDim);
      if (dataUrl.length > 440_000) {
        setError('Ảnh sau nén vẫn quá lớn. Vui lòng chọn ảnh nhẹ hơn.');
        return;
      }
      onChange(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải ảnh lên.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-medium text-[#4D4740]">
          {label} {required && <span className="text-[#8B1E2E]">*</span>}
        </label>
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => setShowUrl((v) => !v)}
            className="inline-flex items-center gap-1 text-[#635B52] hover:text-[#1A1816] cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            {showUrl ? 'Ẩn ô link' : 'Dùng link ảnh'}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 text-[#8B1E2E] hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Gỡ ảnh
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        {/* Live Preview */}
        {aspect === 'avatar' ? (
          <div className="w-20 h-20 rounded-full border border-[#CEC6B6] bg-[#EFEBE3] overflow-hidden shrink-0 flex items-center justify-center">
            {value ? (
              <img
                src={value}
                alt="Xem trước ảnh đại diện"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <ImagePlus className="w-6 h-6 text-[#856333]/60" strokeWidth={1.5} />
            )}
          </div>
        ) : (
          <div className="w-full sm:w-48 h-24 border border-[#CEC6B6] bg-[#EFEBE3] overflow-hidden shrink-0 flex items-center justify-center">
            {value ? (
              <img
                src={value}
                alt="Xem trước ảnh bìa"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <ImagePlus className="w-6 h-6 text-[#856333]/60" strokeWidth={1.5} />
            )}
          </div>
        )}

        <div className="flex-1 w-full space-y-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#1A1816] bg-white hover:bg-[#1A1816] hover:text-white text-xs font-medium text-[#1A1816] transition-colors cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            {busy ? 'Đang xử lý ảnh...' : 'Tải ảnh từ máy (JPG/PNG/WebP)'}
          </button>

          {showUrl && (
            <input
              type="url"
              value={value.startsWith('data:') ? '' : value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Hoặc dán đường dẫn ảnh https://..."
              className="w-full border border-[#CEC6B6] bg-white px-3 py-2 text-xs focus:border-[#8B1E2E] focus:outline-none"
            />
          )}

          {hint && <p className="text-[11px] text-[#70685E] leading-relaxed">{hint}</p>}
          {error && <p className="text-xs text-[#8B1E2E]">{error}</p>}
        </div>
      </div>
    </div>
  );
}
