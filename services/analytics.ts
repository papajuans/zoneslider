// Google Analytics 4. Set VITE_GA_MEASUREMENT_ID (e.g. G-XXXXXXXXXX) in .env to enable;
// without it everything here is a no-op.
const ID = (import.meta as any).env?.VITE_GA_MEASUREMENT_ID as string | undefined;

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function initAnalytics() {
  if (!ID || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    // gtag.js requires the `arguments` object itself, not an array
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', ID);

  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`;
  document.head.appendChild(s);
}

export function track(event: string, params?: Record<string, string | number | boolean>) {
  window.gtag?.('event', event, params);
}
