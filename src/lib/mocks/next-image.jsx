import React from 'react';

export default function Image({ src, alt, ...props }) {
  const { width, height, priority, ...rest } = props;
  return (
    <img 
      src={src} 
      alt={alt} 
      width={width}
      height={height}
      {...rest} 
    />
  );
}
