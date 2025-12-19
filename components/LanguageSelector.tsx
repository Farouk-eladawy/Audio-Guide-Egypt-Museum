import React, { useState, useRef, useEffect } from 'react';
import { LanguageCode } from '../types';

interface Props {
  currentLang: LanguageCode;
  onChange: (lang: LanguageCode) => void;
}

const LANGUAGES = [
  { code: LanguageCode.AR, label: 'العربية', flag: '🇸🇦' },
  { code: LanguageCode.EN, label: 'English', flag: '🇬🇧' },
  { code: LanguageCode.FR, label: 'Français', flag: '🇫🇷' },
  { code: LanguageCode.ES, label: 'Español', flag: '🇪🇸' },
  { code: LanguageCode.DE, label: 'Deutsch', flag: '🇩🇪' },
  { code: LanguageCode.IT, label: 'Italiano', flag: '🇮🇹' },
  { code: LanguageCode.ZH, label: '中文', flag: '🇨🇳' },
  { code: LanguageCode.JA, label: '日本語', flag: '🇯🇵' },
];

export const LanguageSelector: React.FC<Props> = ({ currentLang, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentLangObj = LANGUAGES.find(l => l.code === currentLang) || LANGUAGES[1];

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative z-50" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`
          flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-300
          ${isOpen 
            ? 'bg-gold-500 border-gold-400 text-black shadow-[0_0_15px_rgba(212,175,55,0.5)]' 
            : 'bg-black/30 backdrop-blur-md border-white/20 text-white hover:bg-black/50 hover:border-gold-500/50'}
        `}
      >
        <span className="text-xl">{currentLangObj.flag}</span>
        <span className="font-medium hidden sm:block">{currentLangObj.label}</span>
        <svg 
          xmlns="http://www.w3.org/2000/svg" 
          className={`h-4 w-4 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      <div 
        className={`
          absolute top-full mt-2 right-0 w-48 
          bg-egypt-panel/95 backdrop-blur-xl border border-gold-600/30 rounded-xl shadow-2xl 
          overflow-hidden origin-top-right transition-all duration-300 ease-out
          ${isOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'}
        `}
      >
        <div className="py-2 max-h-64 overflow-y-auto custom-scrollbar">
          {LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              onClick={() => {
                onChange(lang.code);
                setIsOpen(false);
              }}
              className={`
                w-full text-left px-4 py-3 flex items-center gap-3 transition-colors
                ${currentLang === lang.code 
                  ? 'bg-gold-500/20 text-gold-400 border-l-4 border-gold-500' 
                  : 'text-gray-300 hover:bg-white/10 hover:text-white'}
              `}
            >
              <span className="text-xl">{lang.flag}</span>
              <span className="text-sm font-medium">{lang.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};