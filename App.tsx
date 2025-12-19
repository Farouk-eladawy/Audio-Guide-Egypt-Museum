import React, { useState, useEffect, useRef } from 'react';
import { BackgroundSlideshow } from './components/BackgroundSlideshow';
import { TicketData, LanguageCode, AudioTrack, AudioSection, ToursData } from './types';
import { TRANSLATIONS } from './constants';
import { fetchAudioContent } from './services/contentService';
import { translateToursData } from './services/translationService';
import { verifyTicket } from './services/authService';
import { AIAssistant } from './components/AIAssistant';
import { generateArtifactScript } from './services/aiService';

const App: React.FC = () => {
  // --- STATE ---
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [language, setLanguage] = useState<LanguageCode>(LanguageCode.EN);
  
  // Dynamic Content State
  const [toursContent, setToursContent] = useState<ToursData>({});
  const [currentTourKey, setCurrentTourKey] = useState<string | null>(null);
  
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

  // AI Script State
  const [aiScript, setAiScript] = useState<string>('');
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);

  // Resume State
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [savedState, setSavedState] = useState<{trackId: string, time: number, tourKey: string} | null>(null);
  const [isResuming, setIsResuming] = useState(false);
  const hasAutoPlayedRef = useRef(false);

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

  // --- AI SCRIPT GENERATION ---
  // Triggered when a track starts playing
  useEffect(() => {
    const fetchScript = async () => {
      if (!currentTrack) {
        setAiScript('');
        return;
      }

      // If DB has description, use it
      if (currentTrack.description && currentTrack.description.length > 50) {
        setAiScript(currentTrack.description);
        return;
      }

      // Otherwise, generate with AI
      setIsGeneratingScript(true);
      setAiScript(''); // Clear previous
      
      const script = await generateArtifactScript(
        currentTrack.title, 
        currentTrack.category, 
        language
      );
      
      setAiScript(script);
      setIsGeneratingScript(false);
    };

    fetchScript();
  }, [currentTrack, language]);


  // --- RESUME & AUTOPLAY ---
  useEffect(() => {
    if (authStatus === 'valid' && !isContentLoading && Object.keys(toursContent).length > 0) {
      const saved = localStorage.getItem('egypt_guide_progress');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          // Find track in all tours
          let exists = false;
          Object.values(toursContent).forEach((val) => {
            const sections = val as AudioSection[];
            sections.forEach(s => {
               if (s.tracks.find(t => t.id === parsed.trackId)) exists = true;
            });
          });

          if (exists) {
            setSavedState(parsed);
            setShowResumeModal(true);
          }
        } catch (e) { console.error(e); }
      }
    }
  }, [isContentLoading, toursContent, authStatus]);

  useEffect(() => {
    hasAutoPlayedRef.current = false;
  }, [currentTourKey]);

  useEffect(() => {
    if (currentTourKey && !currentTrack && !savedState && !isContentLoading && !hasAutoPlayedRef.current) {
      const sections = toursContent[currentTourKey] || [];
      if (sections.length > 0 && sections[0].tracks.length > 0) {
        setCurrentTrack(sections[0].tracks[0]);
        hasAutoPlayedRef.current = true;
      }
    }
  }, [currentTourKey, isContentLoading, savedState, currentTrack, toursContent]);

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

          if (currentTrack && currentTourKey && Math.floor(time) % 5 === 0 && isPlaying) {
             localStorage.setItem('egypt_guide_progress', JSON.stringify({
               trackId: currentTrack.id,
               time: time,
               tourKey: currentTourKey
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
    if (!currentTrack || !currentTourKey) return null;
    const sections = toursContent[currentTourKey] || [];
    const allTracks = sections.flatMap(s => s.tracks);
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
      setCurrentTourKey(savedState.tourKey);
      // Find track
      let track = null;
      const sections = toursContent[savedState.tourKey];
      if (sections) {
         track = sections.flatMap(s => s.tracks).find(t => t.id === savedState.trackId);
      }
      
      if (track) {
        setIsResuming(true);
        setCurrentTrack(track);
      }
      setShowResumeModal(false);
    }
  };

  // --- RENDER HELPERS ---
  const sections = currentTourKey ? (toursContent[currentTourKey] || []) : [];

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

      <AIAssistant lang={language} />

      {/* --- SIDEBAR NAVIGATION (When Inside a Tour) --- */}
      <aside className={`w-full lg:w-[25%] bg-egypt-panel/95 border-r border-gray-700/50 flex flex-col h-full z-20 transition-transform duration-300 absolute inset-0 lg:static ${currentTrack ? 'translate-x-[-100%] rtl:translate-x-[100%] lg:translate-x-0' : 'translate-x-0'}`}>
         <div className="p-6 border-b border-gray-700/50 flex justify-between items-center bg-black/20">
            <div>
                <h2 className="text-gold-400 font-bold uppercase text-sm tracking-wider">{t.station}</h2>
                <h1 className="text-xl font-bold text-white mt-1">{currentTourKey || t.selectTour}</h1>
            </div>
            <button onClick={() => { setCurrentTourKey(null); setCurrentTrack(null); }} className="text-gray-400 hover:text-white text-sm">{t.back}</button>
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

      {/* MOBILE BACK BUTTON */}
      {currentTrack && (
        <button 
           onClick={() => { audioRef.current?.pause(); setCurrentTrack(null); }} 
           className="lg:hidden fixed top-4 left-4 z-[100] bg-black/50 hover:bg-black/80 p-3 rounded-full text-white backdrop-blur-md border border-white/10 shadow-lg"
           dir="ltr"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
        </button>
      )}

      {/* --- DASHBOARD (TOUR SELECTION) OR PLAYER --- */}
      {!currentTrack ? (
        <div className="flex-1 min-h-screen p-6 relative flex flex-col items-center justify-center overflow-y-auto z-10">
          <div className="relative z-10 w-full max-w-5xl flex flex-col items-center">
             <h2 className={`text-4xl text-gold-400 font-bold mb-12 drop-shadow-lg ${language === LanguageCode.AR ? 'font-cairo' : 'font-sans'}`}>{t.selectTour}</h2>
             
             {showResumeModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fadeIn">
                    <div className="bg-egypt-panel p-8 rounded-2xl border border-gold-500/50 max-w-sm w-full text-center">
                        <h3 className="text-xl text-white font-bold mb-2">{language === LanguageCode.AR ? 'استكمال الجولة؟' : 'Resume Tour?'}</h3>
                        <button onClick={handleResume} className="bg-gold-500 text-black py-2 px-6 rounded-lg font-bold mt-4 w-full">
                             {language === LanguageCode.AR ? 'استكمال' : 'Resume'}
                        </button>
                        <button onClick={() => { setShowResumeModal(false); setSavedState(null); }} className="text-gray-400 mt-3 text-sm underline">
                             Dismiss
                        </button>
                    </div>
                </div>
             )}

             {/* DYNAMIC TOUR GRID */}
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 w-full">
                {Object.keys(toursContent).map(tourKey => {
                    // Logic to hide tours if ticket restricts them?
                    // For now, assume strictness is handled by "Both" or specific matching, 
                    // but adhering to dynamic discovery means showing what's available.
                    // If ticket.tourType is 'Museum', we could visually dim 'Citadel'.
                    const isAllowed = ticket?.tourType === 'Both' || ticket?.tourType === tourKey;
                    
                    return (
                        <button 
                            key={tourKey} 
                            onClick={() => isAllowed ? setCurrentTourKey(tourKey) : alert("Ticket restricted")}
                            className={`group relative h-64 rounded-2xl overflow-hidden border-2 transition-all shadow-2xl ${isAllowed ? 'border-gold-600/30 hover:border-gold-500 cursor-pointer' : 'border-gray-800 grayscale opacity-50 cursor-not-allowed'}`}
                        >
                            <img 
                                src={`https://placehold.co/600x400/1a1a1a/D4AF37/png?text=${tourKey}`} 
                                alt={tourKey} 
                                className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                            />
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                <span className="text-3xl font-bold text-white">{tourKey}</span>
                                {!isAllowed && <span className="absolute bottom-4 text-xs text-red-400 bg-black/80 px-2 py-1 rounded">Locked</span>}
                            </div>
                        </button>
                    );
                })}
             </div>
             
             {Object.keys(toursContent).length === 0 && !isContentLoading && (
                 <div className="text-gray-400">No tours available currently.</div>
             )}
          </div>
        </div>
      ) : (
        /* --- MAIN PLAYER --- */
        <main className="flex-1 flex flex-col lg:flex-row h-full w-full relative overflow-hidden bg-black lg:static z-30">
           {/* Background */}
           <div className="absolute inset-0 z-0 pointer-events-none">
               <img src={currentTrack.images?.[0] || 'https://placehold.co/1080x1920/1a1a1a/D4AF37/png?text=Audio+Guide'} className="w-full h-full object-cover opacity-20 blur-xl scale-110" alt="bg" />
           </div>

           {/* --- TEXT CONTENT WITH AI SCRIPT --- */}
           <div className="relative z-10 order-2 lg:order-1 w-full lg:w-1/2 flex-1 lg:h-full overflow-y-auto bg-gradient-to-b from-black/60 to-transparent p-6 lg:p-10 pb-24 lg:pb-10">
               <div className="animate-fadeIn pb-12 lg:pb-0">
                   <span className="text-gold-500 font-bold uppercase tracking-widest text-xs mb-2 block">{currentTourKey}</span>
                   <h1 className="text-2xl lg:text-4xl font-bold text-white mb-4 leading-tight">{currentTrack.title}</h1>
                   
                   <div className="prose prose-invert prose-sm md:prose-base max-w-none text-gray-200">
                       {/* AI SCRIPT DISPLAY */}
                       {isGeneratingScript ? (
                           <div className="flex items-center gap-2 text-gold-400 animate-pulse mt-4 p-4 bg-gold-900/10 rounded-lg border border-gold-500/20">
                               <span className="text-xl">✨</span>
                               <span>Generating historical insights with AI...</span>
                           </div>
                       ) : aiScript ? (
                           <div className="mt-4">
                               <p className="leading-relaxed whitespace-pre-line">{aiScript}</p>
                               <div className="flex items-center gap-2 mt-4 text-xs text-gray-500 border-t border-gray-800 pt-2">
                                   <span>✨ Generated by Gemini AI</span>
                               </div>
                           </div>
                       ) : (
                           <p className="text-gray-500 italic mt-4">No description available.</p>
                       )}
                   </div>
               </div>
           </div>

           {/* --- MEDIA SECTION --- */}
           <div className="relative z-10 order-1 lg:order-2 w-full lg:w-1/2 h-[45vh] lg:h-full flex flex-col border-b lg:border-b-0 lg:border-l border-white/10 bg-black shrink-0">
               <div className="w-full h-full relative group cursor-pointer overflow-hidden" onClick={togglePlay}>
                   <img src={currentTrack.images?.[0] || 'https://placehold.co/800x600/1a1a1a/D4AF37/png?text=No+Image'} className="w-full h-full object-contain transition-transform duration-700 bg-black" alt="Artifact" />
                   
                   {!isPlaying && (
                       <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[1px]">
                           <div className="w-20 h-20 rounded-full bg-black/50 border border-white/20 flex items-center justify-center backdrop-blur-md shadow-2xl transform hover:scale-110 transition-transform">
                               <svg xmlns="http://www.w3.org/2000/svg" className={`h-10 w-10 text-white ${isRTL ? 'mr-1' : 'ml-1'}`} viewBox="0 0 20 20" fill="currentColor">
                                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                               </svg>
                           </div>
                       </div>
                   )}

                   {/* CONTROLS */}
                   <div 
                        className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/90 to-transparent pt-12 pb-4 px-6 z-30 flex flex-col gap-2 transition-transform duration-300"
                        onClick={(e) => e.stopPropagation()} 
                   >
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

                        <div className="w-full h-1.5 bg-white/20 rounded-full cursor-pointer relative group/progress">
                            <div className="absolute inset-0 bg-gold-500 rounded-full" style={{width: `${(currentTime / (duration || 1)) * 100}%`}}></div>
                            <input type="range" min={0} max={duration || 100} value={currentTime} onChange={handleSeek} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                        </div>
                        <div className="flex justify-between text-[10px] text-gray-400 font-mono -mt-1 select-none">
                            <span>{formatTime(currentTime)}</span>
                            <span>{formatTime(duration)}</span>
                        </div>

                        <div className="flex items-center justify-center gap-6 mt-1">
                             <button onClick={handlePlayPrev} disabled={!prevTrack} className={`p-2 ${!prevTrack ? 'text-gray-700' : 'text-white'}`}>
                                 <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                 </svg>
                             </button>

                             <button onClick={togglePlay} className="w-12 h-12 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-lg">
                                 {isPlaying ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                                 ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isRTL ? 'mr-0.5' : 'ml-0.5'}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
                                 )}
                             </button>

                             <button onClick={handlePlayNext} disabled={!nextTrack} className={`p-2 ${!nextTrack ? 'text-gray-700' : 'text-white'}`}>
                                 <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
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