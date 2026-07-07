import { useState, useEffect } from 'react';

export function useRouter() {
  return {
    push: (url) => {
      let resolved = url || '/';
      if (resolved.startsWith('/') && !resolved.startsWith('#')) {
        resolved = '#' + resolved;
      }
      window.location.hash = resolved;
    },
    replace: (url) => {
      let resolved = url || '/';
      if (resolved.startsWith('/') && !resolved.startsWith('#')) {
        resolved = '#' + resolved;
      }
      window.location.hash = resolved;
    },
    back: () => {
      window.history.back();
    },
    prefetch: () => {}
  };
}

export function usePathname() {
  const [hash, setHash] = useState(window.location.hash || '#/');

  useEffect(() => {
    const handleHashChange = () => {
      setHash(window.location.hash || '#/');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const path = hash.replace(/^#/, '');
  return path || '/';
}

export function useParams() {
  const [hash, setHash] = useState(window.location.hash || '');

  useEffect(() => {
    const handleHashChange = () => {
      setHash(window.location.hash || '');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const match = hash.match(/\/reports\/([a-zA-Z0-9_\-]+)/);
  return { id: match ? match[1] : '' };
}
