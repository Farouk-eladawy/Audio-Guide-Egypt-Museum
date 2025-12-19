import React, { useState, useEffect, useRef, useMemo } from 'react';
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
        // If ticket type is 'Both', show everything. Otherwise match key exactly.
        // Also handling case-insensitive comparison just in case.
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


  // --- AI SCRIPT GENERATION / TRANSLATION ---
  useEffect(() => {
    const fetchScript = async () => {
      if (!currentTrack) {
        setAiScript('');
        return;
      }

      setIsGeneratingScript(true);
      setAiScript(''); 

      // If we have a description from Airtable
      const hasDescription = currentTrack.description && currentTrack.description.length > 10;
      
      // If we have description AND language matches English (assuming source is English) OR no need to translate
      // Note: A smarter check would be if source lang == target lang.
      // But here we rely on Gemini to translate if needed.
      
      // Call AI Service:
      // 1. If description exists -> Ask Gemini to Translate it to `language`.
      // 2. If no description -> Ask Gemini to Generate it in `language`.
      
      const script = await generateArtifactScript(
        currentTrack.title, 
        currentTrack.category, 
        language,
        currentTrack.description // Pass existing script if available
      );
      
      setAiScript(script);
      setIsGeneratingScript(false);
    };

    fetchScript();
  }, [currentTrack, language]);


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

      <AIAssistant lang={language} />

      {/* --- SIDEBAR NAVIGATION (Main List) --- */}
      <aside 
          className={`
            absolute inset-0 z-20 w-full lg:static lg:w-[25%] lg:min-w-[320px] 
            bg-egypt-panel/95 border-r border-gray-700/50 flex flex-col h-full 
            transition-transform duration-300 ease-in-out
            ${currentTrack ? 'translate-x-[-100%] rtl:translate-x-[100%] lg:translate-x-0' : 'translate-x-0'}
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
                        {/* Only show tour header if we have more than one tour or just for structure */}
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

      {/* --- MOBILE BACK BUTTON (Floating) --- */}
      {currentTrack && (
        <button 
           onClick={() => { 
             // On mobile, this 'closes' the player view by resetting track? 
             // Actually, we usually want to keep playing but show list.
             // But simpler UX: Stop playing or just hide player?
             // Let's just unset currentTrack to return to list view essentially.
             // If user wants to keep audio background, UI needs to be more complex (mini player).
             // For now, back button stops/hides player to show list.
             setCurrentTrack(null); 
             setIsPlaying(false);
           }} 
           className="lg:hidden fixed top-4 left-4 z-[100] bg-black/60 hover:bg-black/80 p-3 rounded-full text-white backdrop-blur-md border border-white/10 shadow-lg transition-transform active:scale-90"
           dir="ltr"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
        </button>
      )}

      {/* --- MAIN AREA (Player or Placeholder) --- */}
      <main className="flex-1 relative bg-black h-full overflow-hidden">
        {!currentTrack ? (
            /* DESKTOP PLACEHOLDER (Only visible on large screens because sidebar covers mobile) */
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
            /* PLAYER UI */
            <div className="flex flex-col lg:flex-row h-full w-full relative z-30 animate-fadeIn">
                {/* Background Blur */}
                <div className="absolute inset-0 z-0 pointer-events-none">
                    <img 
                        src={currentTrack.images?.[0] || 'https://placehold.co/1080x1920/1a1a1a/D4AF37/png?text=Audio+Guide'} 
                        className="w-full h-full object-cover opacity-30 blur-2xl scale-110" 
                        alt="bg" 
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent"></div>
                </div>

                {/* Left/Top: Text Content */}
                <div className="relative z-10 order-2 lg:order-1 w-full lg:w-1/2 flex-1 lg:h-full overflow-y-auto custom-scrollbar">
                    <div className="p-6 lg:p-12 pb-32 lg:pb-12">
                        <div className="inline-block px-3 py-1 mb-4 rounded-full bg-gold-500/20 border border-gold-500/30 text-gold-400 text-xs font-bold uppercase tracking-widest">
                            {currentTrack.category}
                        </div>
                        <h1 className="text-3xl lg:text-5xl font-bold text-white mb-6 leading-tight drop-shadow-md">
                            {currentTrack.title}
                        </h1>
                        
                        <div className="prose prose-invert prose-lg max-w-none text-gray-200 leading-relaxed">
                            {/* AI SCRIPT DISPLAY */}
                            {isGeneratingScript ? (
                                <div className="flex items-center gap-3 text-gold-300 animate-pulse mt-4 p-5 bg-gold-900/20 rounded-xl border border-gold-500/20">
                                    <span className="text-2xl">✨</span>
                                    <span className="font-medium">{language === LanguageCode.AR ? 'جاري تحضير النص الصوتي...' : 'Preparing audio script...'}</span>
                                </div>
                            ) : aiScript ? (
                                <div className="mt-2 bg-black/20 backdrop-blur-sm p-6 rounded-2xl border border-white/5">
                                    <h3 className="text-gold-400 font-bold mb-4 uppercase text-sm tracking-wider border-b border-white/10 pb-2">
                                        {t.script}
                                    </h3>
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

                {/* Right/Bottom: Media & Controls */}
                <div className="relative z-10 order-1 lg:order-2 w-full lg:w-1/2 h-[45vh] lg:h-full flex flex-col bg-black/20 lg:bg-transparent lg:border-l border-white/10 shrink-0">
                    <div className="w-full h-full relative group cursor-pointer overflow-hidden flex items-center justify-center" onClick={togglePlay}>
                        <img 
                            src={currentTrack.images?.[0] || 'https://placehold.co/800x600/1a1a1a/D4AF37/png?text=No+Image'} 
                            className="w-full h-full object-contain max-h-[70vh] transition-transform duration-700 hover:scale-105 drop-shadow-2xl" 
                            alt="Artifact" 
                        />
                        
                        {!isPlaying && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[2px] transition-all duration-300">
                                <div className="w-20 h-20 rounded-full bg-gold-500/90 text-black flex items-center justify-center shadow-[0_0_30px_rgba(212,175,55,0.4)] transform hover:scale-110 transition-transform">
                                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-8 w-8 ${isRTL ? 'mr-1' : 'ml-1'}`} viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                                    </svg>
                                </div>
                            </div>
                        )}

                        {/* CONTROLS OVERLAY */}
                        <div 
                            className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/90 to-transparent pt-20 pb-8 px-8 z-30 flex flex-col gap-4 transition-transform duration-300"
                            onClick={(e) => e.stopPropagation()} 
                        >
                            {/* Up Next Toast */}
                            {nextTrack && (
                                <div className="flex justify-end animate-fadeIn pointer-events-none mb-2">
                                    <button 
                                        className="pointer-events-auto bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/10 rounded-full pl-4 pr-1 py-1 flex items-center gap-3 transition-colors max-w-[200px]" 
                                        onClick={handlePlayNext}
                                    >
                                        <div className="flex flex-col text-right min-w-0">
                                            <span className="text-[10px] text-gold-400 uppercase tracking-wider font-bold">Up Next</span>
                                            <span className="text-xs text-white truncate w-full">{nextTrack.title}</span>
                                        </div>
                                        <div className="w-9 h-9 rounded-full overflow-hidden border border-gold-500/30 flex-shrink-0 bg-black">
                                            <img src={nextTrack.images?.[0] || ''} className="w-full h-full object-cover" alt="next" />
                                        </div>
                                    </button>
                                </div>
                            )}

                            {/* Progress Bar */}
                            <div className="w-full h-1.5 bg-white/20 rounded-full cursor-pointer relative group/progress">
                                <div className="absolute inset-0 bg-gold-500 rounded-full shadow-[0_0_10px_#D4AF37]" style={{width: `${(currentTime / (duration || 1)) * 100}%`}}></div>
                                <input type="range" min={0} max={duration || 100} value={currentTime} onChange={handleSeek} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                                <div className="absolute top-1/2 -mt-2 w-4 h-4 bg-white rounded-full shadow-lg opacity-0 group-hover/progress:opacity-100 transition-opacity pointer-events-none" style={{left: `${(currentTime / (duration || 1)) * 100}%`}}></div>
                            </div>
                            <div className="flex justify-between text-[11px] text-gray-400 font-mono -mt-2 select-none">
                                <span>{formatTime(currentTime)}</span>
                                <span>{formatTime(duration)}</span>
                            </div>

                            {/* Main Buttons */}
                            <div className="flex items-center justify-center gap-8 mt-2">
                                <button onClick={handlePlayPrev} disabled={!prevTrack} className={`p-3 rounded-full hover:bg-white/5 transition-colors ${!prevTrack ? 'text-gray-700 cursor-not-allowed' : 'text-white'}`}>
                                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-8 w-8 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                    </svg>
                                </button>

                                <button 
                                    onClick={togglePlay} 
                                    className="w-16 h-16 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-[0_0_20px_rgba(255,255,255,0.3)]"
                                >
                                    {isPlaying ? (
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                        </svg>
                                    ) : (
                                        <svg xmlns="http://www.w3.org/2000/svg" className={`h-8 w-8 ${isRTL ? 'mr-1' : 'ml-1'}`} viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                                        </svg>
                                    )}
                                </button>

                                <button onClick={handlePlayNext} disabled={!nextTrack} className={`p-3 rounded-full hover:bg-white/5 transition-colors ${!nextTrack ? 'text-gray-700 cursor-not-allowed' : 'text-white'}`}>
                                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-8 w-8 ${isRTL ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                    </svg>
                                </button>
                            </div>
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