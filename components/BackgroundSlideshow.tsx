import React, { useState, useEffect } from 'react';

// Reliable high-quality images from Unsplash with WebP format for performance
const IMAGES = [
  "https://images.unsplash.com/photo-1572252009286-268acec5ca0a?q=80&w=1920&auto=format&fit=crop&fm=webp", // Sphinx
  "https://images.unsplash.com/photo-1544333306-db4865d09540?q=80&w=1920&auto=format&fit=crop&fm=webp", // Pyramids
  "https://images.unsplash.com/photo-1503177119275-0aa32b3a9368?q=80&w=1920&auto=format&fit=crop&fm=webp", // Columns
  "https://images.unsplash.com/photo-1566232675713-149179d7d43f?q=80&w=1920&auto=format&fit=crop&fm=webp", // Statues
  "https://images.unsplash.com/photo-1599528657662-79927d6d5d4d?q=80&w=1920&auto=format&fit=crop&fm=webp"  // Temple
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
        <img
          key={src}
          src={src}
          alt="Egypt Historical Site"
          // LCP Optimization: Eager load the first image with high priority
          // This fixes the 'Largest Contentful Paint image was not lazily loaded' audit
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