import type { ReactNode } from 'react';
import Footer from '@/navigation/user_layout/_sub_component/Footer';
import Header from '@/components/user/Header';
import MapComponent from '@/components/user/ui/mapComponent';
import { envConfig } from '@/envloader';
import { Clock, Mail, MapPin, Phone, Facebook, Instagram, Twitter, Linkedin } from 'lucide-react';

const TEAL = '#0A6C6D';

interface Detail {
  icon: ReactNode;
  label: string;
  value: string;
  href: string | null;
}

/** Only details that are configured (see `envConfig`) are shown. */
function buildDetails(): Detail[] {
  const { contactPhone, contactEmail, contactAddress, contactHours } = envConfig;
  const details: Array<Detail | null> = [
    contactPhone
      ? {
          icon: <Phone size={15} />,
          label: 'Phone',
          value: contactPhone,
          href: `tel:${contactPhone.replace(/[^\d+]/g, '')}`,
        }
      : null,
    contactEmail
      ? {
          icon: <Mail size={15} />,
          label: 'Email',
          value: contactEmail,
          href: `mailto:${contactEmail}`,
        }
      : null,
    contactAddress
      ? { icon: <MapPin size={15} />, label: 'Address', value: contactAddress, href: null }
      : null,
    contactHours
      ? { icon: <Clock size={15} />, label: 'Hours', value: contactHours, href: null }
      : null,
  ];
  return details.filter((detail): detail is Detail => detail !== null);
}

interface Social {
  icon: ReactNode;
  href: string;
  label: string;
}

function buildSocials(): Social[] {
  const { socialInstagram, socialTwitter, socialFacebook, socialLinkedin } = envConfig;
  const all: Array<Omit<Social, 'href'> & { href?: string }> = [
    { icon: <Instagram size={15} />, href: socialInstagram, label: 'Instagram' },
    { icon: <Twitter size={15} />, href: socialTwitter, label: 'Twitter' },
    { icon: <Facebook size={15} />, href: socialFacebook, label: 'Facebook' },
    { icon: <Linkedin size={15} />, href: socialLinkedin, label: 'LinkedIn' },
  ];
  return all.filter((social): social is Social => Boolean(social.href));
}

export default function ContactRhace() {
  const details = buildDetails();
  const socials = buildSocials();
  const address = envConfig.contactAddress;

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      <Header />

      <main className="w-full mt-24 max-w-6xl mx-auto px-6 py-16">
        <div className="mb-14 border-b border-gray-100 pb-10">
          <p
            className="text-[11px] tracking-[0.22em] uppercase mb-3 font-medium"
            style={{ color: TEAL }}
          >
            Get in Touch
          </p>
          <h1 className="text-4xl md:text-5xl font-light text-gray-900 mb-4 tracking-tight">
            Contact Us
          </h1>
          <p className="text-gray-400 text-base max-w-md leading-relaxed font-light">
            We'd love to hear from you. Reach out through any of the channels below.
          </p>
        </div>

        {details.length === 0 && socials.length === 0 ? (
          <p className="text-gray-500 text-sm">Contact details will be published here soon.</p>
        ) : (
          <div className={`grid grid-cols-1 gap-12 items-start ${address ? 'md:grid-cols-2' : ''}`}>
            {/* Left: Details + Socials */}
            <div className="flex flex-col w-full flex-1 gap-10">
              {details.length > 0 && (
                <div className="flex w-full flex-col gap-7">
                  {details.map(({ icon, label, value, href }) => (
                    <div key={label} className="flex items-start gap-4">
                      <div
                        className="mt-0.5 p-2 rounded-md flex-shrink-0"
                        style={{ backgroundColor: `${TEAL}12`, color: TEAL }}
                      >
                        {icon}
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.2em] text-gray-400 mb-1">
                          {label}
                        </p>
                        {href ? (
                          <a
                            href={href}
                            className="text-gray-700 text-sm font-medium whitespace-pre-line hover:opacity-60 transition-opacity"
                          >
                            {value}
                          </a>
                        ) : (
                          <p className="text-gray-700 text-sm font-medium whitespace-pre-line">
                            {value}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {details.length > 0 && socials.length > 0 && (
                <div className="border-t border-gray-100" />
              )}

              {socials.length > 0 && (
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-gray-400 mb-4">
                    Follow Us
                  </p>
                  <div className="flex gap-2">
                    {socials.map(({ icon, href, label }) => (
                      <a
                        key={label}
                        href={href}
                        aria-label={label}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-9 h-9 rounded-md border border-gray-200 flex items-center justify-center text-gray-400 transition-all duration-200 hover:border-[#0A6C6D] hover:bg-[#0A6C6D] hover:text-white"
                      >
                        {icon}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Map */}
            {address && <MapComponent address={address} />}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
