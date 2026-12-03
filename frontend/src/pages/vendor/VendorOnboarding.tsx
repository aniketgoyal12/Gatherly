import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '@/api/client';
import {
  REQUIREMENT_CATEGORIES,
  type PortfolioItem,
  type RequirementCategory,
  type VendorProfile,
  type VendorRegistrationType,
} from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  Building2,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  ShieldCheck,
  Briefcase,
  MapPin,
  IndianRupee,
  Globe,
  Phone,
} from 'lucide-react';

const REGISTRATION_TYPES: Array<{ value: VendorRegistrationType; label: string }> = [
  { value: 'agency', label: 'Full-Service Event Agency' },
  { value: 'av_production', label: 'Stage, Audio & LED Production' },
  { value: 'caterer', label: 'Catering & F&B Hospitality' },
  { value: 'decor', label: 'Decor & Branding Studio' },
  { value: 'venue_partner', label: 'Venue & Convention Partner' },
  { value: 'security', label: 'Security & Crowd Operations' },
  { value: 'photography', label: 'Photography & Live Broadcast' },
  { value: 'other', label: 'Specialized Event Partner' },
];

export const VendorOnboarding: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [existingProfile, setExistingProfile] = useState<VendorProfile | null>(null);

  const [companyName, setCompanyName] = useState('');
  const [tagline, setTagline] = useState('');
  const [registrationType, setRegistrationType] = useState<VendorRegistrationType>('agency');
  const [serviceCategories, setServiceCategories] = useState<RequirementCategory[]>([
    'Full Event Management',
  ]);
  const [citiesInput, setCitiesInput] = useState('New Delhi, Noida');
  const [yearsOfExperience, setYearsOfExperience] = useState<number>(2);
  const [teamSize, setTeamSize] = useState<number>(10);
  const [gstNumber, setGstNumber] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [websiteOrDeckUrl, setWebsiteOrDeckUrl] = useState('');
  const [minProjectBudget, setMinProjectBudget] = useState<number>(25000);
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>([]);

  const loadMyProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/vendors/me');
      const v: VendorProfile | null = res.data?.data?.vendor || null;
      setExistingProfile(v);
      if (v) {
        setCompanyName(v.companyName || v.name || '');
        setTagline(v.tagline || '');
        setRegistrationType(v.registrationType || 'agency');
        setServiceCategories(
          v.serviceCategories?.length ? v.serviceCategories : ['Full Event Management']
        );
        setCitiesInput((v.serviceCities || []).join(', '));
        setYearsOfExperience(v.yearsOfExperience || 0);
        setTeamSize(v.teamSize || 1);
        setGstNumber(v.gstNumber || '');
        setContactPhone(v.contactPhone || '');
        setWebsiteOrDeckUrl(v.websiteOrDeckUrl || '');
        setMinProjectBudget(v.minProjectBudget || 0);
        setPortfolioItems(v.portfolioItems || []);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message || 'Unable to load organisation profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyProfile();
  }, [loadMyProfile]);

  const toggleCategory = (cat: RequirementCategory) => {
    setServiceCategories((prev) =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter((c) => c !== cat) : prev) : [...prev, cat]
    );
  };

  const addPortfolioItem = () => {
    setPortfolioItems((prev) => [
      ...prev,
      { title: '', eventType: 'Technology', city: '', approxBudget: 100000, imageUrl: '' },
    ]);
  };

  const updatePortfolioAt = (idx: number, patch: Partial<PortfolioItem>) => {
    setPortfolioItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const parsedCities = citiesInput
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    if (companyName.trim().length < 2) {
      setError('Organisation name must be at least 2 characters.');
      return;
    }
    if (serviceCategories.length === 0) {
      setError('Select at least one service category.');
      return;
    }
    if (parsedCities.length === 0) {
      setError('Provide at least one operating city (comma-separated).');
      return;
    }

    const cleanPortfolio = portfolioItems.filter((p) => p.title.trim().length >= 2);

    setSaving(true);
    try {
      const res = await apiClient.put('/vendors/me', {
        companyName: companyName.trim(),
        tagline: tagline.trim(),
        registrationType,
        serviceCategories,
        serviceCities: parsedCities,
        yearsOfExperience: Number(yearsOfExperience) || 0,
        teamSize: Math.max(1, Number(teamSize) || 1),
        gstNumber: gstNumber.trim().toUpperCase(),
        contactPhone: contactPhone.trim(),
        websiteOrDeckUrl: websiteOrDeckUrl.trim(),
        minProjectBudget: Number(minProjectBudget) || 0,
        portfolioItems: cleanPortfolio,
      });

      const saved: VendorProfile = res.data?.data?.vendor;
      setExistingProfile(saved);
      setSuccessMsg('Organisation profile saved! You can now bid on open event tenders.');
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } } };
      setError(eObj.response?.data?.message || 'Failed to save organisation profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6">
        <div className="w-9 h-9 border-3 border-coral-500 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-navy-600">Loading organisation profile...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cream-200 border border-cream-300 text-navy-800 text-xs font-bold uppercase tracking-wider mb-2">
            <Building2 className="w-3.5 h-3.5 text-coral-500" />
            <span>Organisation Credentials</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-navy-950 tracking-tight">
            B2B Agency &amp; Vendor Profile
          </h1>
          <p className="text-xs sm:text-sm text-navy-600 mt-1">
            Hosts review your verified credentials, service categories, and past work when evaluating tender bids.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {existingProfile && (
            <Badge
              variant={
                existingProfile.verificationStatus === 'verified'
                  ? 'success'
                  : existingProfile.verificationStatus === 'rejected'
                    ? 'danger'
                    : 'warning'
              }
              size="sm"
              dot
            >
              {existingProfile.verificationStatus === 'verified'
                ? 'Verified Organisation'
                : existingProfile.verificationStatus === 'rejected'
                  ? 'Verification Rejected'
                  : 'Pending Verification'}
            </Badge>
          )}
          <Button
            to="/vendor/tenders"
            variant="primary"
            size="sm"
            leftIcon={<Briefcase className="w-3.5 h-3.5" />}
          >
            Browse Tenders
          </Button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <Link to="/vendor/tenders" className="font-bold text-emerald-700 hover:underline shrink-0">
            Find Open Tenders →
          </Link>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card variant="cream" className="p-6 border border-cream-300 space-y-5">
          <h2 className="text-sm font-black uppercase tracking-wider text-navy-900">
            1. Company Identity &amp; Capabilities
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Organisation / Company Name <span className="text-coral-500">*</span>
              </label>
              <Input
                placeholder="e.g. Apex Turnkey Event Productions"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                leftIcon={<Building2 className="w-4 h-4 text-navy-400" />}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Organisation Type
              </label>
              <select
                value={registrationType}
                onChange={(e) => setRegistrationType(e.target.value as VendorRegistrationType)}
                className="w-full text-xs sm:text-sm py-2.5 px-3 bg-cream-100 border border-cream-300 rounded-xl text-navy-950 focus:outline-none focus:border-coral-500"
              >
                {REGISTRATION_TYPES.map((rt) => (
                  <option key={rt.value} value={rt.value}>
                    {rt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
              Tagline / Positioning Summary
            </label>
            <Input
              placeholder="e.g. End-to-end tech summits, festivals & college fests across NCR"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
              Service Categories You Execute <span className="text-coral-500">*</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {REQUIREMENT_CATEGORIES.map((cat) => {
                const selected = serviceCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      selected
                        ? 'bg-navy-950 text-white border-navy-950 shadow-xs'
                        : 'bg-cream-100 text-navy-800 border-cream-300 hover:border-coral-400'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Service Cities (Comma Separated) <span className="text-coral-500">*</span>
              </label>
              <Input
                placeholder="New Delhi, Noida, Gurugram, Bengaluru"
                value={citiesInput}
                onChange={(e) => setCitiesInput(e.target.value)}
                leftIcon={<MapPin className="w-4 h-4 text-navy-400" />}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Min Project Size (₹)
              </label>
              <Input
                type="number"
                min={0}
                value={minProjectBudget}
                onChange={(e) => setMinProjectBudget(Math.max(0, Number(e.target.value) || 0))}
                leftIcon={<IndianRupee className="w-4 h-4 text-emerald-600" />}
              />
            </div>
          </div>
        </Card>

        <Card variant="cream" className="p-6 border border-cream-300 space-y-5">
          <h2 className="text-sm font-black uppercase tracking-wider text-navy-900">
            2. Compliance, Capacity &amp; Contact
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Years of Experience
              </label>
              <Input
                type="number"
                min={0}
                value={yearsOfExperience}
                onChange={(e) => setYearsOfExperience(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Core Team Size
              </label>
              <Input
                type="number"
                min={1}
                value={teamSize}
                onChange={(e) => setTeamSize(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                GST Number (For Eligible Tenders)
              </label>
              <Input
                placeholder="07AABCA1234E1Z5"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                leftIcon={<ShieldCheck className="w-4 h-4 text-emerald-600" />}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Business Contact Phone
              </label>
              <Input
                placeholder="+91 98100 11223"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                leftIcon={<Phone className="w-4 h-4 text-navy-400" />}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Website / Company Deck URL
              </label>
              <Input
                placeholder="https://youragency.com"
                value={websiteOrDeckUrl}
                onChange={(e) => setWebsiteOrDeckUrl(e.target.value)}
                leftIcon={<Globe className="w-4 h-4 text-navy-400" />}
              />
            </div>
          </div>
        </Card>

        <Card variant="cream" className="p-6 border border-cream-300 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-navy-900">
                3. Past Event Portfolio Highlights
              </h2>
              <p className="text-[11px] text-navy-600">
                Showcase landmark events executed by your crew.
              </p>
            </div>
            <Button
              type="button"
              variant="cream"
              size="sm"
              onClick={addPortfolioItem}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Project
            </Button>
          </div>

          {portfolioItems.length === 0 ? (
            <p className="text-xs text-navy-500 p-4 rounded-xl bg-cream-100 border border-cream-200 text-center">
              No past projects listed yet. Click &quot;Add Project&quot; to build trust with event hosts.
            </p>
          ) : (
            <div className="space-y-3">
              {portfolioItems.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-cream-100 border border-cream-300 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="sm:col-span-4">
                    <Input
                      placeholder="Event Name (e.g. Delhi Dev Summit)"
                      value={item.title}
                      onChange={(e) => updatePortfolioAt(idx, { title: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      placeholder="Type (e.g. Tech Fest)"
                      value={item.eventType || ''}
                      onChange={(e) => updatePortfolioAt(idx, { eventType: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      placeholder="City"
                      value={item.city || ''}
                      onChange={(e) => updatePortfolioAt(idx, { city: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="number"
                      min={0}
                      placeholder="Budget ₹"
                      value={item.approxBudget || 0}
                      onChange={(e) =>
                        updatePortfolioAt(idx, { approxBudget: Number(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setPortfolioItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer"
                      aria-label="Remove project"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="submit" variant="primary" size="lg" isLoading={saving}>
            {existingProfile ? 'Save Organisation Profile' : 'Complete Onboarding Profile'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default VendorOnboarding;
