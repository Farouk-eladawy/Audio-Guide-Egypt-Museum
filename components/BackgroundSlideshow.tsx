import React, { useState, useEffect } from 'react';

// Reliable high-quality images from Unsplash with WebP format for performance
const DEFAULT_IMAGES = [
  "https://images.unsplash.com/photo-1539650116455-8efdbcc6cd8f?q=80&w=1920&auto=format&fit=crop&fm=webp", // Pyramids
  "https://images.unsplash.com/photo-1590845947698-8924d7409b56?q=80&w=1920&auto=format&fit=crop&fm=webp", // Sphinx
  "https://images.unsplash.com/photo-1568684333877-4d39f2c871c9?q=80&w=1920&auto=format&fit=crop&fm=webp", // Karnak Columns
  "https://images.unsplash.com/photo-1546271876-af603c72569f?q=80&w=1920&auto=format&fit=crop&fm=webp", // Statue
  "https://images.unsplash.com/photo-1669280677579-242250262149?q=80&w=1920&auto=format&fit=crop&fm=webp"  // Wall Art
];

interface Props {
  images?: string[];
}

export const BackgroundSlideshow: React.FC<Props> = ({ images }) => {
  const [current, setCurrent] = useState(0);

  // Use provided images if available and not empty, otherwise use defaults
  const displayImages = images && images.length > 0 ? images : DEFAULT_IMAGES;

  useEffect(() => {
    // Reset current index if images change (e.g., from default to fetched)
    setCurrent(0);
  }, [displayImages]);

  useEffect(() => {
    if (displayImages.length <= 1) return;
    
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % displayImages.length);
    }, 5000); // Switch every 5 seconds
    return () => clearInterval(timer);
  }, [displayImages]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-black">
      {displayImages.map((src, index) => (
        <img
          key={`${src}-${index}`}
          src={src}
          alt="Egypt Historical Site"
          // LCP Optimization: Eager load the first image with high priority
          loading={index === 0 ? "eager" : "lazy"}
          fetchPriority={index === 0 ? "high" : "auto"}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[2000ms] ease-in-out`}
          style={{ 
            opacity: index === current ? 1 : 0,
            transform: index === current ? 'scale(1.05)' : 'scale(1)',
            transition: 'opacity 2s ease-in-out, transform 10s ease-out'
          }}
        />
      ))}
      {/* Overlay to ensure text readability */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[3px]" />
    </div>
  );
};