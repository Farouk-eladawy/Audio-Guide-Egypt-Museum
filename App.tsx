import React, { useState, useEffect, useRef, useMemo } from 'react';
import { BackgroundSlideshow } from './components/BackgroundSlideshow';
import { TicketData, LanguageCode, AudioTrack, AudioSection, ToursData } from './types';
import { TRANSLATIONS } from './constants';
import { fetchAudioContent } from './services/contentService';
import { translateToursData } from './services/translationService';
import { verifyTicket } from './services/authService';
import { generateArtifactScript } from './services/aiService';

const App: React.FC = () => {
  // --- STATE ---
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [language, setLanguage] = useState<LanguageCode>(LanguageCode.EN);
  
  // Dynamic Content State
  const [toursContent, setToursContent] = useState<ToursData>({});
  
  // Auth State
  const [authStatus, setAuthStatus] = useState<'verifying' | 'valid' | 'invalid' | 'no_ticket'>('verifying');
  const [authMessage, setAuthMessage] = useState<string>('');
  const [isContentLoading, setIsContentLoading] = useState(true);
  const [translationStatus, setTranslationStatus] = useState<string>("");
  
  // Player State
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Layout State (Mobile Reading Mode)
  const [isScriptExpanded, setIsScriptExpanded] = useState(false);
  const scriptContainerRef = useRef<HTMLDivElement>(null);
  const mediaContainerRef = useRef<HTMLDivElement>(null); // Ref for background image animation
  const touchStartY = useRef<number>(0);

  // AI Script State
  const [aiScript, setAiScript] = useState<string>('');
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);

  // Resume State
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [savedState, setSavedState] = useState<{trackId: string, time: number} | null>(null);
  const [isResuming, setIsResuming] = useState(false);

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const isRTL = language === LanguageCode.AR;

  // --- INITIALIZATION ---

  useEffect(() => {
    const initAuth = async () => {
        const params = new URLSearchParams(window.location.search);
        const ticketIdFromUrl = params.get('ticketId');

        if (!ticketIdFromUrl) {
            setAuthStatus('no_ticket');
            setAuthMessage(language === LanguageCode.AR ? 'رابط غير صالح' : 'Invalid Link');
            setIsContentLoading(false);
            return;
        }

        try {
            const response = await verifyTicket(ticketIdFromUrl);
            if (response.success && response.ticket) {
                setTicket(response.ticket);
                if (response.ticket.language && Object.values(LanguageCode).includes(response.ticket.language as LanguageCode)) {
                    setLanguage(response.ticket.language as LanguageCode);
                }
                setAuthStatus('valid');
            } else {
                setAuthStatus('invalid');
                setIsContentLoading(false);
                setAuthMessage(response.message || 'Access Denied');
            }
        } catch (err) {
            setAuthStatus('invalid');
            setIsContentLoading(false);
            setAuthMessage('Connection Error');
        }
    };
    initAuth();
  }, []);

  // --- FETCH & TRANSLATE CONTENT ---
  useEffect(() => {
    if (authStatus !== 'valid') return;

    const loadContent = async () => {
      setIsContentLoading(true);
      setTranslationStatus("");
      
      const response = await fetchAudioContent();
      
      if (response.success && response.data) {
        let rawData = response.data;
        setTranslationStatus(language === LanguageCode.EN ? "Preparing..." : "Translating...");
        
        try {
           const translatedData = await translateToursData(rawData, language);
           rawData = translatedData;
        } catch (e) { console.error("Translation failed", e); }

        setToursContent(rawData);
      }
      setIsContentLoading(false);
      setTranslationStatus("");
    };
    loadContent();
  }, [language, authStatus]);

  // --- COMPUTED CONTENT (Flattened & Filtered) ---
  const allowedTours = useMemo<ToursData>(() => {
    if (!ticket) return {};
    const filtered: ToursData = {};
    // Filter tours based on ticket permissions
    Object.keys(toursContent).forEach(key => {
        const type = ticket.tourType || 'Both';
        if (type === 'Both' || type.toLowerCase() === key.toLowerCase()) {
            filtered[key] = toursContent[key];
        }
    });
    return filtered;
  }, [toursContent, ticket]);

  const allTracks = useMemo(() => {
      const tracks: AudioTrack[] = [];
      const values = Object.values(allowedTours) as AudioSection[][];
      values.forEach(sections => {
          sections.forEach(section => {
              tracks.push(...section.tracks);
          });
      });
      return tracks;
  }, [allowedTours]);

  // --- IMAGE MANAGEMENT ---
  const uniqueImages = useMemo(() => {
    if (!currentTrack?.images) return [];
    return Array.from(new Set(currentTrack.images)).filter((img: string) => img && img.trim().length > 0);
  }, [currentTrack]);

  const activeImageIndex = useMemo(() => {
    if (uniqueImages.length <= 1) return 0;
    if (!duration || duration === 0) return 0;
    const index = Math.floor((currentTime / duration) * uniqueImages.length);
    return Math.min(index, uniqueImages.length - 1);
  }, [currentTime, duration, uniqueImages.length]);


  // --- AI SCRIPT GENERATION / TRANSLATION ---
  useEffect(() => {
    const fetchScript = async () => {
      if (!currentTrack) {
        setAiScript('');
        setIsScriptExpanded(false); 
        return;
      }

      // Reset Media Container Styles when track changes
      if (mediaContainerRef.current) {
         mediaContainerRef.current.style.transform = 'none';
         mediaContainerRef.current.style.opacity = '1';
      }

      if (currentTrack.description && currentTrack.description.trim().length > 5) {
        setAiScript(currentTrack.description);
        return;
      }

      setIsGeneratingScript(true);
      setAiScript(''); 

      try {
        const script = await generateArtifactScript(
          currentTrack.title, 
          currentTrack.category, 
          language,
          currentTrack.description 
        );
        setAiScript(script);
      } catch (error) {
        console.error("Failed to generate script", error);
        setAiScript(currentTrack.description || "");
      } finally {
        setIsGeneratingScript(false);
      }
    };

    fetchScript();
  }, [currentTrack, language]);

  // Reset visual styles when script is collapsed
  useEffect(() => {
      if (!isScriptExpanded && mediaContainerRef.current) {
          mediaContainerRef.current.style.transition = 'all 0.5s ease-out';
          mediaContainerRef.current.style.transform = 'none';
          mediaContainerRef.current.style.opacity = '1';
          
          // Remove transition after it completes to allow instant scroll-updates
          setTimeout(() => {
              if (mediaContainerRef.current) {
                  mediaContainerRef.current.style.transition = 'none';
              }
          }, 500);
      }
  }, [isScriptExpanded]);


  // --- RESUME & AUTOPLAY ---
  useEffect(() => {
    if (authStatus === 'valid' && !isContentLoading && allTracks.length > 0) {
      const saved = localStorage.getItem('egypt_guide_progress');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          const trackExists = allTracks.find(t => t.id === parsed.trackId);
          if (trackExists) {
            setSavedState(parsed);
            setShowResumeModal(true);
          }
        } catch (e) { console.error(e); }
      }
    }
  }, [isContentLoading, allTracks, authStatus]);

  // --- PLAYER LOGIC ---
  useEffect(() => {
    if (audioRef.current && currentTrack) {
       if (!isResuming) {
          if (currentTrack.src && currentTrack.src.length > 0) {
              audioRef.current.src = currentTrack.src[0]; 
              audioRef.current.play()
                  .then(() => setIsPlaying(true))
                  .catch(e => {
                      if (e.name !== 'AbortError') console.warn("Auto-play blocked");
                      setIsPlaying(false);
                  });
          }
       } else {
           if (currentTrack.src && currentTrack.src.length > 0) {
               audioRef.current.src = currentTrack.src[0];
           }
       }
    } else if (audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
    }
  }, [currentTrack]);

  const handleTimeUpdate = () => {
      if(audioRef.current) {
          const time = audioRef.current.currentTime;
          setCurrentTime(time);
          setDuration(audioRef.current.duration || 0);

          if (currentTrack && Math.floor(time) % 5 === 0 && isPlaying) {
             localStorage.setItem('egypt_guide_progress', JSON.stringify({
               trackId: currentTrack.id,
               time: time
             }));
          }
      }
  };

  const handleLoadedMetadata = () => {
      if (audioRef.current && isResuming && savedState) {
          audioRef.current.currentTime = savedState.time;
          audioRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
          setIsResuming(false); 
          setSavedState(null);
      }
  };

  const togglePlay = () => {
      if(!audioRef.current || !currentTrack) return;
      if(isPlaying) { audioRef.current.pause(); } else { audioRef.current.play(); }
      setIsPlaying(!isPlaying);
  };
  
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (audioRef.current) {
          const time = parseFloat(e.target.value);
          audioRef.current.currentTime = time;
          setCurrentTime(time);
      }
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const min = Math.floor(time / 60);
    const sec = Math.floor(time % 60);
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  // --- NAVIGATION ---
  const getAdjacentTrack = (direction: 'next' | 'prev') => {
    if (!currentTrack || allTracks.length === 0) return null;
    const currentIndex = allTracks.findIndex(t => t.id === currentTrack.id);
    if (currentIndex === -1) return null;
    
    if (direction === 'next') return currentIndex < allTracks.length - 1 ? allTracks[currentIndex + 1] : null;
    return currentIndex > 0 ? allTracks[currentIndex - 1] : null;
  };

  const nextTrack = getAdjacentTrack('next');
  const prevTrack = getAdjacentTrack('prev');

  const handlePlayNext = () => nextTrack && setCurrentTrack(nextTrack);
  const handlePlayPrev = () => prevTrack && setCurrentTrack(prevTrack);
  
  const handleResume = () => {
    if (savedState) {
      const track = allTracks.find(t => t.id === savedState.trackId);
      if (track) {
        setIsResuming(true);
        setCurrentTrack(track);
      }
      setShowResumeModal(false);
    }
  };

  // --- INTERACTION LOGIC (Optimized GPU Swipe & Scroll) ---
  
  // 1. Scroll within content - Drives the Media Container Animation
  const handleScriptScroll = (e: React.UIEvent<HTMLDivElement>) => {
      const scrollTop = e.currentTarget.scrollTop;
      
      // We only animate the background if we have a ref to it
      if (mediaContainerRef.current) {
          // Calculate progress (0 to 1) over the first 400px of scroll
          const maxDistance = 400;
          const progress = Math.min(scrollTop / maxDistance, 1);
          
          // Calculate visual properties
          // Scale: 1.0 -> 0.9
          const scale = 1 - (progress * 0.1); 
          // Opacity: 1.0 -> 0.4
          const opacity = 1 - (progress * 0.6);
          // TranslateY: 0px -> -50px (Parallax effect moving up)
          const translateY = -(progress * 50);

          // Apply strictly via requestAnimationFrame for 60fps performance
          window.requestAnimationFrame(() => {
              if (mediaContainerRef.current) {
                  mediaContainerRef.current.style.transform = `scale(${scale}) translateY(${translateY}px)`;
                  mediaContainerRef.current.style.opacity = `${opacity}`;
              }
          });
      }
  };

  // 2. Gesture Handling for the "Handle" area
  const onTouchStart = (e: React.TouchEvent) => {
      touchStartY.current = e.touches[0].clientY;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
      const touchEndY = e.changedTouches[0].clientY;
      const diff = touchStartY.current - touchEndY; // Positive = Swipe Up, Negative = Swipe Down

      // Swipe Up (Expand)
      if (diff > 50 && !isScriptExpanded) {
          setIsScriptExpanded(true);
      }
      
      // Swipe Down (Collapse)
      if (diff < -50 && isScriptExpanded) {
          // Only collapse if we are at the top of the scroll container
          if (scriptContainerRef.current && scriptContainerRef.current.scrollTop <= 0) {
              setIsScriptExpanded(false);
          }
      }
  };

  const toggleLayout = () => {
      setIsScriptExpanded(!isScriptExpanded);
      if (isScriptExpanded && scriptContainerRef.current) {
          scriptContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
  };

  // --- RENDER ---
  if (authStatus === 'verifying' || isContentLoading) {
    return (
      <div className="min-h-screen bg-egypt-dark flex flex-col items-center justify-center relative">
        <BackgroundSlideshow />
        <div className="relative z-10 p-8 bg-black/60 backdrop-blur-xl rounded-2xl flex flex-col items-center border border-gold-500/30">
            <div className="w-12 h-12 border-4 border-gold-600 border-t-gold-300 rounded-full animate-spin mb-4"></div>
            <p className="text-gold-400 font-bold">{t.loading}</p>
            {translationStatus && <p className="text-xs text-gray-400 mt-2">{translationStatus}</p>}
        </div>
      </div>
    );
  }

  if (authStatus !== 'valid') {
     return <div className="text-center text-white mt-20">{authMessage}</div>;
  }

  return (
    <div key={language} className={`h-screen bg-egypt-dark flex overflow-hidden ${language === LanguageCode.AR ? 'font-cairo' : 'font-sans'}`} dir={isRTL ? 'rtl' : 'ltr'}>
      <audio 
          ref={audioRef} 
          onTimeUpdate={handleTimeUpdate} 
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => { if (nextTrack) handlePlayNext(); else setIsPlaying(false); }} 
      />

      {/* --- SIDEBAR NAVIGATION --- */}
      <aside 
          className={`
            fixed inset-0 z-50 w-full 
            lg:static lg:z-30 lg:w-[350px] lg:min-w-[350px] lg:shrink-0 lg:transform-none
            bg-egypt-panel/95 border-r border-gray-700/50 flex flex-col h-full 
            transition-transform duration-300 ease-in-out will-change-transform
            ${currentTrack ? 'translate-x-[-100%] rtl:translate-x-[100%]' : 'translate-x-0'}
          `}
      >
         <div className="p-6 border-b border-gray-700/50 bg-black/20">
            <h2 className="text-gold-400 font-bold uppercase text-xs tracking-wider mb-1">{t.welcomeTitle}</h2>
            <h1 className="text-xl font-bold text-white">{t.serviceAudio}</h1>
         </div>
         
         {/* Resume Modal */}
         {showResumeModal && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fadeIn">
                <div className="bg-egypt-panel p-6 rounded-2xl border border-gold-500/50 w-full max-w-xs text-center shadow-2xl">
                    <h3 className="text-lg text-white font-bold mb-4">{language === LanguageCode.AR ? 'استكمال الجولة السابقة؟' : 'Resume previous tour?'}</h3>
                    <div className="flex flex-col gap-2">
                      <button onClick={handleResume} className="bg-gold-500 hover:bg-gold-400 text-black py-2 px-4 rounded-lg font-bold transition-colors">
                          {language === LanguageCode.AR ? 'نعم، استكمال' : 'Yes, Resume'}
                      </button>
                      <button onClick={() => { setShowResumeModal(false); setSavedState(null); }} className="text-gray-400 hover:text-white py-2 text-sm">
                          {language === LanguageCode.AR ? 'لا، ابدأ من جديد' : 'No, Start Over'}
                      </button>
                    </div>
                </div>
            </div>
         )}
         
         {/* Track List */}
         <div className="flex-1 overflow-y-auto p-4 space-y-6 no-scrollbar">
            {Object.keys(allowedTours).length === 0 ? (
                <div className="text-center text-gray-500 mt-10">No tours available.</div>
            ) : (
                Object.entries(allowedTours).map(([tourName, sections]) => (
                    <div key={tourName} className="animate-fadeIn">
                        <h2 className="text-gold-500/80 font-bold text-lg mb-3 px-2 border-b border-gold-500/20 pb-1">{tourName}</h2>
                        <div className="space-y-4">
                            {(sections as AudioSection[]).map(section => (
                                <div key={section.id}>
                                    <h3 className="text-gray-400 text-xs font-bold uppercase mb-2 px-2 sticky top-0 bg-egypt-panel py-1 z-10">{t[section.titleKey] || section.titleKey}</h3>
                                    <div className="space-y-1">
                                        {section.tracks.map(track => (
                                            <button 
                                                key={track.id}
                                                onClick={() => { setIsResuming(false); setCurrentTrack(track); }}
                                                className={`
                                                    w-full text-left p-3 rounded-lg flex items-center gap-3 transition-all
                                                    ${currentTrack?.id === track.id 
                                                        ? 'bg-gradient-to-r from-gold-600 to-gold-500 text-black font-bold shadow-lg scale-[1.02]' 
                                                        : 'bg-gray-800/40 text-gray-300 hover:bg-gray-700 hover:text-white'}
                                                `}
                                            >
                                                <span className={`w-6 h-6 flex-shrink-0 rounded-full flex items-center justify-center text-xs font-mono ${currentTrack?.id === track.id ? 'bg-black/20' : 'bg-gray-700'}`}>
                                                    {track.order}
                                                </span>
                                                <span className="text-sm truncate leading-tight">{track.title}</span>
                                                {currentTrack?.id === track.id && (
                                                    <span className="ml-auto text-xs animate-pulse">▶</span>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ))
            )}
         </div>
      </aside>

      {/* --- MOBILE BACK BUTTON (Floating - Always Accessible) --- */}
      {currentTrack && (
        <button 
           onClick={() => { 
             setCurrentTrack(null); 
             setIsPlaying(false);
             setIsScriptExpanded(false);
           }} 
           className="lg:hidden fixed top-4 left-4 z-[100] bg-black/60 hover:bg-black/80 p-2 rounded-full text-white backdrop-blur-md border border-white/10 shadow-lg transition-transform active:scale-90"
           dir="ltr"
           aria-label="Close Player"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
        </button>
      )}

      {/* --- MAIN AREA --- */}
      <main className="flex-1 relative bg-black h-full overflow-hidden flex flex-col">
        {!currentTrack ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-10 text-center">
                <BackgroundSlideshow />
                <div className="relative z-10 max-w-2xl bg-black/40 backdrop-blur-md p-8 rounded-3xl border border-white/10">
                    <h2 className={`text-4xl md:text-5xl font-bold text-white mb-6 drop-shadow-lg ${language === LanguageCode.AR ? 'font-cairo' : ''}`}>
                        {t.welcomeTitle}
                    </h2>
                    <p className="text-xl text-gold-200 mb-8">{t.welcomeSubtitle}</p>
                    <div className="animate-bounce-slow text-gold-500">
                         <span className="text-sm uppercase tracking-widest border border-gold-500/50 px-4 py-2 rounded-full bg-gold-500/10">
                             {isRTL ? '← اختر محطة للبدء' : '← Select a track to start'}
                         </span>
                    </div>
                </div>
            </div>
        ) : (
            <div className="flex flex-col lg:flex-row h-full w-full relative z-30 animate-fadeIn bg-black">
                
                {/* 1. MEDIA CONTAINER (Image) */}
                {/* Mobile: Full Screen fixed | Desktop: Relative Flex */}
                <div 
                    ref={mediaContainerRef}
                    className={`
                        w-full h-full bg-black flex items-center justify-center overflow-hidden
                        fixed inset-0 z-0 lg:relative lg:flex-1 lg:z-auto
                        will-change-transform transform-gpu
                    `}
                >
                     {uniqueImages.length > 0 ? (
                        uniqueImages.map((img, idx) => (
                        <img 
                            key={idx}
                            src={img} 
                            loading={idx === activeImageIndex ? "eager" : "lazy"}
                            className={`
                                absolute inset-0 w-full h-full object-contain 
                                transition-opacity duration-700 ease-in-out
                                ${idx === activeImageIndex ? 'opacity-100' : 'opacity-0'}
                            `}
                            alt="Artifact" 
                        />
                        ))
                    ) : (
                        <img 
                            src={'https://placehold.co/800x600/1a1a1a/D4AF37/png?text=Audio+Guide'} 
                            className="w-full h-full object-contain"
                            alt="Artifact" 
                        />
                    )}

                    {/* Simple Gradient Overlay - Replaces expensive blur */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80 pointer-events-none" />

                    {/* Play Overlay */}
                    <div className={`absolute inset-0 flex items-center justify-center bg-black/20 z-10 transition-opacity duration-300 ${isPlaying ? 'opacity-0 hover:opacity-100' : 'opacity-100'} ${isScriptExpanded ? 'opacity-0 pointer-events-none' : ''}`}>
                            <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-none flex items-center justify-center text-white border border-white/20 shadow-xl cursor-pointer" onClick={(e) => { e.stopPropagation(); togglePlay(); }}>
                            {isPlaying ? (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" className={`h-8 w-8 ${isRTL ? 'mr-1' : 'ml-1'}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
                            )}
                            </div>
                    </div>

                    {/* Progress Bar (Mobile Only - Fixed at bottom of screen, behind sheet) */}
                    <div className="lg:hidden absolute bottom-[120px] left-4 right-4 h-1 bg-white/30 cursor-pointer z-10" onClick={(e) => e.stopPropagation()}>
                        <div className="h-full bg-gold-500" style={{width: `${(currentTime / (duration || 1)) * 100}%`}}></div>
                        <input 
                            type="range" 
                            min={0} 
                            max={duration || 100} 
                            value={currentTime} 
                            onChange={handleSeek} 
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer transform scale-y-[4]" 
                        />
                    </div>
                </div>

                {/* 2. SCRIPT/CONTENT CONTAINER - PERFORMANCE OPTIMIZED */}
                <div 
                    className={`
                        fixed bottom-0 left-0 right-0 z-40
                        w-full h-[75vh] bg-egypt-dark rounded-t-3xl shadow-[0_-5px_30px_rgba(0,0,0,0.8)]
                        will-change-transform transform transition-transform duration-500 cubic-bezier(0.32, 0.72, 0, 1)
                        
                        lg:static lg:h-full lg:w-[450px] lg:transform-none lg:rounded-none lg:shadow-none lg:flex lg:flex-col lg:border-l lg:border-white/10
                        
                        ${isScriptExpanded 
                            ? 'translate-y-0' 
                            : 'translate-y-[calc(100%-120px)]' // Show 120px header
                        }
                    `}
                >
                    {/* HANDLE (Touch Gestures - Mobile Only) */}
                    <div 
                        className="w-full flex justify-center pt-3 pb-1 lg:hidden cursor-grab active:cursor-grabbing touch-none" 
                        onClick={toggleLayout}
                        onTouchStart={onTouchStart}
                        onTouchEnd={onTouchEnd}
                    >
                        <div className="w-12 h-1.5 bg-gray-600 rounded-full" />
                    </div>

                    {/* HEADER / CONTROLS */}
                    <div className="px-6 py-2 border-b border-white/10 flex items-center justify-between shrink-0 bg-egypt-dark/95 lg:bg-transparent lg:border-none lg:pt-8 lg:px-8">
                         <button 
                            onClick={(e) => {
                                e.stopPropagation();
                                setCurrentTrack(null);
                                setIsPlaying(false);
                                setIsScriptExpanded(false);
                            }}
                            className="lg:hidden mr-3 p-2 -ml-2 text-gray-300 hover:text-white rounded-full hover:bg-white/10"
                            aria-label={t.back}
                         >
                            <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                         </button>

                         <div className="flex-1 min-w-0 pr-4">
                             <div className="text-gold-500 text-[10px] font-bold uppercase tracking-wider mb-1 truncate">{currentTrack.category}</div>
                             <h1 className="text-white font-bold text-lg lg:text-3xl leading-tight truncate lg:whitespace-normal">{currentTrack.title}</h1>
                             <div className="text-gray-400 text-xs mt-1 font-mono lg:hidden">{formatTime(currentTime)} / {formatTime(duration)}</div>
                         </div>
                         
                         {/* Mobile Controls */}
                         <div className="flex items-center gap-3 lg:hidden">
                            <button onClick={handlePlayPrev} disabled={!prevTrack} className="text-gray-400 hover:text-white disabled:opacity-30">
                                <svg xmlns="http://www.w3.org/2000/svg" className={`h-8 w-8 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                            </button>
                            <button onClick={togglePlay} className="w-10 h-10 bg-gold-500 rounded-full flex items-center justify-center text-black shadow-lg">
                                {isPlaying ? <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg> : <svg className="h-5 w-5 ml-0.5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>}
                            </button>
                            <button onClick={handlePlayNext} disabled={!nextTrack} className="text-gray-400 hover:text-white disabled:opacity-30">
                                <svg xmlns="http://www.w3.org/2000/svg" className={`h-8 w-8 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                            </button>
                         </div>
                    </div>

                    {/* Desktop Controls (Always visible on desktop) */}
                    <div className="hidden lg:flex px-8 py-6 items-center gap-6 border-b border-white/10 bg-egypt-dark/50">
                         <button onClick={togglePlay} className="w-14 h-14 bg-gold-500 rounded-full flex items-center justify-center text-black shadow-lg hover:scale-105 transition-transform">
                             {isPlaying ? <svg className="h-7 w-7" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg> : <svg className="h-7 w-7 ml-1" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>}
                         </button>
                         <div className="flex-1">
                             <div className="flex justify-between text-xs text-gray-400 mb-2 font-mono">
                                 <span>{formatTime(currentTime)}</span>
                                 <span>{formatTime(duration)}</span>
                             </div>
                             <div className="w-full h-1.5 bg-white/20 rounded-full cursor-pointer relative group">
                                 <div className="absolute inset-0 bg-gold-500 rounded-full" style={{width: `${(currentTime / (duration || 1)) * 100}%`}}></div>
                                 <input type="range" min={0} max={duration || 100} value={currentTime} onChange={handleSeek} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                             </div>
                             <div className="flex justify-center gap-8 mt-4">
                                <button onClick={handlePlayPrev} disabled={!prevTrack} className="text-gray-400 hover:text-white disabled:opacity-30"><svg className={`h-6 w-6 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
                                <button onClick={handlePlayNext} disabled={!nextTrack} className="text-gray-400 hover:text-white disabled:opacity-30"><svg className={`h-6 w-6 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg></button>
                             </div>
                         </div>
                    </div>

                    {/* SCRIPT CONTENT */}
                    <div 
                        ref={scriptContainerRef}
                        onScroll={handleScriptScroll}
                        className="flex-1 overflow-y-auto custom-scrollbar p-6 lg:px-8 pb-20 scroll-smooth"
                    >
                         <div className="prose prose-invert prose-lg max-w-none text-gray-200 leading-relaxed">
                            {/* AI SCRIPT */}
                            {isGeneratingScript ? (
                                <div className="flex items-center gap-3 text-gold-300 animate-pulse mt-4 p-5 bg-gold-900/20 rounded-xl border border-gold-500/20">
                                    <span className="text-2xl">✨</span>
                                    <span className="font-medium">{language === LanguageCode.AR ? 'جاري تحضير النص الصوتي...' : 'Preparing audio script...'}</span>
                                </div>
                            ) : aiScript ? (
                                <div className="mt-2 bg-black/20 backdrop-blur-none p-6 rounded-2xl border border-white/5">
                                    <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-4">
                                        <h3 className="text-gold-400 font-bold uppercase text-sm tracking-wider">
                                            {t.script}
                                        </h3>
                                        {!isScriptExpanded && (
                                            <button 
                                                onClick={() => setIsScriptExpanded(true)}
                                                className="flex items-center gap-2 text-xs font-bold text-gold-400 hover:text-white bg-gold-500/10 hover:bg-gold-500/20 border border-gold-500/20 px-3 py-1.5 rounded-lg transition-all active:scale-95 lg:hidden"
                                            >
                                                {t.readMore}
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                                                </svg>
                                            </button>
                                        )}
                                    </div>
                                    <p className="whitespace-pre-line leading-relaxed">{aiScript}</p>
                                    <div className="flex items-center gap-2 mt-6 text-xs text-gray-500 border-t border-white/10 pt-4">
                                        <span className="text-gold-500">✦</span>
                                        <span>Powered by Gemini AI</span>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-gray-500 italic mt-4">No description available.</p>
                            )}
                        </div>
                    </div>
                </div>

            </div>
        )}
      </main>
    </div>
  );
};

export default App;