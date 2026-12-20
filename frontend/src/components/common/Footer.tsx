import { newsAPI } from '../../services/api';
import { toast } from 'sonner';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail } from 'lucide-react';

const Footer: React.FC = () => {
  const [email, setEmail] = useState('');

  const [sending, setSending] = useState(false);
  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    try {
      const { data } = await newsAPI.subscribe(email);
      toast.success(data.message); setEmail('');
    } catch (error: any) { toast.error(error.response?.data?.message || 'Unable to send confirmation. Please try again.'); }
    finally { setSending(false); }
  };

  return (
    <footer className="bg-[#0F2942] text-white">
      <div className="max-w-[1280px] mx-auto px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
          {/* Brand Column */}
          <div>
            <Link to="/" className="flex items-center gap-3 mb-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 shadow-sm">
                <img src="/logo.png" alt="PropPulse" loading="lazy" decoding="async" width="36" height="36" className="h-8 w-8 object-contain" />
              </span>
              <span className="font-manrope text-2xl font-extrabold tracking-tight leading-none">
                <span className="text-white">Prop</span>
                <span className="text-[#0D9488]">Pulse</span>
              </span>
            </Link>
            <p className="font-manrope font-extralight text-[#9ca3af] text-sm leading-relaxed mb-6">
              Curated real estate platform connecting you directly with verified homes for sale and rent across India.
            </p>

          </div>

          {/* Quick Links Column */}
          <div>
            <h4 className="font-syne font-bold text-white text-lg mb-6">Quick Links</h4>
            <ul className="space-y-3">
              <li>
                <Link to="/properties" className="font-manrope font-extralight text-[#9ca3af] text-sm hover:text-white hover:pl-2 transition-all inline-block">
                  Browse Properties
                </Link>
              </li>
              <li>
                <Link to="/about" className="font-manrope font-extralight text-[#9ca3af] text-sm hover:text-white hover:pl-2 transition-all inline-block">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="font-manrope font-extralight text-[#9ca3af] text-sm hover:text-white hover:pl-2 transition-all inline-block">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Info Column */}
          <div>
            <h4 className="font-syne font-bold text-white text-lg mb-6">Contact Info</h4>
            <ul className="space-y-4">
              <li>
                <a href="https://maps.google.com" target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 font-manrope font-extralight text-[#9ca3af] text-sm hover:text-white transition-[color] group">
                  <MapPin className="w-5 h-5 mt-0.5 flex-shrink-0 text-[#0D9488]" />
                  <span className="leading-relaxed">
                    502, Devpath Building,<br />
                    Near Torrent Lab,<br />
                    Ashram Road, Ahmedabad
                  </span>
                </a>
              </li>
              <li>
                <a href="tel:+917350484629" className="flex items-center gap-3 font-manrope font-extralight text-[#9ca3af] text-sm hover:text-white transition-[color]">
                  <Phone className="w-5 h-5 flex-shrink-0 text-[#0D9488]" />
                  <span>+91 73504 84629</span>
                </a>
              </li>
              <li>
                <a href="mailto:hello@proppulse.com" className="flex items-center gap-3 font-manrope font-extralight text-[#9ca3af] text-sm hover:text-white transition-[color]">
                  <Mail className="w-5 h-5 flex-shrink-0 text-[#0D9488]" />
                  <span>hello@proppulse.com</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Newsletter Column */}
          <div>
            <h4 className="font-syne font-bold text-white text-lg mb-6">Stay Updated</h4>
            <p className="font-manrope font-extralight text-[#9ca3af] text-sm mb-4 leading-relaxed">
              Subscribe to our newsletter for the latest listings, market insights, and exclusive offers.
            </p>
            <form onSubmit={handleNewsletterSubmit} className="space-y-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-label="Newsletter email address"
                placeholder="Your email address"
                className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-lg px-4 py-3 font-manrope font-extralight text-sm text-white placeholder:text-[#475569] focus:outline-none focus:border-[#0D9488] transition-[border-color]"
                required
              />
              <button 
                type="submit" disabled={sending}
                className="w-full bg-[#0D9488] hover:bg-[#0F766E] text-white font-manrope font-bold text-sm px-4 py-3 rounded-lg transition-all shadow-lg hover:shadow-xl"
              >
                {sending ? 'Sending…' : 'Subscribe'}
              </button>
            </form>
            <p className="font-manrope font-extralight text-[#475569] text-xs mt-3">
              We respect your privacy. Unsubscribe anytime.
            </p>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-[rgba(255,255,255,0.1)] pt-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="font-manrope font-extralight text-[#475569] text-sm text-center md:text-left">
              © 2026 PropPulse. All rights reserved.
            </p>
            <div className="flex flex-wrap justify-center gap-6">
              <Link to="/privacy" className="text-sm text-[#9ca3af]">Data use</Link>
              <Link to="/terms" className="text-sm text-[#9ca3af]">Project terms</Link>
              <a href="/sitemap.xml" className="font-manrope font-extralight text-[#475569] text-sm hover:text-white transition-[color]">
                Sitemap
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;