// The admin login form only opens at this secret address (e.g. https://www.cohesiontech.in/Adi).
// Every other address shows the student Sign in / Register form, with no Admin tab.
export const ADMIN_LOGIN_PATH = '/Adi'; // matched in any case: /Adi, /adi, /ADI

/** True when the browser is at the admin login address (/Adi, any case, with or without a trailing /). */
export const isAdminLoginPath = () => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  return path === ADMIN_LOGIN_PATH.toLowerCase();
};

/**
 * After an admin signs out (or the session ends) on an /admin/... page, go back to /Adi so the
 * admin login form shows again. Other pages are left alone.
 */
export const returnAdminToLogin = () => {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.toLowerCase().startsWith('/admin')) {
    window.history.replaceState(null, '', ADMIN_LOGIN_PATH);
  }
};
