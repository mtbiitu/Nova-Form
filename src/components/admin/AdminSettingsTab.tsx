import React, { useEffect, useState } from 'react';
import type { StoreSettings } from '../../types/commerce';
import { validateStoreSettingsPayload } from '../../utils/commerce';

export function AdminSettingsTab({
  settings,
  onSaveSettings,
}: {
  settings: StoreSettings;
  onSaveSettings: (next: StoreSettings) => Promise<void>;
}) {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const validation = validateStoreSettingsPayload(form);
    if (!validation.valid) {
      setError(validation.error || 'Please review store settings fields.');
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings(form);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#101419] border border-white/12 rounded-xl p-6 space-y-6 text-xs"
    >
      <div className="border-b border-white/10 pb-4">
        <h2 className="font-display text-xl font-semibold text-[#F5F7FA]">Store Settings</h2>
        <p className="text-xs text-[#A1A8B0] mt-0.5">
          Configure global brand identity, authoritative checkout shipping &amp; tax rules, support contacts, and storefront policies.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-400/40 text-rose-300">
          {error}
        </div>
      )}

      {/* Brand Identity & Support */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-[#F5F7FA]">Identity &amp; Support</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-[#A1A8B0] mb-1">Store Name</label>
            <input
              required
              type="text"
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">Tagline</label>
            <input
              type="text"
              value={form.tagline || ''}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">Currency Code</label>
            <input
              required
              type="text"
              maxLength={6}
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular text-[#F5F7FA]"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">Support Contact Email</label>
            <input
              required
              type="email"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">Support Phone</label>
            <input
              type="text"
              value={form.supportPhone || ''}
              onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular text-[#F5F7FA]"
            />
          </div>
        </div>
      </div>

      {/* Shipping & Tax */}
      <div className="space-y-3 pt-4 border-t border-white/10">
        <h3 className="text-sm font-semibold text-[#F5F7FA]">Authoritative Shipping &amp; Tax</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-[#A1A8B0] mb-1">Standard Shipping Fee ($)</label>
            <input
              required
              type="number"
              step="0.01"
              min={0}
              value={form.standardShippingFee}
              onChange={(e) =>
                setForm({ ...form, standardShippingFee: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">Express Shipping Fee ($)</label>
            <input
              required
              type="number"
              step="0.01"
              min={0}
              value={form.expressShippingFee}
              onChange={(e) =>
                setForm({ ...form, expressShippingFee: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">Free Shipping Threshold ($)</label>
            <input
              required
              type="number"
              step="0.01"
              min={0}
              value={form.freeShippingThreshold}
              onChange={(e) =>
                setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">
              Tax Rate ({(Number(form.taxRate || 0) * 100).toFixed(1)}%)
            </label>
            <input
              required
              type="number"
              step="0.005"
              min={0}
              max={0.5}
              value={form.taxRate}
              onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
            />
          </div>
        </div>
      </div>

      {/* Social Links */}
      <div className="space-y-3 pt-4 border-t border-white/10">
        <h3 className="text-sm font-semibold text-[#F5F7FA]">Social Channels</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[#A1A8B0] mb-1">Instagram URL</label>
            <input
              type="text"
              placeholder="https://instagram.com/novaform"
              value={form.socialLinks?.instagram || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  socialLinks: { ...form.socialLinks, instagram: e.target.value },
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">X / Twitter URL</label>
            <input
              type="text"
              placeholder="https://x.com/novaform"
              value={form.socialLinks?.x || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  socialLinks: { ...form.socialLinks, x: e.target.value },
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">YouTube URL</label>
            <input
              type="text"
              placeholder="https://youtube.com/@novaform"
              value={form.socialLinks?.youtube || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  socialLinks: { ...form.socialLinks, youtube: e.target.value },
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
            />
          </div>
        </div>
      </div>

      {/* Storefront Policies */}
      <div className="space-y-3 pt-4 border-t border-white/10">
        <h3 className="text-sm font-semibold text-[#F5F7FA]">Storefront Legal &amp; Policy Copy</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[#A1A8B0] mb-1">Shipping Policy</label>
            <textarea
              rows={3}
              value={form.policies?.shipping || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  policies: { ...form.policies, shipping: e.target.value },
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">Returns &amp; Warranty Policy</label>
            <textarea
              rows={3}
              value={form.policies?.returns || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  policies: { ...form.policies, returns: e.target.value },
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">Privacy Policy</label>
            <textarea
              rows={3}
              value={form.policies?.privacy || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  policies: { ...form.policies, privacy: e.target.value },
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-[#A1A8B0] mb-1">Terms of Sale</label>
            <textarea
              rows={3}
              value={form.policies?.terms || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  policies: { ...form.policies, terms: e.target.value },
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090B] border border-white/15 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="pt-2 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-lg bg-[#C8FF00] text-[#07090B] text-xs font-semibold hover:brightness-105 disabled:opacity-50"
        >
          {saving ? 'Saving Settings...' : 'Save Store Settings'}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            setForm(settings);
            setError('');
          }}
          className="px-4 py-2.5 rounded-lg border border-white/15 text-xs text-[#A1A8B0] hover:text-[#F5F7FA]"
        >
          Reset Unsaved Changes
        </button>
      </div>
    </form>
  );
}
