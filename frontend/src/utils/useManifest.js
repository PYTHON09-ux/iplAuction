import { useEffect } from 'react';

/* Points the page's <link rel="manifest"> at another manifest while this page is open, so that installing
   from the team portal creates an app that opens the team portal (not the admin login).
   useManifest('/manifest-team.json') */
export default function useManifest(href) {
  useEffect(() => {
    let link = document.querySelector('link[rel="manifest"]');
    const created = !link;
    if (!link) { link = document.createElement('link'); link.rel = 'manifest'; document.head.appendChild(link); }
    const prev = link.getAttribute('href');
    link.setAttribute('href', href);
    return () => { if (created) link.remove(); else if (prev) link.setAttribute('href', prev); };
  }, [href]);
}
