import React, { useState, useEffect } from 'react';

// Reliable high-quality images from Unsplash representing the Grand Egyptian Museum and Pharaonic Heritage
// Used as initial placeholder until Airtable data loads
const DEFAULT_IMAGES = [
  // Statue of Ramses II (Iconic GEM Entrance)
  "https://images.unsplash.com/photo-1565060169308-3e4e963b6d43?q=80&w=1920&auto=format&fit=crop&fm=webp",
  // Great Pyramids (Giza Plateau Context)
  "https://images.unsplash.com/photo-1503177119275-0aa32b3a9368?q=80&w=1920&auto=format&fit=crop&fm=webp",
  // Temple Columns (Representative of Egyptian Halls)
  "https://images.unsplash.com/photo-1566993164-972175990267?q=80&w=1920&auto=format&fit=crop&fm=webp",
  // Golden Artifacts/Mask (Tutankhamun Context)
  "https://images.unsplash.com/photo-1544414349-3424d27195c6?q=80&w=1920&auto=format&fit=crop&fm=webp"
];

interface Props {
  images?: string[];
}

export const BackgroundSlideshow: React.FC<Props> = ({ images }) => {
  const [current, setCurrent] = useState(0);

  // Use provided images if available, otherwise use defaults
  const displayImages = images && images.length > 0 ? images : DEFAULT_IMAGES;

  useEffect(() => {
    // Reset current index to 0 when the source of images changes 
    // (e.g., from default to Airtable fetched)
    setCurrent(0);
  }, [displayImages.length]); // Depend on length change to detect array swap

  useEffect(() => {
    if (displayImages.length <= 1) return;
    
    const intervalTime = 5000;
    
    const timer = setInterval(() => {
      setCurrent((prev) => {
        const nextIndex = (prev + 1) % displayImages.length;
        
        // Performance: Preload the next image shortly before displaying
        // to prevent white flashes or loading spinners during transition
        const img = new Image();
        img.src = displayImages[nextIndex];
        
        return nextIndex;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [displayImages]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-black">
      {displayImages.map((src, index) => (
        <img
          key={`${src}-${index}`}
          src={src}
          alt="Egypt Historical Site"
          // Performance: Eager load the first image for LCP
          // Lazy load the rest to save bandwidth
          loading={index === 0 ? "eager" : "lazy"}
          fetchPriority={index === 0 ? "high" : "auto"}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[2000ms] ease-in-out`}
          style={{ 
            opacity: index === current ? 1 : 0,
            transform: index === current ? 'scale(1.05)' : 'scale(1)',
            transition: 'opacity 2s ease-in-out, transform 10s ease-out',
            willChange: 'opacity, transform' // GPU hint
          }}
        />
      ))}
      {/* Overlay to ensure text readability */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[3px]" />
    </div>
  );
};