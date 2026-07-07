import React from 'react';

export default function Link({ href, children, ...props }) {
  // Convert standard Next.js paths to hash paths for SPA router compatibility
  let resolvedHref = href || '#/';
  if (typeof resolvedHref === 'string' && resolvedHref.startsWith('/') && !resolvedHref.startsWith('//')) {
    resolvedHref = '#' + resolvedHref;
  }

  const handleClick = (e) => {
    e.preventDefault();
    window.location.hash = String(resolvedHref).replace(/^#+/, '#');
  };

  return (
    <a href={resolvedHref} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}
