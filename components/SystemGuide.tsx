import React, { useState, useEffect } from 'react';
import { LanguageCode } from '../types';
import { guideQuery } from '../services/guideLink';

interface SystemGuideProps {
  currentLang: LanguageCode;
  onClose: () => void;
}

export const SystemGuide: React.FC<SystemGuideProps> = ({ currentLang, onClose }) => {
  const [guideLang, setGuideLang] = useState<LanguageCode>(currentLang);
  const [bookingId, setBookingId] = useState('546980816555');
  const [copied, setCopied] = useState(false);
  const [linkNote, setLinkNote] = useState('');
  const [resolvedGuide, setResolvedGuide] = useState<'' | 'GM' | 'PY'>('');
  const [activeStep, setActiveStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  const isRTL = guideLang === LanguageCode.AR;

  // Local Translations
  const localT = {
    ar: {
      title: "دليل تشغيل النظام الديناميكي",
      subtitle: "كيف يعمل نظام الروابط الذكية المخصصة للعملاء؟",
      closeBtn: "إغلاق الدليل",
      generatorTitle: "مُولّد الروابط الذكية السريع",
      generatorDesc: "أدخل رقم الحجز الخاص بالعميل هنا لتوليد رابط الدخول المباشر:",
      bookingPlaceholder: "أدخل رقم الحجز...",
      generatedLink: "الرابط المخصص للعميل:",
      copyBtn: "نسخ الرابط",
      copiedText: "تم النسخ بنجاح!",
      whatsappBtn: "إنشاء رسالة واتساب جاهزة للعميل",
      whatsappTemplate: (link: string, guide: string) => guide === 'PY'
        ? `مرحباً بك! هذا هو الدليل الصوتي للأهرامات من FTS Travels. الرابط يفتح في يوم الرحلة: ${link}`
        : `مرحباً بك! هذا هو الدليل الصوتي الخاص بك لزيارة المتحف المصري الكبير والقلعة من FTS Travels. يمكنك بدء جولتك مباشرة بدون كلمة مرور من الرابط التالي: ${link}`,
      
      // Simulation steps
      step0Title: "السماح بالدخول التلقائي",
      step0Desc: "يتلقى العميل رابطًا مخصصًا يحتوي على معرّف الحجز الخاص به مبني بدقة كالتالي:",
      step1Title: "إرسال الرابط عبر الواتساب",
      step1Desc: "تقوم بإرسال الرابط للعميل عبر رسالة نصية أو واتساب. بمجرد الضغط عليه، يتجاوز العميل شاشة تسجيل الدخول بالكامل.",
      step2Title: "التعرف الذكي على الحجز",
      step2Desc: "يقوم نظام Egypt Guide بقراءة رابط الدومين الذكي واستخراج رقم الحجز والتحقق منه تلقائياً.",
      step3Title: "استعراض خطة الرحلة المخصصة",
      step3Desc: "يعرض التطبيق جولات مخصصة للعميل بناءً على نوع حجز تذكرته (المتحف فقط، القلعة فقط، أو كلاهما).",

      simulatedMsg: "اضغط على الرابط التالي لبدء الدليل الصوتي الخاص بك مباشرة بدون كلمة مرور:",
      whatsappPlaceholder: "دردشة واتساب - خدمة العملاء",
      clickPrompt: "انقر على الرابط لمحاكاة تجربة العميل 👇",
      successNotice: "🎉 تم التحقق بنجاح! العميل الآن يشكّل تجربته الصوتية بالكامل دون تعقيد.",
      howItWorksHeader: "آلية عمل تدفق النظام التفاعلي",
      stepLabel: "خطوة",
      prev: "السابق",
      next: "التالي",
      pause: "إيقاف المحاكاة المؤقت",
      play: "تشغيل المحاكاة"
    },
    en: {
      title: "Dynamic System Operator Guide",
      subtitle: "How does the customer-specific smart link system work?",
      closeBtn: "Close Guide",
      generatorTitle: "Instant Smart Link Generator",
      generatorDesc: "Enter the customer's booking number here to generate their direct access link:",
      bookingPlaceholder: "Enter booking number...",
      generatedLink: "Generated Link for Customer:",
      copyBtn: "Copy Link",
      copiedText: "Copied successfully!",
      whatsappBtn: "Generate WhatsApp Client Message",
      whatsappTemplate: (link: string, guide: string) => guide === 'PY'
        ? `Welcome! This is your FTS Travels audio guide for the pyramids. The link opens on the day of your trip: ${link}`
        : `Welcome! This is your personal audio guide for your visit to the Grand Egyptian Museum and the Citadel from FTS Travels. Start your tour instantly without a password using this link: ${link}`,
      
      // Simulation steps
      step0Title: "Auto-Login Authorization",
      step0Desc: "The client receives a dedicated link embedded with their specific booking number structure:",
      step1Title: "Sending via WhatsApp/SMS",
      step1Desc: "You send the customized link to the client. Upon clicking it, they cleanly bypass any manual login pages.",
      step2Title: "Smart Ticket Recognition",
      step2Desc: "The Egypt Guide system detects the domain extension query, extracts the Booking ID, and verifies it instantly.",
      step3Title: "Customized Tour Dashboard",
      step3Desc: "The app updates to show the specific audio tracks matching their ticket permissions (Museum, Citadel, or both).",

      simulatedMsg: "Tap the link below to access your custom audio guide instantly:",
      whatsappPlaceholder: "WhatsApp Chat - Customer Support",
      clickPrompt: "Click the link to simulate the client's experience 👇",
      successNotice: "🎉 Verified! The client enters their tour seamlessly with zero login friction.",
      howItWorksHeader: "Interactive Flow Simulation",
      stepLabel: "Step",
      prev: "Previous",
      next: "Next",
      pause: "Pause Simulation",
      play: "Play Simulation"
    }
  };

  const t = localT[guideLang === LanguageCode.AR ? 'ar' : 'en'];

  // Handle auto-playback of simulation slides
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying) {
      timer = setInterval(() => {
        setActiveStep((prev) => (prev + 1) % 4);
      }, 5500);
    }
    return () => clearInterval(timer);
  }, [isPlaying]);

  const resolveGuide = async () => {
    const id = bookingId.trim();
    if (!id) return null;
    const response = await fetch('/.netlify/functions/verify-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketId: id, purpose: 'link' })
    });
    const data = await response.json();
    const code = data && data.ticket && data.ticket.guide;
    if (data && data.success && (code === 'GM' || code === 'PY')) {
      setResolvedGuide(code);
      setLinkNote('');
      return code as 'GM' | 'PY';
    }
    setResolvedGuide('');
    setLinkNote((data && data.message) || 'This option has no audio guide.');
    return null;
  };

  const handleCopyLink = async () => {
    const code = await resolveGuide();
    if (!code) return;
    const link = window.location.origin + guideQuery(code, bookingId.trim());
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyWhatsApp = async () => {
    const code = await resolveGuide();
    if (!code) return;
    const link = window.location.origin + guideQuery(code, bookingId.trim());
    navigator.clipboard.writeText(t.whatsappTemplate(link, code));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const steps = [
    {
      title: t.step0Title,
      desc: t.step0Desc,
      visual: (
        <div className="flex flex-col items-center justify-center h-full p-4">
          <div className="bg-black/50 p-4 rounded-xl border border-gold-500/20 text-center space-y-3 max-w-sm w-full shadow-lg">
            <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">{t.stepLabel} 1</span>
            <div className="text-sm font-mono text-gray-300 break-all bg-black/60 p-3 rounded-lg border border-gray-800">
              http://tiqets.ftstravels.net/<span className="text-gold-400 font-bold">?GM/ticketId=</span>
              <span className="text-green-400 font-bold underline animate-pulse">{bookingId}</span>
            </div>
            <p className="text-xs text-gray-400">
              {guideLang === LanguageCode.AR 
                ? "يتم دمج كود العميل مباشرة ليقوم النظام بالتحقق الآلي" 
                : "The client code is embedded directly for seamless database verification."}
            </p>
          </div>
        </div>
      )
    },
    {
      title: t.step1Title,
      desc: t.step1Desc,
      visual: (
        <div className="flex flex-col items-center justify-center h-full p-4">
          <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-2xl w-full max-w-xs shadow-2xl overflow-hidden">
            {/* WhatsApp Header */}
            <div className="bg-[#075E54] p-3 text-white flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-emerald-700 flex items-center justify-center font-bold text-xs">FTS</div>
              <div>
                <h4 className="text-xs font-bold">{t.whatsappPlaceholder}</h4>
                <span className="text-[10px] text-emerald-200">online</span>
              </div>
            </div>
            {/* Message bubble */}
            <div className="p-3 space-y-2 bg-[#0b141a]">
              <div className="bg-[#0b2b1c] border border-emerald-800 text-gray-200 p-2.5 rounded-lg rounded-tl-none text-xs break-words shadow relative">
                <p className="mb-1">{t.simulatedMsg}</p>
                <span className="text-emerald-400 underline cursor-pointer hover:text-emerald-300 break-all block py-1">
                  http://tiqets.ftstravels.net/?GM/ticketId={bookingId}
                </span>
                <span className="text-[9px] text-gray-400 float-right">10:00 AM</span>
                <div className="clear-both"></div>
              </div>
              <p className="text-[10px] text-center text-gray-500 italic animate-bounce mt-2">{t.clickPrompt}</p>
            </div>
          </div>
        </div>
      )
    },
    {
      title: t.step2Title,
      desc: t.step2Desc,
      visual: (
        <div className="flex flex-col items-center justify-center h-full p-4 relative">
          <div className="w-full max-w-sm bg-black/60 border border-gold-500/30 rounded-2xl p-6 text-center space-y-4">
            <div className="flex justify-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-xl">🔗</div>
              <div className="w-10 h-10 rounded-full border-2 border-dashed border-gold-500/50 flex items-center justify-center animate-spin text-xl">⚙️</div>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-xl">✅</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-gray-500 font-mono">EXTRACTING PARAMETER</div>
              <div className="font-mono text-gold-400 font-bold text-sm bg-gray-900 px-3 py-1.5 rounded-lg">
                GM/ticketId = "{bookingId}"
              </div>
            </div>
            <div className="text-green-400 font-bold text-sm flex items-center justify-center gap-2 animate-pulse">
              <span>●</span> {guideLang === LanguageCode.AR ? "تحقق ناجح مع قاعدة البيانات" : "Successful Baserow Validation"}
            </div>
          </div>
        </div>
      )
    },
    {
      title: t.step3Title,
      desc: t.step3Desc,
      visual: (
        <div className="flex flex-col items-center justify-center h-full p-4">
          <div className="w-full max-w-sm bg-[#2d2d2d] rounded-2xl border border-gold-500/40 p-4 shadow-2xl relative overflow-hidden">
            {/* Simulated app top-bar */}
            <div className="flex justify-between items-center border-b border-gray-700/50 pb-2 mb-3">
              <span className="text-[10px] text-gold-400 font-bold uppercase tracking-wider">EGYPT AUDIO GUIDE</span>
              <span className="text-[9px] bg-green-500 text-black font-thin px-1.5 py-0.5 rounded-full">{guideLang === LanguageCode.AR ? "حساب نشط" : "Active Client"}</span>
            </div>
            
            {/* Simulated Custom Content */}
            <div className="space-y-2">
              <div className="h-6 w-full bg-gold-400 text-black px-2 py-0.5 rounded font-bold text-xs flex justify-between items-center">
                <span>{guideLang === LanguageCode.AR ? "جولتك: المتحف والقلعة معاً" : "Your Tour: Museum + Citadel"}</span>
                <span>🎧</span>
              </div>
              <div className="bg-black/40 p-2 rounded border border-white/5 space-y-1">
                <div className="h-3 w-3/4 bg-gray-600 rounded"></div>
                <div className="h-2 w-1/2 bg-gray-700 rounded"></div>
              </div>
              <div className="bg-black/40 p-2 rounded border border-white/5 space-y-1">
                <div className="h-3 w-4/5 bg-gray-600 rounded"></div>
                <div className="h-2 w-2/3 bg-gray-700 rounded"></div>
              </div>
            </div>
            
            <p className="text-[11px] text-emerald-400 font-bold text-center mt-3 bg-emerald-900/20 py-1 rounded">
              {t.successNotice}
            </p>
          </div>
        </div>
      )
    }
  ];

  return (
    <div 
      className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex flex-col items-center justify-start p-4 md:p-8 overflow-y-auto"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-4xl bg-[#1e1e1e] border border-gold-500/30 rounded-3xl overflow-hidden shadow-2xl my-auto animate-fadeIn flex flex-col">
        {/* Top Header */}
        <div className="bg-egypt-panel p-6 border-b border-gray-800 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🛎️</span>
            <div>
              <h2 className="text-xl md:text-2xl font-bold text-white tracking-wide">{t.title}</h2>
              <p className="text-xs text-gold-400 font-medium">{t.subtitle}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {/* Language Switcher for Guide */}
            <div className="bg-black/40 p-1 rounded-full border border-white/10 flex">
              <button 
                onClick={() => setGuideLang(LanguageCode.AR)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${guideLang === LanguageCode.AR ? 'bg-gold-500 text-black shadow-lg' : 'text-gray-400 hover:text-white'}`}
              >
                العربية
              </button>
              <button 
                onClick={() => setGuideLang(LanguageCode.EN)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${guideLang === LanguageCode.EN ? 'bg-gold-500 text-black shadow-lg' : 'text-gray-400 hover:text-white'}`}
              >
                English
              </button>
            </div>

            <button 
              onClick={onClose}
              className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-4 py-2 rounded-xl text-xs font-bold transition-all"
            >
              {t.closeBtn}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 divide-y lg:divide-y-0 lg:divide-x lg:divide-gray-800">
          
          {/* LEFT: Live URL Generator */}
          <div className="lg:col-span-5 p-6 md:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-gold-500 animate-ping"></span>
                <h3 className="text-lg font-bold text-white">{t.generatorTitle}</h3>
              </div>
              <p className="text-sm text-gray-400">{t.generatorDesc}</p>
              
              <div className="space-y-2">
                <input 
                  type="text"
                  value={bookingId}
                  onChange={(e) => { setBookingId(e.target.value); setResolvedGuide(''); setLinkNote(''); }}
                  placeholder={t.bookingPlaceholder}
                  className="w-full bg-black/60 border border-gray-700 rounded-xl px-4 py-3 text-white font-mono text-center tracking-wider focus:outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500"
                />
              </div>

              {/* Display Resulting link */}
              <div className="bg-black/40 border border-white/5 rounded-2xl p-4 space-y-2">
                <span className="text-xs text-gold-500 font-bold block">{t.generatedLink}</span>
                <p className="font-mono text-xs select-all text-gray-300 break-all bg-black/80 p-3 rounded-lg border border-gray-900">
                  {resolvedGuide ? window.location.origin + guideQuery(resolvedGuide, bookingId.trim()) : (guideLang === LanguageCode.AR ? 'انسخ الرابط بعد التأكد من رقم الحجز' : 'Copy the link after the booking number is checked')}
                </p>
                {linkNote ? <p className="text-xs text-red-300">{linkNote}</p> : null}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-gray-800">
              <button 
                onClick={handleCopyLink}
                className="w-full bg-gold-500 hover:bg-gold-400 text-black py-3 rounded-xl font-bold text-sm tracking-wide transition-all transform active:scale-95 flex items-center justify-center gap-2"
              >
                <span>📋</span> {copied ? t.copiedText : t.copyBtn}
              </button>

              <button 
                onClick={handleCopyWhatsApp}
                className="w-full bg-[#25D366]/20 hover:bg-[#25D366]/30 text-[#25D366] border border-[#25D366]/30 py-3 rounded-xl font-bold text-xs tracking-wide transition-all transform active:scale-95 flex items-center justify-center gap-2"
              >
                <span>💬</span> {t.whatsappBtn}
              </button>
            </div>
          </div>

          {/* RIGHT: HTML/CSS/JS Simulated Walkthrough Video */}
          <div className="lg:col-span-7 bg-black/20 p-6 md:p-8 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>🎬</span> {t.howItWorksHeader}
                </h3>
                {/* Play/Pause control for simulation */}
                <button 
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="text-xs text-gray-400 hover:text-white flex items-center gap-1.5 bg-black/40 border border-white/10 px-2 py-1 rounded-full transition-colors"
                >
                  <span>{isPlaying ? "⏸️" : "▶️"}</span>
                  <span>{isPlaying ? t.pause : t.play}</span>
                </button>
              </div>

              {/* Simulated Screen / Content Display area with transition */}
              <div className="aspect-[4/3] bg-gradient-to-b from-[#151515] to-[#121212] border border-gray-800 rounded-2xl overflow-hidden relative shadow-2xl flex flex-col">
                {/* Video HUD status bar */}
                <div className="px-4 py-2 bg-black/40 border-b border-white/5 flex items-center justify-between text-[10px] text-gray-500 font-mono">
                  <span>SYSTEM_FLOW_PLAYER.MP4</span>
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>
                    <span>LIVE SIMULATOR</span>
                  </div>
                </div>

                <div className="flex-1 min-h-0 bg-black/20">
                  {steps[activeStep].visual}
                </div>

                {/* Subtitle / Caption for current step */}
                <div className="p-4 bg-black/60 border-t border-white/5 text-center min-h-[80px] flex flex-col justify-center">
                  <h4 className="text-gold-400 font-bold text-sm mb-1">{steps[activeStep].title}</h4>
                  <p className="text-xs text-gray-300 leading-relaxed max-w-xl mx-auto">{steps[activeStep].desc}</p>
                </div>
              </div>
            </div>

            {/* Navigation / Progress indicators */}
            <div className="flex items-center justify-between pt-4 border-t border-gray-800 mt-6 gap-4">
              <button 
                onClick={() => { setIsPlaying(false); setActiveStep((prev) => (prev - 1 + 4) % 4); }}
                className="text-xs text-gray-400 hover:text-white flex items-center gap-1 transition-colors"
              >
                <span>{isRTL ? "←" : "→"}</span>
                <span>{t.prev}</span>
              </button>

              {/* Progress Dots */}
              <div className="flex gap-2.5">
                {steps.map((_, idx) => (
                  <button 
                    key={idx}
                    onClick={() => { setIsPlaying(false); setActiveStep(idx); }}
                    className={`h-2.5 rounded-full transition-all duration-300 ${idx === activeStep ? 'w-8 bg-gold-400' : 'w-2.5 bg-gray-700 hover:bg-gray-500'}`}
                  />
                ))}
              </div>

              <button 
                onClick={() => { setIsPlaying(false); setActiveStep((prev) => (prev + 1) % 4); }}
                className="text-xs text-gray-400 hover:text-white flex items-center gap-1 transition-colors"
              >
                <span>{t.next}</span>
                <span>{isRTL ? "→" : "←"}</span>
              </button>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
};
