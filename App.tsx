import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import { BackgroundSlideshow } from './components/BackgroundSlideshow';
import { TicketData, LanguageCode, AudioTrack, AudioSection, ToursData } from './types';
import { TRANSLATIONS } from './constants';
import { fetchAudioContent } from './services/contentService';
import { translateToursData } from './services/translationService';
import { verifyTicket } from './services/authService';
import { Login } from './components/Login';

// Lazy load heavy AI components
const AIAssistant = React.lazy(() => import('./components/AIAssistant').then(module => ({ default: module.AIAssistant })));

const App: React.FC = () => {
  // --- STATE ---
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [language, setLanguage] = useState<LanguageCode>(LanguageCode.EN);
  
  // Dynamic Content State
  const [toursContent, setToursContent] = useState<ToursData>({});
  const [backgroundImages, setBackgroundImages] = useState<string[]>([]);
  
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
  const [volume, setVolume] = useState(1); // Default volume 100%
  const [lastVolume, setLastVolume] = useState(1); // To restore volume after unmute
  
  // View State (Mobile)
  const [isPlayerVisible, setIsPlayerVisible] = useState(false);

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

  // Help Modal State
  const [showHelpModal, setShowHelpModal] = useState(false);

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const isRTL = language === LanguageCode.AR;

  // --- INITIALIZATION ---

  useEffect(() => {
    const initAuth = async () => {
        const params = new URLSearchParams(window.location.search);
        let ticketId = params.get('ticketId');

        // PWA / App Mode: If no URL param, check LocalStorage
        if (!ticketId) {
            ticketId = localStorage.getItem('egypt_guide_ticket_id');
        }

        if (!ticketId) {
            setAuthStatus('no_ticket');
            // Don't set error message here, we want to show the clean Login screen
            setIsContentLoading(false);
            return;
        }

        try {
            const response = await verifyTicket(ticketId);
            if (response.success && response.ticket) {
                setTicket(response.ticket);
                if (response.ticket.language && Object.values(LanguageCode).includes(response.ticket.language as LanguageCode)) {
                    setLanguage(response.ticket.language as LanguageCode);
                }
                
                // Save verified ticket for future app launches
                localStorage.setItem('egypt_guide_ticket_id', response.ticket.ticketId);
                setAuthStatus('valid');
            } else {
                // If stored ticket is invalid/expired, clear it so user sees Login screen next time
                if (!params.get('ticketId')) {
                    localStorage.removeItem('egypt_guide_ticket_id');
                    setAuthStatus('no_ticket'); // Show login screen
                } else {
                    setAuthStatus('invalid'); // Show error for invalid URL link
                    setAuthMessage(response.message || 'Access Denied');
                }
                setIsContentLoading(false);
            }
        } catch (err) {
            setAuthStatus('invalid');
            setIsContentLoading(false);
            setAuthMessage('Connection Error');
        }
    };
    initAuth();
  }, []);

  // Handler for successful login via the Login Component
  const handleLoginSuccess = (newTicket: TicketData, selectedLang: LanguageCode) => {
      setTicket(newTicket);
      setLanguage(selectedLang);
      setAuthStatus('valid');
      
      // Persist login
      localStorage.setItem('egypt_guide_ticket_id', newTicket.ticketId);
      
      // Update URL cleanly without reload (optional, improves shareability)
      const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname + '?ticketId=' + newTicket.ticketId;
      window.history.pushState({path: newUrl}, '', newUrl);
  };

  // --- FETCH & TRANSLATE CONTENT ---
  useEffect(() => {
    if (authStatus !== 'valid') return;

    const loadContent = async () => {
      setIsContentLoading(true);
      setTranslationStatus("");
      
      const response = await fetchAudioContent();
      
      if (response.success && response.data) {
        let rawData = response.data;
        // Set background images if available
        if (response.backgroundImages && response.backgroundImages.length > 0) {
            setBackgroundImages(response.backgroundImages);
        }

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

  // --- COMPUTED CONTENT (SMART FILTERING) ---
  const allowedTours = useMemo<ToursData>(() => {
    if (!ticket || !toursContent) return {};
    
    const filtered: ToursData = {};
    const userType = (ticket.tourType || 'Both').toLowerCase();
    
    // Iterate through all available content and only keep what matches the ticket
    // This makes the UI cleaner and faster by removing irrelevant sections
    Object.keys(toursContent).forEach(key => {
        const contentKey = key.toLowerCase();
        
        // Logic: 
        // 1. If ticket is 'both', show everything.
        // 2. If ticket is 'museum', show keys containing 'museum'.
        // 3. If ticket is 'citadel', show keys containing 'citadel'.
        
        let isAllowed = false;
        
        if (userType === 'both' || userType === '') {
            isAllowed = true;
        } else if (userType.includes('museum') && contentKey.includes('museum')) {
            isAllowed = true;
        } else if (userType.includes('citadel') && contentKey.includes('citadel')) {
            isAllowed = true;
        } else if (contentKey.includes('general')) {
             // Always allow 'General' sections if they exist
             isAllowed = true;
        }

        if (isAllowed) {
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
              // Avoid spread operator on unknown/generic types
              if (section.tracks && Array.isArray(section.tracks)) {
                  section.tracks.forEach(track => tracks.push(track));
              }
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
        // Dynamic import to avoid bundling AI SDK in main chunk
        const aiModule = await import('./services/aiService');
        const script = await aiModule.generateArtifactScript(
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
      // Only perform animation reset on mobile where expand/collapse is relevant
      const isMobile = window.innerWidth < 1024;
      if (isMobile && !isScriptExpanded && mediaContainerRef.current) {
          mediaContainerRef.current.style.transition = 'all 0.5s cubic-bezier(0.32, 0.72, 0, 1)';
          mediaContainerRef.current.style.transform = 'none';
          mediaContainerRef.current.style.opacity = '1';
          
          setTimeout(() => {
              if (mediaContainerRef.current) {
                  mediaContainerRef.current.style.transition = 'none';
              }
          }, 500);
      }
  }, [isScriptExpanded]);
  
  // Ensure Desktop styles are reset on resize
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024 && mediaContainerRef.current) {
        mediaContainerRef.current.style.transform = 'none';
        mediaContainerRef.current.style.opacity = '1';
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);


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
       // Apply current volume
       audioRef.current.volume = volume;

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
  
  // Update volume on audio element when volume state changes
  useEffect(() => {
      if (audioRef.current) {
          audioRef.current.volume = volume;
      }
  }, [volume]);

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

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newVol = parseFloat(e.target.value);
      setVolume(newVol);
      if (newVol > 0) setLastVolume(newVol);
  };

  const toggleMute = () => {
      if (volume > 0) {
          setVolume(0);
      } else {
          setVolume(lastVolume || 1);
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
  // Optimize: Use small images for preview controls
  const getPreviewImage = (track: AudioTrack | null) => {
      if (!track?.images?.[0]) return 'https://placehold.co/100x100/333/gold/png?text=Audio';
      // If cloudinary, request small thumbnail
      if (track.images[0].includes('cloudinary')) return track.images[0].replace('f_auto,q_auto', 'f_auto,q_auto,w_100');
      return track.images[0];
  }
  const nextTrackImage = getPreviewImage(nextTrack);
  const prevTrackImage = getPreviewImage(prevTrack);

  const handlePlayNext = () => nextTrack && setCurrentTrack(nextTrack);
  const handlePlayPrev = () => prevTrack && setCurrentTrack(prevTrack);
  
  const handleResume = () => {
    if (savedState) {
      const track = allTracks.find(t => t.id === savedState.trackId);
      if (track) {
        setIsResuming(true);
        setCurrentTrack(track);
        setIsPlayerVisible(true);
      }
      setShowResumeModal(false);
    }
  };

  // --- INTERACTION LOGIC ---
  
  const handleScriptScroll = (e: React.UIEvent<HTMLDivElement>) => {
      // Disable background animation on Desktop/Wide screens
      if (window.innerWidth >= 1024) return;

      const scrollTop = e.currentTarget.scrollTop;
      
      // Animate background image based on scroll
      if (mediaContainerRef.current) {
          const maxDistance = 300;
          const progress = Math.min(scrollTop / maxDistance, 1);
          const scale = 1 - (progress * 0.1); 
          const opacity = 1 - (progress * 0.7);
          const translateY = -(progress * 80);

          window.requestAnimationFrame(() => {
              if (mediaContainerRef.current) {
                  mediaContainerRef.current.style.transform = `scale(${scale}) translateY(${translateY}px)`;
                  mediaContainerRef.current.style.opacity = `${opacity}`;
              }
          });
      }
  };

  const onTouchStart = (e: React.TouchEvent) => {
      touchStartY.current = e.touches[0].clientY;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
      const touchEndY = e.changedTouches[0].clientY;
      const diff = touchStartY.current - touchEndY; // Positive = Swipe Up (Expand), Negative = Swipe Down (Collapse)

      // Swipe Up (Expand)
      // Works anywhere on the sheet
      if (diff > 50 && !isScriptExpanded) {
          setIsScriptExpanded(true);
      }
      
      // Swipe Down (Collapse)
      if (diff < -50 && isScriptExpanded) {
          // Only collapse if we are at the top of the scroll container
          // This prevents collapsing while reading down
          if (scriptContainerRef.current && scriptContainerRef.current.scrollTop <= 0) {
              setIsScriptExpanded(false);
          }
      }
  };

  const toggleLayout = () => {
      setIsScriptExpanded(!isScriptExpanded);
  };

  // --- RENDER ---
  if (authStatus === 'verifying' || isContentLoading) {
    return (
      <div className="min-h-screen bg-egypt-dark flex flex-col items-center justify-center relative">
        <BackgroundSlideshow />
        <div className="relative z-10 p-8 bg-black/60 backdrop-blur-xl rounded-2xl flex flex-col items-center border border-gold-500/30">
            <div className="w-12 h-12 border-4 border-gold-600 border-t-gold-300 rounded-full animate-spin mb-4"></div>
            <p className="text-gold-400 font-bold">{t.loading}</p>
        </div>
      </div>
    );
  }

  // --- LOGIN SCREEN RENDER ---
  // If no ticket is found or ticket is invalid (and we're not waiting for verification), show the Login component
  if (authStatus === 'no_ticket' || authStatus === 'invalid') {
      return (
          <>
            <Login onLoginSuccess={handleLoginSuccess} />
            {/* Show error toast if specifically invalid link */}
            {authStatus === 'invalid' && authMessage && (
                <div className="fixed bottom-10 left-1/2 transform -translate-x-1/2 bg-red-900/90 text-white px-6 py-3 rounded-full border border-red-500 shadow-xl z-[60] animate-bounce">
                    {authMessage}
                </div>
            )}
          </>
      );
  }

  return (
    <div key={language} className={`h-screen bg-egypt-dark flex overflow-hidden ${language === LanguageCode.AR ? 'font-cairo' : 'font-sans'}`} dir={isRTL ? 'rtl' : 'ltr'}>
      <audio 
          ref={audioRef} 
          onTimeUpdate={handleTimeUpdate} 
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => { if (nextTrack) handlePlayNext(); else setIsPlaying(false); }} 
      />

      {/* --- SIDEBAR (Desktop) --- */}
      <aside 
          className={`
            fixed inset-0 z-50 w-full 
            lg:static lg:z-30 lg:w-[350px] lg:min-w-[350px] lg:shrink-0 lg:transform-none
            bg-egypt-panel/95 border-r border-gray-700/50 flex flex-col h-full 
            transition-transform duration-300 ease-in-out will-change-transform
            ${isPlayerVisible ? 'translate-x-[-100%] rtl:translate-x-[100%]' : 'translate-x-0'}
          `}
      >
         <div className="p-6 border-b border-gray-700/50 bg-black/20 relative">
            {/* Help Button (Right) */}
            <button 
                onClick={() => setShowHelpModal(true)} 
                className={`absolute top-6 ${isRTL ? 'left-6' : 'right-6'} z-20 text-gold-500 hover:text-white transition-colors bg-black/40 p-2 rounded-full`}
                aria-label={t.help_title}
            >
               <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
               </svg>
            </button>

            {/* Mobile-only Logo - Positioned Absolute Top-Start (Left in LTR) */}
            <div className={`lg:hidden absolute top-6 ${isRTL ? 'right-6' : 'left-6'} z-20`}>
                 <div className="bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-lg shadow-lg border border-gold-500/20">
                    <img 
                        src="https://ftstravels.com/cropped-logo-2.png" 
                        alt="FTS Travels" 
                        className="h-6 w-auto object-contain" 
                    />
                 </div>
            </div>

            {/* Added top margin to clear the absolute elements on mobile */}
            <h2 className="text-gold-400 font-bold uppercase text-xs tracking-wider mb-1 mt-12 lg:mt-0">{t.welcomeTitle}</h2>
            
            {/* Dynamic Title based on Tour Type */}
            <h1 className="text-xl font-bold text-white">
                {ticket?.tourType === 'Museum' ? t.museum : 
                 ticket?.tourType === 'Citadel' ? t.citadel : 
                 t.serviceAudio}
            </h1>
         </div>
         
         {/* Resume Modal */}
         {showResumeModal && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fadeIn">
                <div className="bg-egypt-panel p-6 rounded-2xl border border-gold-500/50 w-full max-w-xs text-center shadow-2xl">
                    <h3 className="text-lg text-white font-bold mb-4">{language === LanguageCode.AR ? 'استكمال الجولة؟' : 'Resume tour?'}</h3>
                    <div className="flex flex-col gap-2">
                      <button onClick={handleResume} className="bg-gold-500 hover:bg-gold-400 text-black py-2 px-4 rounded-lg font-bold">
                          {language === LanguageCode.AR ? 'نعم' : 'Yes'}
                      </button>
                      <button onClick={() => { setShowResumeModal(false); setSavedState(null); }} className="text-gray-400 hover:text-white py-2 text-sm">
                          {language === LanguageCode.AR ? 'لا' : 'No'}
                      </button>
                    </div>
                </div>
            </div>
         )}
         
         {/* Track List */}
         <div className="flex-1 overflow-y-auto p-4 space-y-6 no-scrollbar pb-28 lg:pb-4">
            {Object.keys(allowedTours).length === 0 ? (
                <div className="text-center text-gray-500 mt-10">No tours available.</div>
            ) : (
                (Object.entries(allowedTours) as [string, AudioSection[]][]).map(([tourName, sections]) => (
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
                                                onClick={() => { 
                                                    setIsResuming(false); 
                                                    setCurrentTrack(track); 
                                                    setIsPlayerVisible(true);
                                                }}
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

         {/* --- Sidebar Footer (Provider Logo) --- */}
         <div className="hidden lg:flex flex-col items-center justify-center p-4 border-t border-gray-700/50 bg-black/20">
             <span className="text-[10px] text-gray-500 uppercase tracking-widest mb-2 font-semibold">Provided By</span>
             <div className="bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-md shadow-sm opacity-80 hover:opacity-100 transition-opacity">
                <img 
                    src="https://ftstravels.com/cropped-logo-2.png" 
                    alt="FTS Travels" 
                    className="h-6 w-auto object-contain" 
                    width="auto"
                    height="24"
                />
             </div>
         </div>

         {/* --- Mini Player (Mobile Sidebar Footer) --- */}
         {currentTrack && !isPlayerVisible && (
            <div className="absolute bottom-0 left-0 right-0 p-3 bg-egypt-panel border-t border-gold-500/30 z-50 lg:hidden animate-fadeInUp">
                <div 
                    onClick={() => setIsPlayerVisible(true)}
                    className="flex items-center gap-3 bg-black/40 p-3 rounded-xl border border-white/10 shadow-lg cursor-pointer backdrop-blur-md"
                >
                    <div className="relative w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center overflow-hidden border border-gold-500/50">
                         {currentTrack.images && currentTrack.images.length > 0 ? (
                             <img src={getPreviewImage(currentTrack)} alt="" className="w-full h-full object-cover" width="40" height="40" />
                         ) : (
                             <div className={`w-3 h-3 rounded-full ${isPlaying ? 'bg-green-500 animate-pulse' : 'bg-gold-500'}`} />
                         )}
                    </div>
                    <div className="flex-1 min-w-0">
                         <p className="text-gold-500 text-[10px] font-bold uppercase truncate">{t.nowPlaying}</p>
                         <p className="text-white text-sm font-bold truncate">{currentTrack.title}</p>
                    </div>
                    <button 
                        onClick={(e) => { e.stopPropagation(); togglePlay(); }}
                        className="w-8 h-8 rounded-full bg-gold-500 flex items-center justify-center text-black"
                    >
                         {isPlaying ? (
                             <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                         ) : (
                             <svg className="h-4 w-4 ml-0.5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
                         )}
                    </button>
                    <button className="p-2 text-gray-400">
                        <svg xmlns="http://www.w3.org/2000/svg" className={`h-5 w-5 ${isRTL ? 'rotate-90' : '-rotate-90'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>
                </div>
            </div>
         )}
      </aside>

      {/* --- MOBILE CLOSE BUTTON --- */}
      {currentTrack && isPlayerVisible && (
        <button 
           onClick={() => { 
             setIsPlayerVisible(false);
             setIsScriptExpanded(false);
           }} 
           className="lg:hidden fixed top-4 left-4 z-[100] bg-black/40 hover:bg-black/80 p-2 rounded-full text-white backdrop-blur-md border border-white/10 shadow-lg"
           aria-label="Minimize Player"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
        </button>
      )}

      {/* --- MAIN PLAYER AREA --- */}
      <main className="flex-1 relative bg-black h-full overflow-hidden flex flex-col">
        {!currentTrack ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-10 text-center">
                <BackgroundSlideshow images={backgroundImages} />
                <div className="relative z-10 max-w-2xl bg-black/40 backdrop-blur-md p-8 rounded-3xl border border-white/10">
                    <h2 className={`text-4xl md:text-5xl font-bold text-white mb-6 ${language === LanguageCode.AR ? 'font-cairo' : ''}`}>{t.welcomeTitle}</h2>
                    <p className="text-xl text-gold-200 mb-8">{t.welcomeSubtitle}</p>
                    <span className="text-sm uppercase tracking-widest border border-gold-500/50 px-4 py-2 rounded-full bg-gold-500/10 text-gold-500 animate-bounce-slow">
                        {isRTL ? '← اختر محطة' : '← Select a track'}
                    </span>
                </div>
            </div>
        ) : (
            <div className="flex flex-col lg:flex-row h-full w-full relative z-30 animate-fadeIn bg-black">
                
                {/* 1. VISUAL LAYER (Image) */}
                <div 
                    ref={mediaContainerRef}
                    className={`
                        absolute inset-0 z-0 lg:relative lg:flex-1 w-full h-full 
                        flex items-center justify-center overflow-hidden bg-black
                        will-change-transform transform-gpu
                    `}
                >
                     {/* Background Blur Layer (Fills empty space) */}
                     {uniqueImages.length > 0 && uniqueImages.map((img, idx) => (
                        <img 
                            key={`bg-${idx}`}
                            src={img.includes('cloudinary') ? img.replace('f_auto,q_auto', 'f_auto,q_10,w_100,e_blur:1000') : img} // Heavy optimize blur
                            aria-hidden="true"
                            className={`
                                absolute inset-0 w-full h-full object-cover blur-3xl scale-125 brightness-50
                                transition-opacity duration-700 ease-in-out
                                ${idx === activeImageIndex ? 'opacity-100' : 'opacity-0'}
                            `}
                            alt="" 
                        />
                     ))}

                     {/* Foreground Main Image (Wrapped to avoid overlap with controls on mobile) */}
                     <div className="absolute top-0 left-0 right-0 bottom-[280px] lg:bottom-0 z-10 p-4 lg:p-0 flex items-center justify-center">
                         {uniqueImages.length > 0 ? (
                            uniqueImages.map((img, idx) => (
                            <img 
                                key={idx}
                                src={img} 
                                loading={idx === activeImageIndex ? "eager" : "lazy"}
                                className={`
                                    absolute inset-0 w-full h-full object-contain
                                    transition-opacity duration-700 ease-in-out drop-shadow-2xl
                                    ${idx === activeImageIndex ? 'opacity-100' : 'opacity-0'}
                                `}
                                alt="Artifact" 
                            />
                            ))
                        ) : (
                            <img 
                                src={'https://placehold.co/800x600/1a1a1a/D4AF37/png?text=Audio+Guide'} 
                                className="w-full h-full object-contain opacity-50"
                                alt="Artifact" 
                            />
                        )}
                     </div>
                    
                    {/* Subtle Gradient Overlay for ambiance */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none z-20" />
                </div>

                {/* 2. INTERACTIVE LAYER (Script Sheet) */}
                <div 
                    // Add listeners to wrapper to capture swipes on header/handle/content
                    onTouchStart={onTouchStart}
                    onTouchEnd={onTouchEnd}
                    className={`
                        fixed bottom-0 left-0 right-0 z-40
                        w-full h-[85dvh] lg:h-full lg:w-[450px]
                        bg-egypt-dark/95 backdrop-blur-xl
                        rounded-t-[30px] lg:rounded-none border-t border-white/10 lg:border-t-0 lg:border-l
                        shadow-[0_-10px_40px_rgba(0,0,0,0.8)] lg:shadow-none
                        will-change-transform transform transition-transform duration-500 cubic-bezier(0.32, 0.72, 0, 1)
                        flex flex-col
                        lg:static lg:transform-none lg:translate-y-0
                        ${isScriptExpanded 
                            ? 'translate-y-0' 
                            : 'translate-y-[calc(100%-280px)]' // Only show top 280px to reveal controls and script peek
                        }
                    `}
                >
                    {/* HANDLE (Mobile) */}
                    <div 
                        className="w-full h-8 flex justify-center items-center lg:hidden cursor-grab active:cursor-grabbing z-50 shrink-0" 
                        onClick={toggleLayout}
                    >
                        <div className="w-16 h-1.5 bg-gray-600/50 rounded-full" />
                    </div>

                    {/* HEADER / CONTROLS */}
                    <div 
                        className="px-6 pb-4 lg:pt-8 lg:px-8 flex flex-col gap-3 shrink-0"
                        onClick={!isScriptExpanded ? toggleLayout : undefined} // Tap header to expand
                    >
                         {/* 1. Progress Bar - TOP OF CONTROLS */}
                         <div className="w-full flex items-center gap-2 mb-1" onClick={(e) => e.stopPropagation()}>
                            <span className="text-xs text-gray-400 font-mono w-8">{formatTime(currentTime)}</span>
                            <div className="flex-1 h-1 bg-gray-700 rounded-full relative group">
                                <div className="absolute inset-0 bg-gold-500 rounded-full" style={{width: `${(currentTime / (duration || 1)) * 100}%`}}></div>
                                <input type="range" min={0} max={duration || 100} value={currentTime} onChange={handleSeek} className="absolute inset-0 -top-2 -bottom-2 w-full h-[calc(100%+16px)] opacity-0 cursor-pointer z-10" />
                            </div>
                            <span className="text-xs text-gray-400 font-mono w-8 text-right">{formatTime(duration)}</span>
                         </div>

                         {/* 2. Title & Buttons Row */}
                         <div className="flex items-center gap-4 w-full">
                             {/* Back/Collapse Button - Only visible when expanded on mobile */}
                             {isScriptExpanded && (
                                <button 
                                    onClick={(e) => { e.stopPropagation(); setIsScriptExpanded(false); }}
                                    className="lg:hidden p-2 -ml-2 rounded-full text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
                                    aria-label="Collapse"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                             )}

                             <div className="flex-1 min-w-0">
                                 <div className="text-gold-500 text-[10px] font-bold uppercase tracking-wider mb-1 truncate">{currentTrack.category}</div>
                                 <h1 className="text-white font-bold text-xl lg:text-3xl leading-tight truncate lg:whitespace-normal">{currentTrack.title}</h1>

                                 {/* Read Full Script Button (Mobile Collapsed View) */}
                                 {!isScriptExpanded && (
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); setIsScriptExpanded(true); }}
                                        className="mt-3 flex items-center gap-2 text-xs font-bold text-gold-500 bg-gold-500/10 px-3 py-1.5 rounded-full hover:bg-gold-500/20 transition-colors lg:hidden w-fit"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                                        </svg>
                                        {t.readMore || 'Read Script'}
                                    </button>
                                 )}
                             </div>
                             
                             <div className="flex items-center gap-3 shrink-0 ml-auto">
                                 {/* Previous Track Preview Button (Mobile) - Replaces Section Button */}
                                 {prevTrack && (
                                     <button 
                                        onClick={(e) => { e.stopPropagation(); handlePlayPrev(); }}
                                        className="relative w-12 h-12 rounded-xl overflow-hidden border border-white/20 shrink-0 group active:scale-95 transition-transform bg-black"
                                     >
                                        <img src={prevTrackImage} alt="Prev" className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity" />
                                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[1px]">
                                            <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 text-white ${isRTL ? '' : 'rotate-180'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                            </svg>
                                        </div>
                                     </button>
                                 )}

                                 {/* Play Button */}
                                 <button 
                                    onClick={(e) => { e.stopPropagation(); togglePlay(); }} 
                                    className="w-12 h-12 bg-gold-500 rounded-full flex items-center justify-center text-black shadow-lg hover:scale-105 transition-transform shrink-0"
                                 >
                                    {isPlaying ? (
                                        <svg className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                                    ) : (
                                        <svg className="h-6 w-6 ml-1" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
                                    )}
                                 </button>

                                 {/* Next Track Preview Button (Mobile) */}
                                 {nextTrack && (
                                     <button 
                                        onClick={(e) => { e.stopPropagation(); handlePlayNext(); }}
                                        className="relative w-12 h-12 rounded-xl overflow-hidden border border-white/20 shrink-0 group active:scale-95 transition-transform bg-black"
                                     >
                                        <img src={nextTrackImage} alt="Next" className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity" />
                                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[1px]">
                                            <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 text-white ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                            </svg>
                                        </div>
                                     </button>
                                 )}
                             </div>
                         </div>
                         
                         {/* Volume Control Row */}
                         <div className="flex items-center gap-3 mt-4 px-1" onClick={(e) => e.stopPropagation()}>
                             <button onClick={toggleMute} className="text-gray-400 hover:text-white shrink-0">
                                 {volume === 0 ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM12.293 7.293a1 1 0 011.414 0L15 8.586l1.293-1.293a1 1 0 111.414 1.414L16.414 10l1.293 1.293a1 1 0 01-1.414 1.414L15 11.414l-1.293 1.293a1 1 0 01-1.414-1.414L13.586 10l-1.293-1.293a1 1 0 010-1.414z" clipRule="evenodd" />
                                    </svg>
                                 ) : volume < 0.5 ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd" />
                                    </svg>
                                 ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd" />
                                    </svg>
                                 )}
                             </button>
                             <div className="flex-1 h-1 bg-gray-700 rounded-full relative group">
                                 <div className="absolute inset-0 bg-gray-400 rounded-full" style={{width: `${volume * 100}%`}}></div>
                                 <input 
                                    type="range" 
                                    min={0} 
                                    max={1} 
                                    step={0.05}
                                    value={volume} 
                                    onChange={handleVolumeChange} 
                                    className="absolute inset-0 -top-2 -bottom-2 w-full h-[calc(100%+16px)] opacity-0 cursor-pointer z-10" 
                                 />
                             </div>
                         </div>
                    </div>

                    {/* DESKTOP EXTRA CONTROLS */}
                    <div className="hidden lg:flex px-8 pb-6 items-center justify-center gap-8 border-b border-white/10 shrink-0">
                        <button onClick={handlePlayPrev} disabled={!prevTrack} className="text-gray-400 hover:text-white disabled:opacity-30"><svg className={`h-8 w-8 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
                        <button onClick={handlePlayNext} disabled={!nextTrack} className="text-gray-400 hover:text-white disabled:opacity-30"><svg className={`h-8 w-8 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg></button>
                    </div>

                    {/* SCRIPT TEXT AREA */}
                    <div 
                        ref={scriptContainerRef}
                        onScroll={handleScriptScroll}
                        className="flex-1 overflow-y-auto custom-scrollbar p-6 lg:px-8 pb-32 scroll-smooth bg-black/20 touch-pan-y"
                    >
                         <div className="prose prose-invert prose-lg max-w-none text-gray-200 leading-relaxed">
                            {isGeneratingScript ? (
                                <div className="flex items-center gap-3 text-gold-300 animate-pulse mt-4 p-5 bg-gold-900/20 rounded-xl border border-gold-500/20">
                                    <span className="text-2xl">✨</span>
                                    <span className="font-medium">{language === LanguageCode.AR ? 'جاري تحضير النص الصوتي...' : 'Preparing audio script...'}</span>
                                </div>
                            ) : aiScript ? (
                                <div className="mt-2">
                                    <h3 className="text-gold-400 font-bold uppercase text-xs tracking-wider mb-4 border-b border-white/10 pb-2">
                                        {t.script}
                                    </h3>
                                    <p className="whitespace-pre-line leading-relaxed text-lg">{aiScript}</p>
                                    <div className="flex items-center gap-2 mt-8 text-xs text-gray-500 pt-4 border-t border-white/10">
                                        <span className="text-gold-500 text-xs uppercase tracking-widest font-semibold mr-2">Powered By</span>
                                        <div className="bg-white/90 px-2 py-1 rounded shadow-sm opacity-80 hover:opacity-100 transition-opacity">
                                            <img 
                                                src="https://ftstravels.com/cropped-logo-2.png" 
                                                alt="FTS Travels" 
                                                className="h-4 w-auto object-contain" 
                                            />
                                        </div>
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

      {/* --- Help Modal --- */}
      {showHelpModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn" onClick={() => setShowHelpModal(false)}>
              <div 
                  className="bg-egypt-panel w-full max-w-md p-6 rounded-2xl border border-gold-500/30 shadow-2xl relative"
                  onClick={(e) => e.stopPropagation()}
              >
                  <button 
                      onClick={() => setShowHelpModal(false)}
                      className={`absolute top-4 ${isRTL ? 'left-4' : 'right-4'} text-gray-400 hover:text-white`}
                  >
                      ✕
                  </button>
                  
                  <h2 className={`text-2xl font-bold text-gold-400 mb-6 text-center ${language === LanguageCode.AR ? 'font-cairo' : ''}`}>
                      {t.help_title}
                  </h2>
                  
                  <div className="space-y-6">
                      <div className="flex items-start gap-4">
                          <div className="w-10 h-10 rounded-full bg-gold-500/20 flex items-center justify-center text-gold-400 font-bold shrink-0 text-lg">1</div>
                          <div>
                              <h3 className="font-bold text-white mb-1">{t.help_1_title}</h3>
                              <p className="text-gray-400 text-sm leading-relaxed">{t.help_1_desc}</p>
                          </div>
                      </div>
                      
                      <div className="flex items-start gap-4">
                          <div className="w-10 h-10 rounded-full bg-gold-500/20 flex items-center justify-center text-gold-400 font-bold shrink-0 text-lg">2</div>
                          <div>
                              <h3 className="font-bold text-white mb-1">{t.help_2_title}</h3>
                              <p className="text-gray-400 text-sm leading-relaxed">{t.help_2_desc}</p>
                          </div>
                      </div>
                      
                      <div className="flex items-start gap-4">
                          <div className="w-10 h-10 rounded-full bg-gold-500/20 flex items-center justify-center text-gold-400 font-bold shrink-0 text-lg">3</div>
                          <div>
                              <h3 className="font-bold text-white mb-1">{t.help_3_title}</h3>
                              <p className="text-gray-400 text-sm leading-relaxed">{t.help_3_desc}</p>
                          </div>
                      </div>
                  </div>
                  
                  <div className="mt-8 text-center">
                      <button 
                          onClick={() => setShowHelpModal(false)}
                          className="bg-gold-500 hover:bg-gold-400 text-black font-bold py-2 px-8 rounded-full transition-transform hover:scale-105"
                      >
                          {t.close}
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* --- AI Assistant Modal (Lazy Loaded) --- */}
      {/* We only render the Suspense fallback when the user actually interacts or the component needs to show */}
      <Suspense fallback={null}>
         <AIAssistant lang={language} />
      </Suspense>

    </div>
  );
};

export default App;