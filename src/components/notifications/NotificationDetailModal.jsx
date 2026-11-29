import React, { useEffect } from 'react';
import { X, Pin, ChevronRight, Clock, Users } from 'lucide-react';
import { getTypeMeta } from './NoticeCategories';

/** Card preview: the message without its blank lines, so a few lines of text show the actual words. */
export const noticePreview = (message = '') => String(message).replace(/\n\s*\n+/g, '\n').trim();

/** True when a notice is too long to show in full on its card (so the card shows "Read more"). */
export const isLongNotice = (message = '') =>
  String(message).length > 160 || String(message).split('\n').length > 3;

/**
 * The full notice in a popup: category, title, the whole message, who posted it and when.
 * onAction: the notice's "Proceed to view" button (optional).
 * audience: "All students" etc. (admin only).
 * actions: extra buttons in the footer (admin: pin / delete).
 */
export const NotificationDetailModal = ({ notif, onClose, onAction, audience, actions }) => {
  useEffect(() => {
    if (!notif) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [notif, onClose]);

  if (!notif) return null;
  const meta = getTypeMeta(notif.type);
  const Icon = meta.icon;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={notif.title}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[88vh] flex flex-col animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`max-w-full px-2 py-0.5 rounded-full text-[10px] font-extrabold border inline-flex items-center gap-1 ${meta.badgeBg}`}>
                <Icon className="w-3 h-3 shrink-0" />
                <span className="min-w-0 break-words">{meta.label}</span>
              </span>
              {notif.pinned && (
                <span className="px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-[10px] font-extrabold inline-flex items-center gap-1 border border-teal-300 dark:border-teal-800">
                  <Pin className="w-2.5 h-2.5 fill-current rotate-45" /> PINNED
                </span>
              )}
              {audience && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-semibold inline-flex items-center gap-1">
                  <Users className="w-3 h-3" /> {audience}
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug break-words">{notif.title}</h2>
            <p className="text-[11px] text-slate-400 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" /> {notif.time || 'Recently'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Full message */}
        <div className="px-5 py-4 overflow-y-auto flex-1">
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line break-words">
            {notif.message}
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {notif.authorAvatar ? (
              <img src={notif.authorAvatar} alt={notif.author} className="w-7 h-7 rounded-full object-cover shrink-0" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-300 font-bold flex items-center justify-center text-[10px] shrink-0">CT</div>
            )}
            <div className="min-w-0">
              <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs truncate">{notif.author}</span>
              <span className="text-[10px] text-slate-400 block truncate">{notif.authorRole || 'Faculty'}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {actions}
            {notif.actionView && onAction && (
              <button
                type="button"
                onClick={onAction}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0C6D7C] to-[#14B8A6] text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow-sm active:scale-95"
              >
                {notif.actionLabel || 'Proceed to View'} <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotificationDetailModal;
