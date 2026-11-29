// "Get in touch" details the admin sets for students (phone, email, social pages…).
// Stored as one settings item: { id: 'contactInfo', phone, whatsapp, email, website, address, socials: {...} }.
// Students read it (settings are read-only for them) and see it on their profile page.

export const CONTACT_SETTING_ID = 'contactInfo';

export const SOCIAL_LINKS = [
  { id: 'whatsapp', label: 'WhatsApp', placeholder: '+91 98xxxxxxxx or wa.me link', base: 'https://wa.me/' },
  { id: 'linkedin', label: 'LinkedIn', placeholder: 'linkedin.com/company/…', base: 'https://www.linkedin.com/in/' },
  { id: 'facebook', label: 'Facebook', placeholder: 'facebook.com/… or @page', base: 'https://www.facebook.com/' },
  { id: 'instagram', label: 'Instagram', placeholder: 'instagram.com/… or @handle', base: 'https://www.instagram.com/' },
  { id: 'youtube', label: 'YouTube', placeholder: 'youtube.com/@channel', base: 'https://www.youtube.com/@' },
  { id: 'x', label: 'X (Twitter)', placeholder: 'x.com/… or @handle', base: 'https://x.com/' },
  { id: 'telegram', label: 'Telegram', placeholder: 't.me/… or @channel', base: 'https://t.me/' }
];

export const EMPTY_CONTACT_INFO = {
  heading: 'Get in touch',
  phone: '',
  email: '',
  website: '',
  address: '',
  socials: {}
};

/** The admin's contact details from the synced settings list (blank fields when never set). */
export const resolveContactInfo = (settings) => {
  const item = (settings || []).find((s) => s?.id === CONTACT_SETTING_ID) || {};
  return {
    ...EMPTY_CONTACT_INFO,
    ...item,
    heading: String(item.heading || '').trim() || EMPTY_CONTACT_INFO.heading,
    socials: { ...(item.socials || {}) }
  };
};

/** True when the admin filled in at least one way to reach them. */
export const hasContactInfo = (info) =>
  !!(info?.phone || info?.email || info?.website || info?.address || Object.values(info?.socials || {}).some(Boolean));

/** Only web links (never javascript: etc.). Adds https:// to "example.com". */
export const safeWebUrl = (value) => {
  const v = String(value || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return ''; // another scheme: not allowed
  if (/^[^\s]+\.[^\s]+$/.test(v)) return `https://${v.replace(/^\/+/, '')}`;
  return '';
};

/** A social field as a link: a full URL, "site.com/…", or a handle like "@cohesiontech". */
export const socialUrl = (id, value) => {
  const v = String(value || '').trim();
  if (!v) return '';
  if (id === 'whatsapp') {
    const asUrl = safeWebUrl(v);
    if (asUrl && /[a-z]/i.test(v)) return asUrl;
    const digits = v.replace(/\D/g, '');
    return digits.length >= 8 ? `https://wa.me/${digits}` : '';
  }
  const asUrl = safeWebUrl(v);
  if (asUrl) return asUrl;
  const handle = v.replace(/^@/, '');
  if (!/^[\w.-]+$/.test(handle)) return '';
  const social = SOCIAL_LINKS.find((s) => s.id === id);
  return social ? `${social.base}${handle}` : '';
};

/** "tel:+918281…" from a phone number as typed. */
export const telUrl = (phone) => {
  const v = String(phone || '').trim();
  const digits = v.replace(/[^\d+]/g, '');
  return digits.replace(/\D/g, '').length >= 6 ? `tel:${digits}` : '';
};

export const mailUrl = (email) => {
  const v = String(email || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? `mailto:${v}` : '';
};
