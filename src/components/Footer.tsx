import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { NovaLogoMark } from './Navbar';

export function Footer() {
  const { storeSettings, categories } = useStore();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setStatus('error');
      setFeedback('Please enter a valid email address.');
      return;
    }
    setStatus('submitting');
    try {
      const apiRes = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleaned, source: 'footer' }),
      });
      const data = (await apiRes.json()) as { duplicate?: boolean; error?: string };
      if (apiRes.status === 409 || data.duplicate) {
        setStatus('error');
        setFeedback('This email is already subscribed.');
        return;
      }
      if (!apiRes.ok) {
        setStatus('error');
        setFeedback(data.error || 'Subscription failed.');
        return;
      }
      setStatus('success');
      setFeedback('Subscribed. Thank you for joining NOVA FORM.');
      setEmail('');
    } catch {
      setStatus('error');
      setFeedback('Unable to subscribe right now.');
    }
  };

  return (
    <footer className="bg-[#07090B] border-t border-white/12 text-[#A1A8B0]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand Info */}
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 text-[#F5F7FA]">
              <NovaLogoMark />
              <span className="font-display font-bold tracking-[0.16em] text-base">
                NOVA <span className="text-[#C8FF00] font-normal">FORM</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed max-w-sm">
              Objects for the next everyday. Considered technology and extraordinary architectural form crafted for international studios and homes.
            </p>
          </div>

          {/* Shop Links */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-[#F5F7FA]">Shop</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/shop" className="hover:text-[#C8FF00] transition">
                  All Objects
                </Link>
              </li>
              {categories.slice(0, 5).map((cat) => (
                <li key={cat.id}>
                  <Link to={`/shop?category=${encodeURIComponent(cat.id)}`} className="hover:text-[#C8FF00] transition">
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Support & Policies */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-[#F5F7FA]">Support & Policies</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/policies/shipping" className="hover:text-[#C8FF00] transition">
                  Shipping Information
                </Link>
              </li>
              <li>
                <Link to="/policies/returns" className="hover:text-[#C8FF00] transition">
                  Returns & 2-Year Warranty
                </Link>
              </li>
              <li>
                <Link to="/policies/privacy" className="hover:text-[#C8FF00] transition">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/policies/terms" className="hover:text-[#C8FF00] transition">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <a href={`mailto:${storeSettings.contactEmail}`} className="hover:text-[#C8FF00] transition">
                  {storeSettings.contactEmail}
                </a>
              </li>
            </ul>
          </div>

          {/* Footer Newsletter */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-[#F5F7FA]">Dispatches</h3>
            <p className="text-sm">Receive product releases and industrial design notes.</p>
            <form onSubmit={handleSubscribe} className="flex gap-2">
              <label htmlFor="footer-newsletter-email" className="sr-only">
                Email address for footer newsletter
              </label>
              <input
                id="footer-newsletter-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-full bg-[#101419] border border-white/15 text-sm text-[#F5F7FA] placeholder:text-[#A1A8B0] focus:outline-none focus:border-[#C8FF00]"
              />
              <button
                type="submit"
                disabled={status === 'submitting'}
                aria-label="Subscribe to newsletter"
                className="w-10 h-10 rounded-full bg-[#C8FF00] text-[#07090B] flex items-center justify-center shrink-0 hover:brightness-105 disabled:opacity-50 transition"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
            {feedback && (
              <p
                className={`text-xs flex items-center gap-1.5 ${
                  status === 'success' ? 'text-[#C8FF00]' : 'text-rose-400'
                }`}
              >
                {status === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                <span>{feedback}</span>
              </p>
            )}
            <div className="pt-2 flex items-center gap-4 text-xs">
              <a
                href={storeSettings.socialLinks?.instagram || 'https://instagram.com'}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#F5F7FA]"
              >
                Instagram
              </a>
              <a
                href={storeSettings.socialLinks?.x || 'https://x.com'}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#F5F7FA]"
              >
                X / Twitter
              </a>
              <a
                href={storeSettings.socialLinks?.youtube || 'https://youtube.com'}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#F5F7FA]"
              >
                YouTube
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>© {new Date().getFullYear()} NOVA FORM. All rights reserved.</p>
          <p className="text-[#A1A8B0]">Objects for the next everyday.</p>
        </div>
      </div>
    </footer>
  );
}
