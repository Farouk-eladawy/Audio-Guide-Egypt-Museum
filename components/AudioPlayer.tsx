import React, { useRef, useState, useEffect } from 'react';
import { AudioTrack, LanguageCode } from '../types';
import { TRANSLATIONS } from '../constants';

interface Props {
  currentTrack: AudioTrack | null;
  lang: LanguageCode;
  onNext: () => void;
  onPrev: () => void;
}

export const AudioPlayer: React.FC<Props> = ({ currentTrack, lang, onNext, onPrev }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [subTrackIndex, setSubTrackIndex] = useState(0);
  
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isRTL = lang === LanguageCode.AR;

  // Reset state when track changes (Main Track change)
  useEffect(() => {
    setCurrentImageIndex(0);
    setSubTrackIndex(0); // Always start from the first segment
    
    if (currentTrack && currentTrack.src.length > 0 && audioRef.current) {
      audioRef.current.src = currentTrack.src[0];
      audioRef.current.load(); // Ensure new source is loaded
      audioRef.current.play()
        .then(() => setIsPlaying(true))
        .catch(e => {
            if (e.name !== 'AbortError') console.error("Auto-play blocked:", e);
        });
    } else {
      setIsPlaying(false);
      setProgress(0);
    }
  }, [currentTrack]); // Only depend on currentTrack ID effectively

  // Handle Sub-Track transitions (Internal segments)
  useEffect(() => {
    if (currentTrack && subTrackIndex > 0 && audioRef.current) {
      if (subTrackIndex < currentTrack.src.length) {
        audioRef.current.src = currentTrack.src[subTrackIndex];
        audioRef.current.load();
        audioRef.current.play()
          .then(() => setIsPlaying(true))
          .catch(e => {
            if (e.name !== 'AbortError') console.error("Segment play blocked:", e);
          });
      }
    }
  }, [subTrackIndex]); // Only run when subTrackIndex changes internally

  // Image Slideshow Logic
  useEffect(() => {
    let interval: any;
    if (isPlaying && currentTrack?.images && currentTrack.images.length > 1) {
      interval = setInterval(() => {
        setCurrentImageIndex(prev => (prev + 1) % (currentTrack.images?.length || 1));
      }, 5000); // Change image every 5 seconds
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentTrack]);

  const togglePlay = () => {
    if (!audioRef.current || !currentTrack) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setProgress(audioRef.current.currentTime);
      if (!isNaN(audioRef.current.duration)) {
          setDuration(audioRef.current.duration);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (audioRef.current) {
      const time = parseFloat(e.target.value);
      audioRef.current.currentTime = time;
      setProgress(time);
    }
  };
  
  const handleLoadedMetadata = () => {
      if(audioRef.current) {
          setDuration(audioRef.current.duration);
      }
  }

  const handleEnded = () => {
    if (!currentTrack) return;

    // Check if there are more segments in this track
    if (subTrackIndex < currentTrack.src.length - 1) {
      setSubTrackIndex(prev => prev + 1);
    } else {
      // Track completely finished
      setIsPlaying(false);
      // Optional: Auto-advance to next main track?
      // onNext(); 
    }
  };

  if (!currentTrack) return null;

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const min = Math.floor(time / 60);
    const sec = Math.floor(time % 60);
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  // Get current image to display
  const displayImage = currentTrack.images && currentTrack.images.length > 0 
    ? currentTrack.images[currentImageIndex] 
    : 'https://placehold.co/600x400/1a1a1a/D4AF37/png?text=No+Image';

  const totalSegments = currentTrack.src.length;

  // --- EXPANDED VIEW (Full Screen Overlay) ---
  if (isExpanded) {
    return (
      <div className="fixed inset-0 z-50 bg-egypt-dark flex flex-col animate-fadeIn">
        <audio 
            ref={audioRef} 
            onTimeUpdate={handleTimeUpdate} 
            onEnded={handleEnded}
            onLoadedMetadata={handleLoadedMetadata}
        />
        
        {/* Top Bar */}
        <div className="absolute top-0 left-0 right-0 p-4 z-20 flex justify-between items-center bg-gradient-to-b from-black/80 to-transparent">
            <button 
              onClick={() => setIsExpanded(false)}
              className="bg-black/40 p-2 rounded-full text-white hover:bg-black/60 backdrop-blur-md"
            >
               <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
               </svg>
            </button>
            <span className="text-gold-400 font-bold uppercase text-xs tracking-widest bg-black/50 px-3 py-1 rounded-full backdrop-blur-md">
                {t.nowPlaying}
            </span>
        </div>

        {/* Main Image Display (Slideshow) */}
        <div className="flex-1 relative w-full h-full">
            {currentTrack.images?.map((img, idx) => (
               <div 
                 key={idx}
                 className="absolute inset-0 bg-contain bg-center bg-no-repeat transition-opacity duration-1000 ease-in-out"
                 style={{ 
                    backgroundImage: `url(${img})`,
                    opacity: idx === currentImageIndex ? 1 : 0
                 }}
               />
            ))}
             {/* Blurred Background for ambiance */}
             <div 
                className="absolute inset-0 bg-cover bg-center opacity-30 blur-3xl -z-10"
                style={{ backgroundImage: `url(${displayImage})` }}
             />
        </div>

        {/* Bottom Controls Area */}
        <div className="bg-egypt-panel/95 backdrop-blur-xl border-t border-gold-600/30 p-6 pb-12 rounded-t-3xl shadow-[0_-10px_40px_rgba(0,0,0,0.8)]" dir={isRTL ? 'rtl' : 'ltr'}>
           <div className="mb-6 text-center">
             <h2 className={`text-2xl font-bold text-white mb-2 ${lang === LanguageCode.AR ? 'font-cairo' : 'font-sans'}`}>
                 {currentTrack.title}
             </h2>
             {totalSegments > 1 && (
               <span className="text-xs text-gray-400 bg-black/30 px-2 py-1 rounded-full">
                 Part {subTrackIndex + 1} / {totalSegments}
               </span>
             )}
             {/* Pagination dots if multiple images */}
             {currentTrack.images && currentTrack.images.length > 1 && (
                 <div className="flex justify-center gap-2 mt-2">
                     {currentTrack.images.map((_, idx) => (
                         <div 
                           key={idx} 
                           className={`h-1.5 rounded-full transition-all ${idx === currentImageIndex ? 'w-6 bg-gold-500' : 'w-1.5 bg-gray-600'}`}
                         />
                     ))}
                 </div>
             )}
           </div>

           {/* Progress */}
           <div className="mb-2 flex justify-between text-xs text-gray-400 font-mono px-1">
             <span>{formatTime(progress)}</span>
             <span>{formatTime(duration)}</span>
           </div>
           <div className="mb-8 relative w-full h-2 bg-gray-700 rounded-full group">
                 <input 
                    type="range"
                    min={0}
                    max={duration || 100}
                    value={progress}
                    onChange={handleSeek}
                    className="absolute w-full h-full opacity-0 z-20 cursor-pointer"
                 />
                 <div 
                    className="absolute top-0 bottom-0 bg-gold-500 rounded-full z-10"
                    style={{ [isRTL ? 'right' : 'left']: 0, width: `${(progress / (duration || 1)) * 100}%` }}
                 />
                 <div 
                    className="absolute top-1/2 -mt-1.5 w-3 h-3 bg-white rounded-full shadow-md z-10 transition-all scale-0 group-hover:scale-100"
                    style={{ [isRTL ? 'right' : 'left']: `${(progress / (duration || 1)) * 100}%` }}
                 />
           </div>

           {/* Control Buttons */}
           <div className="flex justify-evenly items-center">
              <button onClick={onPrev} className="p-4 text-gray-300 hover:text-white transition-colors hover:bg-white/5 rounded-full">
                <svg xmlns="http://www.w3.org/2000/svg" className={`h-10 w-10 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                </svg>
              </button>

              <button 
                onClick={togglePlay} 
                className="w-20 h-20 flex items-center justify-center bg-gold-500 hover:bg-gold-400 text-black rounded-full shadow-2xl transition-transform hover:scale-105"
              >
                {isPlaying ? (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className={`h-10 w-10 ${isRTL ? 'mr-2' : 'ml-2'}`} viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                  </svg>
                )}
              </button>

              <button onClick={onNext} className="p-4 text-gray-300 hover:text-white transition-colors hover:bg-white/5 rounded-full">
                <svg xmlns="http://www.w3.org/2000/svg" className={`h-10 w-10 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                </svg>
              </button>
           </div>
        </div>
      </div>
    );
  }

  // --- MINIMIZED VIEW (Bottom Bar) ---
  return (
    <div 
        className="fixed bottom-0 left-0 right-0 bg-egypt-panel/95 backdrop-blur-lg border-t border-gold-600/30 p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.5)] z-40 transition-transform duration-300"
        dir={isRTL ? 'rtl' : 'ltr'}
    >
      <audio 
        ref={audioRef} 
        onTimeUpdate={handleTimeUpdate} 
        onEnded={handleEnded}
        onLoadedMetadata={handleLoadedMetadata}
      />
      
      <div className="max-w-3xl mx-auto w-full flex items-center gap-3">
        {/* Track Thumbnail (Click to Expand) */}
        <div 
          onClick={() => setIsExpanded(true)}
          className="relative w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 cursor-pointer border border-gold-500/30 group"
        >
             <img src={displayImage} alt="Track" className="w-full h-full object-cover group-hover:opacity-80 transition-opacity" />
             <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
             </div>
        </div>

        {/* Info & Progress */}
        <div className="flex-1 min-w-0 flex flex-col justify-center cursor-pointer" onClick={() => setIsExpanded(true)}>
            <h3 className={`text-white font-bold text-sm truncate ${lang === LanguageCode.AR ? 'font-cairo' : 'font-sans'}`}>
              {currentTrack.title}
            </h3>
            <div className="flex items-center gap-2">
                <span className="text-xs text-gold-400 truncate">{t.nowPlaying}</span>
                {totalSegments > 1 && (
                    <span className="text-[10px] bg-gold-600/20 text-gold-200 px-1 rounded">Part {subTrackIndex + 1}/{totalSegments}</span>
                )}
            </div>
             {/* Mini Progress */}
             <div className="w-full h-1 bg-gray-700 rounded-full overflow-hidden mt-1">
                 <div className="h-full bg-gold-500" style={{ width: `${(progress / (duration || 1)) * 100}%` }} />
             </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 sm:gap-4">
          <button onClick={onPrev} className="hidden sm:block p-2 text-gray-400 hover:text-white">
            <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>

          <button 
            onClick={togglePlay} 
            className="w-10 h-10 flex items-center justify-center bg-gold-500 hover:bg-gold-400 text-black rounded-full shadow-lg"
          >
            {isPlaying ? (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isRTL ? 'mr-0.5' : 'ml-0.5'}`} viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
              </svg>
            )}
          </button>

          <button onClick={onNext} className="p-2 text-gray-400 hover:text-white">
            <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};