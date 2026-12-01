import React, { useState } from 'react';
import { POSTER_TEMPLATES, resolveBannerUrl } from '@/utils/media';
import { Input } from '@/components/ui/Input';
import { Upload, Image as ImageIcon, Link2, Sparkles, X, Check } from 'lucide-react';

type PosterTab = 'upload' | 'templates' | 'url';

interface PosterPickerProps {
  bannerFile: File | null;
  bannerPreview: string | null;
  bannerUrlValue: string;
  disabled?: boolean;
  error?: string | null;
  onSelectFile: (file: File | null, previewUrl: string | null) => void;
  onSelectUrl: (url: string) => void;
  onErrorChange?: (err: string | null) => void;
}

export const PosterPicker: React.FC<PosterPickerProps> = ({
  bannerFile,
  bannerPreview,
  bannerUrlValue,
  disabled = false,
  error,
  onSelectFile,
  onSelectUrl,
  onErrorChange,
}) => {
  const [activeTab, setActiveTab] = useState<PosterTab>('upload');

  const activePreviewUrl = bannerPreview || resolveBannerUrl(bannerUrlValue) || null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      onErrorChange?.('Only JPEG, PNG, WEBP, or GIF image formats are allowed.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onErrorChange?.('Poster image size must be less than 5MB.');
      return;
    }

    onErrorChange?.(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      onSelectUrl('');
      onSelectFile(file, (ev.target?.result as string) || null);
    };
    reader.readAsDataURL(file);
  };

  const clearPoster = () => {
    onErrorChange?.(null);
    onSelectFile(null, null);
    onSelectUrl('');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold uppercase tracking-wider text-navy-800 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-coral-500" />
          <span>Event Poster / Cover Image</span>
        </label>

        {/* Source Mode Switcher */}
        <div className="inline-flex items-center p-1 rounded-xl bg-cream-200/80 border border-cream-300">
          {[
            { id: 'upload' as PosterTab, label: 'Upload', icon: <Upload className="w-3 h-3" /> },
            { id: 'templates' as PosterTab, label: 'Templates', icon: <Sparkles className="w-3 h-3" /> },
            { id: 'url' as PosterTab, label: 'Image URL', icon: <Link2 className="w-3 h-3" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              disabled={disabled}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50 ${
                activeTab === tab.id
                  ? 'bg-navy-950 text-cream-50 shadow-xs'
                  : 'text-navy-700 hover:text-navy-950'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="text-xs text-rose-600 font-semibold">{error}</p>
      )}

      {/* Selected Poster Live Preview */}
      {activePreviewUrl && (
        <div className="relative rounded-2xl overflow-hidden border border-cream-300 bg-chrome shadow-sm">
          <img
            src={activePreviewUrl}
            alt="Event poster preview"
            className="w-full h-48 object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-white truncate px-1">
              {bannerFile ? bannerFile.name : 'Selected poster ready'}
            </span>
            {!disabled && (
              <button
                type="button"
                onClick={clearPoster}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/70 hover:bg-rose-600 text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tab 1: Upload File */}
      {activeTab === 'upload' && (
        <div className="rounded-2xl border-2 border-dashed border-cream-300 p-5 text-center bg-cream-100/60 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-coral-50 dark:bg-coral-500/15 border border-coral-200 dark:border-coral-500/30 text-coral-600 dark:text-coral-400 flex items-center justify-center mx-auto">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-navy-950">
              {bannerFile ? 'Replace uploaded event poster' : 'Upload event poster or cover banner'}
            </p>
            <p className="text-[11px] text-navy-500 mt-0.5">
              PNG, JPG, WEBP, or GIF up to 5MB (16:9 or 3:4 works cleanly)
            </p>
          </div>
          <label className="inline-block">
            <input
              type="file"
              disabled={disabled}
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
            />
            <span
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-navy-950 text-cream-100 hover:bg-navy-900 shadow-xs transition-all ${
                disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{bannerFile ? 'Change Poster File' : 'Choose Poster Image'}</span>
            </span>
          </label>
        </div>
      )}

      {/* Tab 2: Curated Studio Poster Templates */}
      {activeTab === 'templates' && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {POSTER_TEMPLATES.map((tpl) => {
            const isSelected = !bannerFile && bannerUrlValue === tpl.url;
            return (
              <button
                key={tpl.id}
                type="button"
                disabled={disabled}
                onClick={() => {
                  onErrorChange?.(null);
                  onSelectFile(null, null);
                  onSelectUrl(tpl.url);
                }}
                className={`group relative rounded-xl overflow-hidden border text-left transition-all cursor-pointer disabled:opacity-50 ${
                  isSelected
                    ? 'border-coral-500 ring-2 ring-coral-500/40 shadow-md'
                    : 'border-cream-300 hover:border-coral-400'
                }`}
              >
                <img
                  src={tpl.url}
                  alt={tpl.label}
                  className="w-full h-24 object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="p-1.5 bg-cream-50">
                  <p className="text-[10px] font-bold text-navy-950 truncate">{tpl.label}</p>
                </div>
                {isSelected && (
                  <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-coral-500 text-white flex items-center justify-center shadow-sm">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Tab 3: Image URL Input */}
      {activeTab === 'url' && (
        <div className="space-y-1.5">
          <Input
            type="url"
            disabled={disabled}
            placeholder="https://images.unsplash.com/..."
            value={bannerUrlValue}
            onChange={(e) => {
              onErrorChange?.(null);
              onSelectFile(null, null);
              onSelectUrl(e.target.value);
            }}
            leftIcon={<Link2 className="w-4 h-4" />}
            helperText="Paste a direct image link to use as the event poster cover."
          />
        </div>
      )}
    </div>
  );
};

export default PosterPicker;
