/* Call once in src/index.js:   import registerSW from './registerSW';  registerSW();
   Only runs in production builds, and only where the browser supports service workers (needs https). */
export default function registerSW() {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* the app works the same without it */ });
  });
}
