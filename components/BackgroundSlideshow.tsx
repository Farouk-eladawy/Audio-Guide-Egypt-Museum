import React, { useState, useEffect } from 'react';

// Placeholder images representing Egypt (Museum, Citadel, Antiquities)
// These simulate the content from the drive folder.
const IMAGES = [
  "https://images.unsplash.com/photo-1572252009286-268acec5ca0a?q=80&w=2070&auto=format&fit=crop", // Sphinx & Pyramids
  "https://images.unsplash.com/photo-1539768942893-daf53e448371?q=80&w=2070&auto=format&fit=crop", // Statues
  "https://images.unsplash.com/photo-1568684333877-4d39f2c871c9?q=80&w=2070&auto=format&fit=crop", // Temple
  "https://images.unsplash.com/photo-1590485038927-44df0e7b85e0?q=80&w=2070&auto=format&fit=crop", // Hieroglyphs
  "https://res.cloudinary.com/dqlurfwet/image/upload/v1766004827/Citadel-Egypt-768x499_jv4qzr.png"  // Citadel View
];

export const BackgroundSlideshow: React.FC = () => {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % IMAGES.length);
    }, 5000); // Switch every 5 seconds
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-black">
      {IMAGES.map((src, index) => (
        <div
          key={src}
          className={`absolute inset-0 bg-cover bg-center transition-opacity duration-[2000ms] ease-in-out`}
          style={{ 
            backgroundImage: `url(${src})`,
            opacity: index === current ? 1 : 0,
            transform: index === current ? 'scale(1.05)' : 'scale(1)', // Subtle zoom effect
            transition: 'opacity 2s ease-in-out, transform 10s ease-out'
          }}
        />
      ))}
      {/* Overlay to ensure text readability */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[3px]" />
    </div>
  );
};