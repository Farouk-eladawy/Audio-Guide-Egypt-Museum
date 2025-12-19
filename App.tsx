import React, { useState, useEffect, useRef } from 'react';
// Login component removed as per request
import { BackgroundSlideshow } from './components/BackgroundSlideshow';
import { TicketData, LanguageCode, TourType, AudioTrack, AudioSection } from './types';
import { TRANSLATIONS } from './constants';
import { fetchAudioContent } from './services/contentService';
import { translateSections } from './services/translationService';
import { verifyTicket } from './services/authService';
import { AIAssistant } from './components/AIAssistant'; // Import AI Assistant

const App: React.FC = () => {
  // --- 1. STATE DEFINITIONS ---
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [language, setLanguage] = useState<LanguageCode>(LanguageCode.EN);
  const [currentTour, setCurrentTour] = useState<TourType | null>(null);
  
  // Auth / Verification State
  const [authStatus, setAuthStatus] = useState<'verifying' | 'valid' | 'invalid' | 'no_ticket'>('verifying');
  const [authMessage, setAuthMessage] = useState<string>('');
  
  // Content State
  const [museumData, setMuseumData] = useState<AudioSection[]>([]);
  const [citadelData, setCitadelData] = useState<AudioSection[]>([]);
  const [isContentLoading, setIsContentLoading] = useState(true);
  const [translationStatus, setTranslationStatus] = useState<string>("");
  const [contentError, setContentError] = useState<string | null>(null);
  
  // Player State
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Resume / State Persistence
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [savedState, setSavedState] = useState<{trackId: string, time: number, tour: TourType} | null>(null);
  const [isResuming, setIsResuming] = useState(false);

  // Auto-play Control
  const hasAutoPlayedRef = useRef(false);

  // --- 2. RENDER HELPERS ---
  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const isRTL = language === LanguageCode.AR;
  
  // --- 3. EFFECTS ---

  // INITIAL AUTH CHECK (URL BASED)
  useEffect(() => {
    const initAuth = async () => {
        // 1. Get ticketId from URL query params
        const params = new URLSearchParams(window.location.search);
        const ticketIdFromUrl = params.get('ticketId');

        if (!ticketIdFromUrl) {
            setAuthStatus('no_ticket');
            setAuthMessage(language === LanguageCode.AR 
                ? 'رابط غير صالح: لا يوجد رقم تذكرة.' 
                : 'Invalid Link: No Ticket ID provided.');
            setIsContentLoading(false); // Fix loading stuck
            return;
        }

        // 2. Verify Ticket
        try {
            const response = await verifyTicket(ticketIdFromUrl);

            if (response.success && response.ticket) {
                setTicket(response.ticket);
                // Set language from ticket if available, else keep default
                if (response.ticket.language && Object.values(LanguageCode).includes(response.ticket.language as LanguageCode)) {
                    setLanguage(response.ticket.language as LanguageCode);
                }
                
                // Auto-set tour type if specific
                if (response.ticket.tourType === TourType.MUSEUM) setCurrentTour(TourType.MUSEUM);
                else if (response.ticket.tourType === TourType.CITADEL) setCurrentTour(TourType.CITADEL);

                setAuthStatus('valid');
            } else {
                setAuthStatus('invalid');
                setIsContentLoading(false); // Fix loading stuck
                // Construct specific error message
                let errorMsg = language === LanguageCode.AR ? 'فشل التحقق من التذكرة.' : 'Ticket verification failed.';
                
                if (response.error === 'wrong_date') {
                    errorMsg = language === LanguageCode.AR 
                        ? 'عفواً، تاريخ رحلتك ليس اليوم. يرجى استخدام الرابط في يوم الزيارة المحدد.'
                        : 'Access Denied: Your trip date is not today. Please check your reservation date.';
                } else if (response.error === 'expired' || response.status === 'Used') {
                    errorMsg = language === LanguageCode.AR 
                        ? 'هذه التذكرة منتهية الصلاحية أو تم استخدامها بالفعل.'
                        : 'Access Denied: Ticket expired or already used.';
                } else if (response.error === 'invalid_ticket') {
                    errorMsg = language === LanguageCode.AR 
                        ? 'رقم التذكرة غير صحيح.'
                        : 'Access Denied: Invalid Ticket ID.';
                }

                setAuthMessage(errorMsg);
            }
        } catch (err) {
            setAuthStatus('invalid');
            setIsContentLoading(false); // Fix loading stuck
            setAuthMessage('Connection Error. Please verify your internet connection.');
        }
    };

    initAuth();
  }, []); // Run once on mount

  // Fetch & Translate Content (Only if Auth is Valid)
  useEffect(() => {
    if (authStatus !== 'valid') return;

    const loadContent = async () => {
      setIsContentLoading(true);
      setTranslationStatus("");
      const response = await fetchAudioContent();
      
      if (response.success && response.data) {
        let mData = response.data.museum;
        let cData = response.data.citadel;
        setTranslationStatus(language === LanguageCode.EN ? "Preparing..." : "Translating...");
        
        try {
            const [translatedMuseum, translatedCitadel] = await Promise.all([
            translateSections(mData, language),
            translateSections(cData, language)
            ]);
            mData = translatedMuseum;
            cData = translatedCitadel;
        } catch (e) { console.error("Translation failed", e); }

        setMuseumData(mData);
        setCitadelData(cData);
      } else {
        setContentError(response.message || "Failed to load content");
      }
      setIsContentLoading(false);
      setTranslationStatus("");
    };
    loadContent();
  }, [language, authStatus]);

  // Check for Saved Progress
  useEffect(() => {
    if (authStatus === 'valid' && !isContentLoading && ticket && museumData.length > 0) {
      const saved = localStorage.getItem('egypt_guide_progress');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          const allTracks = [...museumData.flatMap(s => s.tracks), ...citadelData.flatMap(s => s.tracks)];
          const exists = allTracks.find(t => t.id === parsed.trackId);
          
          if (exists) {
            setSavedState(parsed);
            setShowResumeModal(true);
          }
        } catch (e) {
          console.error("Error parsing saved state", e);
        }
      }
    }
  }, [isContentLoading, ticket, museumData, citadelData, authStatus]);

  // Reset auto-play flag when tour changes
  useEffect(() => {
    hasAutoPlayedRef.current = false;
  }, [currentTour]);

  // AUTO-PLAY ON FIRST ENTRY Logic
  useEffect(() => {
    if (currentTour && !currentTrack && !savedState && !isContentLoading && !hasAutoPlayedRef.current) {
      const sections = currentTour === TourType.MUSEUM ? museumData : citadelData;
      if (sections.length > 0 && sections[0].tracks.length > 0) {
        const firstTrack = sections[0].tracks[0];
        setCurrentTrack(firstTrack);
        hasAutoPlayedRef.current = true;
      }
    }
  }, [currentTour, isContentLoading, savedState, currentTrack, museumData, citadelData]);

  // Audio Logic
  useEffect(() => {
    if (audioRef.current) {
      if (currentTrack) {
        if (!isResuming) {
          if (currentTrack.src && currentTrack.src.length > 0) {
              audioRef.current.src = currentTrack.src[0]; 
              audioRef.current.play()
                  .then(() => setIsPlaying(true))
                  .catch(e => {
                      if (e.name !== 'AbortError') console.warn("Auto-play blocked:", e);
                      setIsPlaying(false);
                  });
          }
        } else {
           if (currentTrack.src && currentTrack.src.length > 0) {
               audioRef.current.src = currentTrack.src[0];
           }
        }
      } else {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        setIsPlaying(false);
      }
    }
  }, [currentTrack]);

  const handleTimeUpdate = () => {
      if(audioRef.current) {
          const time = audioRef.current.currentTime;
          setCurrentTime(time);
          setDuration(audioRef.current.duration || 0);

          if (currentTrack && currentTour && Math.floor(time) % 2 === 0 && isPlaying) {
             localStorage.setItem('egypt_guide_progress', JSON.stringify({
               trackId: currentTrack.id,
               time: time,
               tour: currentTour
             }));
          }
      }
  };

  const handleLoadedMetadata = () => {
      if (audioRef.current && isResuming && savedState) {
          audioRef.current.currentTime = savedState.time;
          audioRef.current.play()
            .then(() => setIsPlaying(true))
            .catch((e) => {
                if (e.name !== 'AbortError') console.warn("Resume play blocked", e);
                setIsPlaying(false);
            });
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

  // Helper to find Next/Prev Track
  const getAdjacentTrack = (direction: 'next' | 'prev') => {
    if (!currentTrack || !currentTour) return null;
    const sections = currentTour === TourType.MUSEUM ? museumData : citadelData;
    const allTracks = sections.flatMap(s => s.tracks);
    const currentIndex = allTracks.findIndex(t => t.id === currentTrack.id);
    
    if (currentIndex === -1) return null;
    
    if (direction === 'next') {
        return currentIndex < allTracks.length - 1 ? allTracks[currentIndex + 1] : null;
    } else {
        return currentIndex > 0 ? allTracks[currentIndex - 1] : null;
    }
  };

  const nextTrack = getAdjacentTrack('next');
  const prevTrack = getAdjacentTrack('prev');
  const sections = currentTour === TourType.MUSEUM ? museumData : citadelData;

  const handlePlayNext = () => {
      if (nextTrack) {
          setCurrentTrack(nextTrack);
      }
  };
  
  const handlePlayPrev = () => {
      if (prevTrack) {
          setCurrentTrack(prevTrack);
      }
  };

  const handleBack = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (audioRef.current) {
          audioRef.current.pause();
      }
      setCurrentTrack(null);
  };

  const handleResume = () => {
    if (savedState) {
      setCurrentTour(savedState.tour);
      const allSections = savedState.tour === TourType.MUSEUM ? museumData : citadelData;
      const track = allSections.flatMap(s => s.tracks).find(t => t.id === savedState.trackId);
      
      if (track) {
        setIsResuming(true);
        setCurrentTrack(track);
      }
      setShowResumeModal(false);
    }
  };

  const handleStartOver = () => {
    localStorage.removeItem('egypt_guide_progress');
    setShowResumeModal(false);
    setSavedState(null);
  };

  const getScriptText = (track: AudioTrack) => {
      return `
      ${track.title} 
      
      (00:10) ${t.welcomeSubtitle}...
      
      This narration provides historical context about the artifact located in ${track.category}. 
      The ancient Egyptians believed in the afterlife and prepared elaborate tombs.
      
      (01:30) Notice the details in the carving...
      `;
  };

  // --- RENDER LOGIC BASED ON AUTH STATUS ---

  // 1. Verifying / Loading
  if (authStatus === 'verifying' || isContentLoading) {
    return (
      <div className="min-h-screen bg-egypt-dark flex flex-col items-center justify-center relative">
        <BackgroundSlideshow />
        <div className="relative z-10 p-8 bg-black/60 backdrop-blur-xl rounded-2xl flex flex-col items-center border border-gold-500/30">
            <div className="w-12 h-12 border-4 border-gold-600 border-t-gold-300 rounded-full animate-spin mb-4"></div>
            <p className="text-gold-400 font-bold">{authStatus === 'verifying' ? 'Verifying Ticket...' : t.loading}</p>
            {translationStatus && <p className="text-xs text-gray-400 mt-2">{translationStatus}</p>}
        </div>
      </div>
    );
  }

  // 2. Invalid or No Ticket
  if (authStatus === 'invalid' || authStatus === 'no_ticket') {
    return (
      <div className="min-h-screen bg-egypt-dark flex flex-col items-center justify-center relative p-6 text-center">
        <BackgroundSlideshow />
        <div className="relative z-10 max-w-md w-full bg-black/80 backdrop-blur-xl p-8 rounded-3xl border border-red-500/30 shadow-2xl animate-fadeIn">
            <div className="w-20 h-20 bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-500/50">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
            </div>
            <h1 className="text-2xl font-bold text-white mb-3">Access Denied</h1>
            <p className="text-gray-300 mb-6 leading-relaxed">{authMessage}</p>
            <div className="text-xs text-gray-500 uppercase tracking-widest">Restricted Access</div>
        </div>
      </div>
    );
  }

  // 3. Valid Auth - Show Main App
  if (!ticket) return null; // Should not happen if status is valid

  // --- RETURN STATEMENT ---
  return (
    <div key={language} className={`h-screen bg-egypt-dark flex overflow-hidden ${language === LanguageCode.AR ? 'font-cairo' : 'font-sans'}`} dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Hidden Audio Element */}
      <audio 
          ref={audioRef} 
          onTimeUpdate={handleTimeUpdate} 
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => {
              if (nextTrack) handlePlayNext(); else setIsPlaying(false);
          }} 
      />

      {/* --- ADDED AI ASSISTANT --- */}
      <AIAssistant lang={language} />

      {/* 1. Left Sidebar: Navigation (Desktop) */}
      <aside className={`w-full lg:w-[25%] bg-egypt-panel/95 border-r border-gray-700/50 flex flex-col h-full z-20 transition-transform duration-300 absolute inset-0 lg:static ${currentTrack ? 'translate-x-[-100%] rtl:translate-x-[100%] lg:translate-x-0' : 'translate-x-0'}`}>
         {/* ... Sidebar Content (Keep existing code) ... */}
         <div className="p-6 border-b border-gray-700/50 flex justify-between items-center bg-black/20">
            <div>
                <h2 className="text-gold-400 font-bold uppercase text-sm tracking-wider">{t.station}</h2>
                <h1 className="text-xl font-bold text-white mt-1">{currentTour === TourType.MUSEUM ? t.museum : t.citadel}</h1>
            </div>
            <button onClick={() => setCurrentTour(null)} className="text-gray-400 hover:text-white text-sm">{t.back}</button>
         </div>
         
         <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
            {sections.map(section => (
                <div key={section.id}>
                    <h3 className="text-gray-400 text-xs font-bold uppercase mb-2 px-2">{t[section.titleKey] || section.titleKey}</h3>
                    <div className="space-y-1">
                        {section.tracks.map(track => (
                            <button 
                                key={track.id}
                                onClick={() => { setIsResuming(false); setCurrentTrack(track); }}
                                className={`w-full text-left p-3 rounded-lg flex items-center gap-3 transition-all ${currentTrack?.id === track.id ? 'bg-gold-500 text-black font-bold shadow-lg' : 'bg-gray-800/40 text-gray-300 hover:bg-gray-700'}`}
                            >
                                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${currentTrack?.id === track.id ? 'bg-black/20' : 'bg-gray-700'}`}>{track.order}</span>
                                <span className="text-sm truncate">{track.title}</span>
                            </button>
                        ))}
                    </div>
                </div>
            ))}
         </div>
      </aside>

      {/* GLOBAL MOBILE BACK BUTTON */}
      {currentTrack && (
        <button 
           onClick={handleBack} 
           className="lg:hidden fixed top-4 left-4 z-[100] bg-black/50 hover:bg-black/80 p-3 rounded-full text-white backdrop-blur-md border border-white/10 shadow-[0_0_15px_rgba(0,0,0,0.5)] active:scale-95 transition-all cursor-pointer"
           dir="ltr" 
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
        </button>
      )}

      {/* DASHBOARD OR MAIN PLAYER */}
      {!currentTrack ? (
        /* Dashboard (Tour Selection) */
        <div className="flex-1 min-h-screen p-6 relative flex flex-col items-center justify-center overflow-y-auto z-10">
          {/* Background is already in parent if needed, but here we can add another overlay or keep simple */}
          <div className="relative z-10 w-full max-w-4xl flex flex-col items-center">
             <h2 className={`text-4xl text-gold-400 font-bold mb-12 drop-shadow-lg ${language === LanguageCode.AR ? 'font-cairo' : 'font-sans'}`}>{t.selectTour}</h2>
             {/* Resume Modal */}
             {showResumeModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fadeIn">
                    <div className="bg-egypt-panel p-8 rounded-2xl border border-gold-500/50 max-w-sm w-full text-center shadow-2xl">
                        <div className="text-4xl mb-4">⏯</div>
                        <h3 className="text-xl text-white font-bold mb-2">{language === LanguageCode.AR ? 'استكمال الجولة؟' : 'Resume Tour?'}</h3>
                        <p className="text-gray-400 mb-6 text-sm">
                            {language === LanguageCode.AR 
                             ? 'هل ترغب في المتابعة من حيث توقفت في زيارتك الأخيرة؟' 
                             : 'Do you want to continue from where you left off?'}
                        </p>
                        <div className="flex flex-col gap-3">
                            <button onClick={handleResume} className="bg-gold-500 hover:bg-gold-400 text-black py-3 rounded-xl font-bold transition-transform hover:scale-105">
                                 {language === LanguageCode.AR ? 'استكمال' : 'Resume'}
                            </button>
                            <button onClick={handleStartOver} className="bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-xl font-bold">
                                 {language === LanguageCode.AR ? 'البدء من جديد' : 'Start Over'}
                            </button>
                        </div>
                    </div>
                </div>
             )}

             <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
                {ticket.tourType !== TourType.CITADEL && (
                  <button onClick={() => setCurrentTour(TourType.MUSEUM)} className="group relative h-64 rounded-2xl overflow-hidden border-2 border-gold-600/30 hover:border-gold-500 transition-all shadow-2xl">
                    <img src="https://res.cloudinary.com/dqlurfwet/image/upload/f_auto,q_auto/v1765981306/2025_12_03_13_42_IMG_1355_zqku2f.jpg" alt="Museum" className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center"><span className="text-3xl font-bold text-white">{t.museum}</span></div>
                  </button>
                )}
                {ticket.tourType !== TourType.MUSEUM && (
                  <button onClick={() => setCurrentTour(TourType.CITADEL)} className="group relative h-64 rounded-2xl overflow-hidden border-2 border-gold-600/30 hover:border-gold-500 transition-all shadow-2xl">
                    <img src="https://res.cloudinary.com/dqlurfwet/image/upload/v1766004827/Citadel-Egypt-768x499_jv4qzr.png" alt="Citadel" className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center"><span className="text-3xl font-bold text-white">{t.citadel}</span></div>
                  </button>
                )}
             </div>
          </div>
        </div>
      ) : (
        /* 2. Main Content Area (Player) */
        <main className="flex-1 flex flex-col lg:flex-row h-full w-full relative overflow-hidden bg-black lg:static z-30">
           {/* Background Image Blurred */}
           <div className="absolute inset-0 z-0 pointer-events-none">
               <img src={currentTrack.images?.[0] || 'https://placehold.co/1080x1920/1a1a1a/D4AF37/png?text=Audio+Guide'} className="w-full h-full object-cover opacity-20 blur-xl scale-110" alt="bg" />
           </div>

           {/* --- A. TEXT SECTION (Mobile: Bottom / Desktop: Left) --- */}
           <div className="relative z-10 order-2 lg:order-1 w-full lg:w-1/2 flex-1 lg:h-full overflow-y-auto bg-gradient-to-b from-black/60 to-transparent p-6 lg:p-10 shadow-[0_-10px_20px_rgba(0,0,0,0.5)] lg:shadow-none pb-24 lg:pb-10">
               <div className="animate-fadeIn pb-12 lg:pb-0">
                   <span className="text-gold-500 font-bold uppercase tracking-widest text-xs mb-2 block">{currentTour === TourType.MUSEUM ? t.museum : t.citadel}</span>
                   <h1 className="text-2xl lg:text-4xl font-bold text-white mb-4 leading-tight">{currentTrack.title}</h1>
                   
                   <div className="prose prose-invert prose-sm md:prose-base max-w-none text-gray-200">
                       <p className="leading-relaxed">
                           This masterpiece is one of the most significant artifacts in the collection. It dates back to the ancient period and showcases the incredible craftsmanship of the era.
                       </p>
                       <h3 className="text-white font-bold mt-6 mb-3 border-l-4 border-gold-500 pl-3 text-lg">{t.readMore}</h3>
                       <p className="text-gray-300">
                           Notice the intricate details engraved on the surface. These symbols represent the journey to the afterlife, a central theme in Egyptian mythology. The preservation of the colors is remarkable given its age.
                       </p>
                       <ul className="list-disc pl-5 mt-4 text-gray-300 space-y-1">
                           <li>Material: Limestone and Gold leaf</li>
                           <li>Period: New Kingdom</li>
                           <li>Discovery: 1922</li>
                       </ul>
                   </div>
               </div>
           </div>

           {/* --- B. MEDIA SECTION (Mobile: Top / Desktop: Right) --- */}
           {/* Mobile: Fixed Height 45vh. Desktop: Full Height. */}
           <div className="relative z-10 order-1 lg:order-2 w-full lg:w-1/2 h-[45vh] lg:h-full flex flex-col border-b lg:border-b-0 lg:border-l border-white/10 bg-black shrink-0">
               {/* Main Image Area */}
               <div className="w-full h-full relative group cursor-pointer overflow-hidden" onClick={togglePlay}>
                   <img src={currentTrack.images?.[0] || 'https://placehold.co/800x600/1a1a1a/D4AF37/png?text=No+Image'} className="w-full h-full object-contain transition-transform duration-700 bg-black" alt="Artifact" />
                   
                   {/* Center Big Play Button (Only when paused) */}
                   {!isPlaying && (
                       <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[1px] transition-all">
                           <div className="w-20 h-20 rounded-full bg-black/50 border border-white/20 flex items-center justify-center backdrop-blur-md shadow-2xl transform hover:scale-110 transition-transform">
                               <svg xmlns="http://www.w3.org/2000/svg" className={`h-10 w-10 text-white ${isRTL ? 'mr-1' : 'ml-1'}`} viewBox="0 0 20 20" fill="currentColor">
                                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                               </svg>
                           </div>
                       </div>
                   )}

                   {/* --- UNIFIED BOTTOM CONTROL BAR --- */}
                   <div 
                        className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/90 to-transparent pt-12 pb-4 px-6 z-30 flex flex-col gap-2 transition-transform duration-300"
                        onClick={(e) => e.stopPropagation()} // Prevent clicking bar from toggling play
                   >
                        {/* 1. Next Recommendation (Toast Style) */}
                        {nextTrack && (
                            <div className="flex justify-end mb-2 animate-fadeIn pointer-events-none">
                                <div className="pointer-events-auto bg-black/60 backdrop-blur-md border border-white/10 rounded-full pl-4 pr-1 py-1 flex items-center gap-3 cursor-pointer hover:bg-black/80 transition-colors max-w-[80%]" onClick={handlePlayNext}>
                                    <div className="flex flex-col text-right">
                                        <span className="text-[9px] text-gold-400 uppercase tracking-wider font-bold">Up Next</span>
                                        <span className="text-xs text-white truncate max-w-[120px]">{nextTrack.title}</span>
                                    </div>
                                    <div className="w-8 h-8 rounded-full overflow-hidden border border-gold-500/30 flex-shrink-0">
                                        <img src={nextTrack.images?.[0] || 'https://placehold.co/100'} className="w-full h-full object-cover" />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 2. Progress Bar */}
                        <div className="w-full h-1.5 bg-white/20 rounded-full cursor-pointer relative group/progress">
                            <div className="absolute inset-0 bg-gold-500 rounded-full" style={{width: `${(currentTime / (duration || 1)) * 100}%`}}></div>
                            {/* Invisible range input for easier seeking */}
                            <input 
                                type="range" 
                                min={0} 
                                max={duration || 100} 
                                value={currentTime}
                                onChange={handleSeek}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
                            />
                        </div>
                        <div className="flex justify-between text-[10px] text-gray-400 font-mono -mt-1 select-none">
                            <span>{formatTime(currentTime)}</span>
                            <span>{formatTime(duration)}</span>
                        </div>

                        {/* 3. Controls Row */}
                        <div className="flex items-center justify-between mt-1 px-2">
                             {/* Extra Feature: Gallery/List Placeholder */}
                             <button className="p-2 text-gray-500 hover:text-white transition-colors" title="Gallery">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                                </svg>
                             </button>
                             
                             {/* Main Transport */}
                             <div className="flex items-center gap-6">
                                 <button 
                                    onClick={handlePlayPrev} 
                                    disabled={!prevTrack}
                                    className={`p-2 transition-colors ${!prevTrack ? 'text-gray-700 cursor-not-allowed' : 'text-white hover:text-gold-400'}`}
                                 >
                                     <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                         <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                     </svg>
                                 </button>

                                 <button 
                                    onClick={togglePlay} 
                                    className="w-12 h-12 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-[0_0_15px_rgba(255,255,255,0.3)]"
                                 >
                                     {isPlaying ? (
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                                     ) : (
                                        <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isRTL ? 'mr-0.5' : 'ml-0.5'}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
                                     )}
                                 </button>

                                 <button 
                                    onClick={handlePlayNext} 
                                    disabled={!nextTrack}
                                    className={`p-2 transition-colors ${!nextTrack ? 'text-gray-700 cursor-not-allowed' : 'text-white hover:text-gold-400'}`}
                                 >
                                     <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                         <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                     </svg>
                                 </button>
                             </div>

                             {/* Extra Feature: Expand Placeholder */}
                             <button className="p-2 text-gray-500 hover:text-white transition-colors" title="Expand">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                                </svg>
                             </button>
                        </div>
                   </div>
               </div>
           </div>
        </main>
      )}
    </div>
  );
};

export default App;