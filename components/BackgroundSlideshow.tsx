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

  // Performance: Preload the next image whenever 'current' changes.
  // This ensures the asset is fetched while the current one is displayed, 
  // preventing white flashes during the transition.
  useEffect(() => {
    if (displayImages.length <= 1) return;
    const nextIndex = (current + 1) % displayImages.length;
    const img = new Image();
    img.src = displayImages[nextIndex];
  }, [current, displayImages]);

  useEffect(() => {
    // Reset current index to 0 when the source of images changes 
    setCurrent(0);
  }, [displayImages.length]); // Depend on length change to detect array swap

  useEffect(() => {
    if (displayImages.length <= 1) return;
    
    const intervalTime = 5000;
    
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % displayImages.length);
    }, intervalTime);

    return () => clearInterval(timer);
  }, [displayImages]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-black">
      {displayImages.map((src, index) => {
        // Eager load the current image and the next one to ensure smooth transition.
        // Lazy load others to save bandwidth.
        const isEager = index === current || index === (current + 1) % displayImages.length;
        
        return (
          <img
            key={`${src}-${index}`}
            src={src}
            alt="Egypt Historical Site"
            // Dynamic loading attribute based on proximity to current index
            loading={isEager ? "eager" : "lazy"}
            fetchPriority={index === current ? "high" : "auto"}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[2000ms] ease-in-out`}
            style={{ 
              opacity: index === current ? 1 : 0,
              transform: index === current ? 'scale(1.05)' : 'scale(1)',
              transition: 'opacity 2s ease-in-out, transform 10s ease-out',
              willChange: 'opacity, transform', // GPU hint optimization
              pointerEvents: 'none'
            }}
          />
        );
      })}
      {/* Overlay to ensure text readability */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[3px] pointer-events-none" />
    </div>
  );
};