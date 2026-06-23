import React, { useState, useEffect } from 'react';
import { LanguageCode, TicketData } from '../types';
import { TRANSLATIONS } from '../constants';
import { verifyTicket, requestTicketRecovery } from '../services/authService';
import { fetchAudioContent } from '../services/contentService'; // Import fetch service
import { LanguageSelector } from './LanguageSelector';
import { BackgroundSlideshow } from './BackgroundSlideshow';
import { SystemGuide } from './SystemGuide';

interface Props {
  onLoginSuccess: (ticket: TicketData, lang: LanguageCode) => void;
}

export const Login: React.FC<Props> = ({ onLoginSuccess }) => {
  const [ticketId, setTicketId] = useState('');
  const [lang, setLang] = useState<LanguageCode>(LanguageCode.EN);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  
  // Background Images State
  const [bgImages, setBgImages] = useState<string[]>([]);
  
  // Support / Recovery State
  const [showSupport, setShowSupport] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState('');
  const [isRecovering, setIsRecovering] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isRTL = lang === LanguageCode.AR;

  // Fetch Background Images on Mount
  useEffect(() => {
    const loadBackgrounds = async () => {
      // This call is cached in the service, so it won't trigger double network requests
      // when App.tsx calls it again later.
      const response = await fetchAudioContent();
      if (response.success && response.backgroundImages && response.backgroundImages.length > 0) {
        setBgImages(response.backgroundImages);
      }
    };
    loadBackgrounds();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketId.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await verifyTicket(ticketId.trim());
      
      if (response.success && response.ticket) {
        onLoginSuccess(response.ticket, lang);
      } else {
        let errorMsg = t.errorInvalidTicket;
        if (response.error === 'wrong_date') errorMsg = t.errorWrongDate;
        else if (response.error === 'expired' || response.status === 'Used') errorMsg = t.errorExpired;
        
        setError(errorMsg || response.message || 'Error');
      }
    } catch (err) {
      setError('Connection failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!recoveryInput.trim()) return;

      setIsRecovering(true);
      setRecoveryMessage(null);

      const result = await requestTicketRecovery(recoveryInput.trim());

      setIsRecovering(false);
      if (result.success) {
          setRecoveryMessage({ 
              type: 'success', 
              text: lang === LanguageCode.AR ? 'تم إرسال الطلب بنجاح. سنقوم بمراجعة بياناتك وإرسال التذكرة إليك قريبًا.' : 'Request sent successfully. We will verify your details and send the ticket shortly.' 
          });
          setRecoveryInput('');
      } else {
          setRecoveryMessage({ 
              type: 'error', 
              text: result.message || (lang === LanguageCode.AR ? 'حدث خطأ أثناء الإرسال.' : 'Failed to send request.') 
          });
      }
  };

  const services = [
    {
        icon: "🎧",
        title: t.serviceAudio,
        desc: t.serviceAudioDesc
    },
    {
        icon: "🗺️",
        title: t.serviceMap,
        desc: t.serviceMapDesc
    },
    {
        icon: "🏛️",
        title: t.serviceHistory,
        desc: t.serviceHistoryDesc
    }
  ];

  return (
    <div 
      className={`min-h-screen flex flex-col relative font-sans text-white overflow-x-hidden transition-all duration-300`}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <BackgroundSlideshow images={bgImages} />

      {/* --- Header --- */}
      {/* Changed z-index from z-10 to z-50 to ensure language dropdown appears ABOVE the main content */}
      <header className="relative z-50 w-full p-6 flex flex-col sm:flex-row justify-between items-center gap-4">
         <div className="flex items-center gap-2 bg-black/30 px-4 py-2 rounded-full backdrop-blur-md border border-white/10">
             <div className="w-8 h-8 bg-gold-500 rounded-full flex items-center justify-center text-black font-bold text-lg shadow-[0_0_15px_#D4AF37]">
                 E
             </div>
             <span className="text-white font-bold text-base hidden sm:block tracking-wider">EGYPT GUIDE</span>
         </div>
         
         <div className="flex items-center gap-3">
             <button 
                 onClick={() => setShowGuide(true)}
                 className="bg-black/30 hover:bg-black/50 border border-gold-500/40 hover:border-gold-500 text-gold-400 font-bold py-2 px-4 rounded-full transition-all text-xs flex items-center gap-1.5 whitespace-nowrap shadow-lg active:scale-95"
             >
                 <span>📖</span>
                 <span>{lang === LanguageCode.AR ? "دليل النظام" : "Guide"}</span>
             </button>
             <LanguageSelector currentLang={lang} onChange={setLang} />
            <button 
                onClick={() => { setIsModalOpen(true); setShowSupport(false); setRecoveryMessage(null); }}
                className="bg-gold-500 hover:bg-gold-400 text-black font-bold py-2 px-6 rounded-full shadow-lg transition-transform hover:scale-105 whitespace-nowrap text-sm"
            >
                {t.loginBtn}
            </button>
         </div>
      </header>

      {/* --- Hero Section --- */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="mb-8 animate-fadeIn">
            <h1 className={`text-5xl md:text-7xl font-bold text-white mb-4 drop-shadow-[0_4px_4px_rgba(0,0,0,0.8)] ${lang === LanguageCode.AR ? 'font-cairo' : ''}`}>
                {t.welcomeTitle}
            </h1>
            <p className={`text-xl md:text-2xl text-gold-200 font-light tracking-wide drop-shadow-md bg-black/20 backdrop-blur-sm inline-block px-6 py-2 rounded-full ${lang === LanguageCode.AR ? 'font-cairo' : ''}`}>
                {t.welcomeSubtitle}
            </p>
            <div className="h-1 w-32 bg-gold-500 mx-auto mt-6 rounded-full shadow-[0_0_10px_#D4AF37]"></div>
        </div>
      </main>

      {/* --- Services Section --- */}
      <section className="relative z-10 w-full py-16 bg-gradient-to-t from-black via-black/80 to-transparent">
          <div className="max-w-6xl mx-auto px-6">
              <h2 className={`text-3xl font-bold text-gold-400 text-center mb-10 drop-shadow-lg ${lang === LanguageCode.AR ? 'font-cairo' : ''}`}>
                  {t.servicesTitle}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {services.map((s, idx) => (
                      <div key={idx} className="bg-black/40 backdrop-blur-md p-6 rounded-2xl border border-white/10 hover:border-gold-500/50 transition-all hover:bg-black/60 group shadow-lg transform hover:-translate-y-1">
                          <div className="text-4xl mb-4 group-hover:scale-110 transition-transform duration-300 drop-shadow-md">{s.icon}</div>
                          <h3 className={`text-xl font-bold text-white mb-2 ${lang === LanguageCode.AR ? 'font-cairo' : ''}`}>{s.title}</h3>
                          <p className="text-gray-300 text-sm leading-relaxed">{s.desc}</p>
                      </div>
                  ))}
              </div>
          </div>
          
          {/* --- Powered By Footer --- */}
          <div className="mt-16 flex flex-col items-center justify-center gap-2 opacity-80 hover:opacity-100 transition-opacity pb-8">
              <span className="text-xs text-gray-400 uppercase tracking-widest font-semibold">Powered By</span>
              <div className="bg-white/90 backdrop-blur-sm px-4 py-2 rounded-lg shadow-lg">
                  <img 
                      src="https://ftstravels.com/cropped-logo-2.png" 
                      alt="FTS Travels" 
                      className="h-8 md:h-10 object-contain" 
                  />
              </div>
          </div>
      </section>

      {/* --- Login Modal --- */}
      {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
              <div 
                className="bg-egypt-panel w-full max-w-md p-8 rounded-2xl shadow-2xl border border-gold-600/50 relative transform transition-all scale-100"
                onClick={(e) => e.stopPropagation()}
              >
                  <button 
                    onClick={() => setIsModalOpen(false)}
                    className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
                  >
                      ✕
                  </button>

                  <h2 className={`text-2xl font-bold text-gold-400 mb-6 text-center ${lang === LanguageCode.AR ? 'font-cairo' : ''}`}>
                      {t.loginBtn}
                  </h2>

                  {!showSupport ? (
                    // Login Form
                    <>
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div>
                                <label className="block text-gray-300 mb-2 text-sm font-medium">
                                {t.loginPrompt}
                                </label>
                                <input
                                type="text"
                                value={ticketId}
                                onChange={(e) => setTicketId(e.target.value)}
                                placeholder={t.ticketPlaceholder}
                                className="w-full px-4 py-3 rounded-xl bg-black/40 border border-gray-600 text-white placeholder-gray-500 focus:outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500 transition-all text-center uppercase tracking-widest text-lg font-bold"
                                autoFocus
                                />
                            </div>

                            {error && (
                                <div className="p-3 bg-red-900/40 border border-red-500/30 rounded-lg text-red-200 text-sm text-center">
                                {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isLoading}
                                className={`
                                w-full py-3 px-6 rounded-xl font-bold text-lg shadow-lg
                                transition-all duration-300
                                ${isLoading 
                                    ? 'bg-gray-600 cursor-not-allowed opacity-70' 
                                    : 'bg-gold-500 hover:bg-gold-400 text-black hover:scale-[1.02]'}
                                `}
                            >
                                {isLoading ? t.loading : t.submitButton}
                            </button>
                        </form>
                        <div className="mt-6 text-center">
                            <button 
                                onClick={() => setShowSupport(true)}
                                className="text-xs text-gray-400 hover:text-gold-400 underline transition-colors"
                            >
                                {t.forgotTicket}
                            </button>
                        </div>
                    </>
                  ) : (
                    // Support / Recovery Form
                    <div className="space-y-4 animate-fadeIn">
                         <p className="text-sm text-gray-300 text-center mb-2">
                            {lang === LanguageCode.AR 
                              ? 'أدخل البريد الإلكتروني أو رقم الهاتف المسجل لاستعادة التذكرة.'
                              : 'Enter your registered Email or Phone to retrieve your ticket.'}
                         </p>

                         {/* Recovery Input Form */}
                         <form onSubmit={handleRecoverySubmit} className="space-y-3">
                             <input 
                                type="text"
                                value={recoveryInput}
                                onChange={(e) => setRecoveryInput(e.target.value)}
                                placeholder={lang === LanguageCode.AR ? "بريد إلكتروني / رقم هاتف" : "Email / Phone Number"}
                                className="w-full px-4 py-3 rounded-xl bg-black/40 border border-gray-600 text-white placeholder-gray-500 focus:outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500"
                             />
                             <button
                                type="submit"
                                disabled={isRecovering}
                                className="w-full py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-semibold transition-colors disabled:opacity-50"
                             >
                                 {isRecovering 
                                    ? (lang === LanguageCode.AR ? 'جاري الإرسال...' : 'Sending...') 
                                    : (lang === LanguageCode.AR ? 'استرجاع التذكرة' : 'Retrieve Ticket')}
                             </button>
                         </form>

                         {/* Status Message */}
                         {recoveryMessage && (
                             <div className={`p-3 rounded-lg text-sm text-center border ${recoveryMessage.type === 'success' ? 'bg-green-900/30 border-green-500/50 text-green-200' : 'bg-red-900/30 border-red-500/50 text-red-200'}`}>
                                 {recoveryMessage.text}
                             </div>
                         )}

                         <div className="relative flex py-2 items-center">
                            <div className="flex-grow border-t border-gray-700"></div>
                            <span className="flex-shrink mx-4 text-gray-500 text-xs">OR</span>
                            <div className="flex-grow border-t border-gray-700"></div>
                        </div>

                         {/* Manual Contacts */}
                         <div className="flex flex-col gap-3">
                            <a 
                                href="https://wa.me/201030774440"
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-center gap-3 p-3 bg-[#25D366]/10 text-[#25D366] rounded-lg hover:bg-[#25D366]/20 transition-colors text-sm font-bold border border-[#25D366]/30"
                            >
                                <span className="text-xl">📱</span>
                                <span>WhatsApp Support</span>
                            </a>
                            <a 
                                href="mailto:Booking@ftstravels.com"
                                className="flex items-center justify-center gap-3 p-3 bg-blue-500/10 text-blue-400 rounded-lg hover:bg-blue-500/20 transition-colors text-sm font-bold border border-blue-500/30"
                            >
                                <span className="text-xl">✉️</span>
                                <span>Email Support</span>
                            </a>
                         </div>
                         
                         <div className="text-center mt-2">
                             <button onClick={() => setShowSupport(false)} className="text-xs text-gray-500 hover:text-white underline">
                                 {t.back}
                             </button>
                         </div>
                    </div>
                  )}
              </div>
          </div>
      )}
      {/* --- System Guide Modal --- */}
      {showGuide && (
          <SystemGuide currentLang={lang} onClose={() => setShowGuide(false)} />
      )}
    </div>
  );
};