import React, { useState, useEffect } from 'react';

// Optimized URLs with width parameters for responsive loading
const getResponsiveUrl = (baseUrl: string, width: number) => {
    // Check if it's already a cloudinary URL with transforms, skip if so
    if (baseUrl.includes('cloudinary')) return baseUrl;
    // Unsplash optimization
    return `${baseUrl}&w=${width}&auto=format&fit=crop&q=80`;
};

const RAW_IMAGES = [
  "https://images.unsplash.com/photo-1565060169308-3e4e963b6d43?ixlib=rb-1.2.1",
  "https://images.unsplash.com/photo-1503177119275-0aa32b3a9368?ixlib=rb-1.2.1",
  "https://images.unsplash.com/photo-1566993164-972175990267?ixlib=rb-1.2.1",
  "https://images.unsplash.com/photo-1544414349-3424d27195c6?ixlib=rb-1.2.1"
];

interface Props {
  images?: string[];
}

export const BackgroundSlideshow: React.FC<Props> = ({ images }) => {
  const [current, setCurrent] = useState(0);

  // Use provided images if available, otherwise use defaults
  const sourceImages = images && images.length > 0 ? images : RAW_IMAGES;

  useEffect(() => {
    if (sourceImages.length <= 1) return;
    const nextIndex = (current + 1) % sourceImages.length;
    
    // Preload next image (Standard resolution)
    const img = new Image();
    img.src = getResponsiveUrl(sourceImages[nextIndex], 1200);
  }, [current, sourceImages]);

  useEffect(() => {
    setCurrent(0);
  }, [sourceImages.length]);

  useEffect(() => {
    if (sourceImages.length <= 1) return;
    
    const intervalTime = 5000;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % sourceImages.length);
    }, intervalTime);

    return () => clearInterval(timer);
  }, [sourceImages]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-black">
      {sourceImages.map((src, index) => {
        const isVisible = index === current;
        // Don't render images that are far from being shown to save DOM nodes/memory
        // Keep current, next, and previous in DOM
        const shouldRender = Math.abs(current - index) <= 1 || (current === 0 && index === sourceImages.length - 1) || (current === sourceImages.length - 1 && index === 0);

        if (!shouldRender) return null;

        // Generate responsive source set
        const srcSet = `
          ${getResponsiveUrl(src, 640)} 640w,
          ${getResponsiveUrl(src, 1200)} 1200w,
          ${getResponsiveUrl(src, 1920)} 1920w
        `;

        return (
          <img
            key={`${src}-${index}`}
            src={getResponsiveUrl(src, 1920)} // Fallback
            srcSet={srcSet}
            sizes="100vw"
            alt="Egypt Historical Site"
            loading={index === 0 ? "eager" : "lazy"}
            fetchPriority={index === 0 ? "high" : "auto"}
            decoding={index === 0 ? "sync" : "async"}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[2000ms] ease-in-out`}
            style={{ 
              opacity: isVisible ? 1 : 0,
              transform: isVisible ? 'scale(1.05)' : 'scale(1)',
              transition: 'opacity 2s ease-in-out, transform 10s ease-out',
              willChange: 'opacity, transform',
              pointerEvents: 'none'
            }}
          />
        );
      })}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[3px] pointer-events-none" />
    </div>
  );
};