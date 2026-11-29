import React, { useEffect, useState } from 'react';
import { Phone, Mail, Globe, MapPin, Send, MessageCircle, Save, Contact, RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SOCIAL_LINKS, hasContactInfo, socialUrl, safeWebUrl, telUrl, mailUrl } from '../../utils/contactInfo';

/* Small brand-coloured badges for each social page (simple shapes, not the official logos). */
const Badge = ({ className = '', children }) => (
  <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0 ${className}`}>{children}</span>
);

const SOCIAL_ICONS = {
  whatsapp: () => (
    <Badge className="bg-[#25D366] rounded-full">
      <MessageCircle className="w-[18px] h-[18px]" strokeWidth={2.5} />
    </Badge>
  ),
  linkedin: () => (
    <Badge className="bg-[#0A66C2]">
      <span className="text-[15px] font-black leading-none tracking-tight">in</span>
    </Badge>
  ),
  facebook: () => (
    <Badge className="bg-[#1877F2] rounded-full">
      <span className="text-[19px] font-black leading-none translate-y-[2px]">f</span>
    </Badge>
  ),
  instagram: () => (
    <Badge className="bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]">
      <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2">
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
      </svg>
    </Badge>
  ),
  youtube: () => (
    <Badge className="bg-[#FF0000]">
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
        <path d="M8 5.5v13l11-6.5z" />
      </svg>
    </Badge>
  ),
  x: () => (
    <Badge className="bg-black dark:bg-slate-700">
      <span className="text-[15px] font-black leading-none">X</span>
    </Badge>
  ),
  telegram: () => (
    <Badge className="bg-[#229ED9] rounded-full">
      <Send className="w-4 h-4 -translate-x-px translate-y-px" strokeWidth={2.5} />
    </Badge>
  )
};

/** One line of contact (icon + text), a link when it can be one. */
const ContactLine = ({ Icon, href, children, external }) => {
  const body = (
    <>
      <Icon className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
      <span className="min-w-0 break-words whitespace-pre-line">{children}</span>
    </>
  );
  const cls = 'flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200';
  return href ? (
    <a
      href={href}
      className={`${cls} hover:text-[#087F8C] dark:hover:text-teal-300`}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
};

/** Student: the admin's contact details, phone, email and social pages. */
export const GetInTouchCard = ({ info, className = '' }) => {
  if (!hasContactInfo(info)) return null;
  const socials = SOCIAL_LINKS.map((s) => ({ ...s, url: socialUrl(s.id, info.socials?.[s.id]) })).filter((s) => s.url);
  const website = safeWebUrl(info.website);
  return (
    <section
      aria-label={info.heading || 'Get in touch'}
      className={`p-5 rounded-3xl bg-white dark:bg-surface-darkCard border border-slate-200/80 dark:border-slate-800 shadow-subtle space-y-3.5 ${className}`}
    >
      <h3 className="font-extrabold text-base text-slate-900 dark:text-white break-words">{info.heading || 'Get in touch'}</h3>
      <div className="space-y-2.5">
        {info.phone && (
          <ContactLine Icon={Phone} href={telUrl(info.phone)}>
            {info.phone}
          </ContactLine>
        )}
        {info.email && (
          <ContactLine Icon={Mail} href={mailUrl(info.email)}>
            {info.email}
          </ContactLine>
        )}
        {info.website && (
          <ContactLine Icon={Globe} href={website} external>
            {info.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
          </ContactLine>
        )}
        {info.address && <ContactLine Icon={MapPin}>{info.address}</ContactLine>}
      </div>
      {socials.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {socials.map((s) => {
            const Icon = SOCIAL_ICONS[s.id];
            return (
              <a
                key={s.id}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                title={s.label}
                aria-label={s.label}
                className="rounded-lg hover:-translate-y-0.5 hover:shadow-md transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F8C]"
              >
                <Icon />
              </a>
            );
          })}
        </div>
      )}
    </section>
  );
};

const inputCls =
  'w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#087F8C]/20';

const Field = ({ label, children, hint }) => (
  <label className="block">
    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{label}</span>
    {children}
    {hint && <span className="block text-[10px] text-rose-500 mt-0.5">{hint}</span>}
  </label>
);

/** Admin: edit the contact details students see, with a live preview of their card. */
export const ContactInfoEditor = () => {
  const { contactInfo, updateContactInfo } = useApp();
  const [form, setForm] = useState(contactInfo);
  const saved = JSON.stringify(contactInfo);
  // Another device saved new details: show them (unless the admin is mid-edit)
  const [base, setBase] = useState(saved);
  useEffect(() => {
    if (saved !== base) {
      setForm((f) => (JSON.stringify(f) === base ? contactInfo : f));
      setBase(saved);
    }
  }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (fields) => setForm((f) => ({ ...f, ...fields }));
  const setSocial = (id, value) => setForm((f) => ({ ...f, socials: { ...(f.socials || {}), [id]: value } }));
  const dirty = JSON.stringify(form) !== saved;

  const emailBad = form.email && !mailUrl(form.email);
  const websiteBad = form.website && !safeWebUrl(form.website);
  const badSocial = (id) => form.socials?.[id] && !socialUrl(id, form.socials[id]);

  const submit = (e) => {
    e.preventDefault();
    if (emailBad || websiteBad || SOCIAL_LINKS.some((s) => badSocial(s.id))) return;
    updateContactInfo(form);
  };

  return (
    <div className="bg-white dark:bg-surface-darkCard rounded-3xl border border-slate-200 dark:border-slate-800 shadow-subtle p-5 sm:p-7 space-y-5">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-[#E6F4F6] dark:bg-[#0E353E] text-[#087F8C] dark:text-teal-300 flex items-center justify-center shrink-0">
          <Contact className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">Contact details for students</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Students see these on their profile page as a &ldquo;Get in touch&rdquo; card. Leave a field empty to hide it.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Card title">
              <input className={inputCls} maxLength={60} value={form.heading} onChange={(e) => set({ heading: e.target.value })} placeholder="Get in touch" />
            </Field>
            <Field label="Phone number">
              <input className={inputCls} type="tel" maxLength={40} value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+91 98xxxxxxxx" />
            </Field>
            <Field label="Email" hint={emailBad ? 'Enter a valid email, e.g. office@example.com' : ''}>
              <input className={inputCls} type="text" inputMode="email" maxLength={120} value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="office@example.com" />
            </Field>
            <Field label="Website" hint={websiteBad ? 'Enter a web address, e.g. example.com' : ''}>
              <input className={inputCls} maxLength={300} value={form.website} onChange={(e) => set({ website: e.target.value })} placeholder="example.com" />
            </Field>
          </div>
          <Field label="Address">
            <textarea className={inputCls} rows={2} maxLength={500} value={form.address} onChange={(e) => set({ address: e.target.value })} placeholder="Office address (optional)" />
          </Field>

          <div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">Social media &amp; chat</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SOCIAL_LINKS.map((s) => {
                const Icon = SOCIAL_ICONS[s.id];
                return (
                  <div key={s.id}>
                    <label className="flex items-center gap-2">
                      <Icon />
                      <span className="sr-only">{s.label}</span>
                      <input
                        className={inputCls}
                        maxLength={300}
                        value={form.socials?.[s.id] || ''}
                        onChange={(e) => setSocial(s.id, e.target.value)}
                        placeholder={s.placeholder}
                        aria-label={s.label}
                      />
                    </label>
                    {badSocial(s.id) && (
                      <span className="block text-[10px] text-rose-500 mt-0.5 ml-10">Paste the page link or a @handle</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {dirty && (
              <button
                type="button"
                onClick={() => setForm(contactInfo)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Undo changes
              </button>
            )}
            <button
              type="submit"
              disabled={!dirty}
              className="px-5 py-2.5 rounded-xl bg-[#087F8C] hover:bg-[#0C4E5B] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs inline-flex items-center gap-2 shadow-md shadow-teal-900/20"
            >
              <Save className="w-4 h-4" /> {dirty ? 'Save contact details' : 'Saved'}
            </button>
          </div>
        </form>

        {/* What students will see */}
        <div className="space-y-2">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Student preview</p>
          {hasContactInfo(form) ? (
            <GetInTouchCard info={form} className="!shadow-none bg-slate-50/60 dark:bg-slate-900/40" />
          ) : (
            <p className="p-5 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-400 text-center">
              Nothing to show yet. Fill in a phone number, email or a social link.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
