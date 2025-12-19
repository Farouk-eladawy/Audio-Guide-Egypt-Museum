import React, { useState, useRef } from 'react';
import { transcribeAudio, analyzeImage, searchGrounded } from '../services/aiService';
import { LanguageCode } from '../types';
import { TRANSLATIONS } from '../constants';

interface Props {
  lang: LanguageCode;
}

type Tab = 'search' | 'voice' | 'camera';

export const AIAssistant: React.FC<Props> = ({ lang }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('search');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [sources, setSources] = useState<{ title: string; uri: string }[] | undefined>(undefined);
  const [query, setQuery] = useState('');
  
  // Voice State
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Camera Input Ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isRTL = lang === LanguageCode.AR;

  // --- HANDLERS ---

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setResult(null);
    setSources(undefined);
    
    try {
      const response = await searchGrounded(query);
      setResult(response.text);
      setSources(response.sources);
    } catch (err: any) {
      setResult(`AI Error: ${err.message || "Connection failed"}`);
    } finally {
      setLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        setLoading(true);
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = (reader.result as string).split(',')[1];
          try {
            const text = await transcribeAudio(base64Audio, 'audio/webm');
            setResult(text);
          } catch (err: any) {
            setResult(`Transcription Error: ${err.message}`);
          } finally {
            setLoading(false);
          }
        };
      };

      mediaRecorder.start();
      setIsRecording(true);
      setResult(null);
    } catch (err) {
      console.error("Mic Error:", err);
      alert("Microphone access denied.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setLoading(true);
      setResult(null);
      
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onloadend = async () => {
        const base64Image = (reader.result as string).split(',')[1];
        try {
          const text = await analyzeImage(base64Image);
          setResult(text);
        } catch (err: any) {
          setResult(`Image Error: ${err.message}`);
        } finally {
          setLoading(false);
        }
      };
    }
  };

  // --- RENDER ---

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-20 right-4 z-50 w-14 h-14 bg-gradient-to-r from-gold-600 to-gold-400 rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-transform animate-bounce-slow"
        title={t.ai_assistant}
      >
        <span className="text-2xl">✨</span>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fadeIn" onClick={() => setIsOpen(false)}>
      <div 
        className="bg-egypt-panel w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-gold-600/50 flex flex-col max-h-[80vh]"
        onClick={e => e.stopPropagation()}
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-black to-gray-900 p-4 flex justify-between items-center border-b border-white/10">
          <h3 className="text-gold-400 font-bold flex items-center gap-2">
            <span>✨</span> {t.ai_assistant}
          </h3>
          <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-white">✕</button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10">
          <button onClick={() => setActiveTab('search')} className={`flex-1 p-3 text-sm font-bold transition-colors ${activeTab === 'search' ? 'bg-gold-500/10 text-gold-400 border-b-2 border-gold-500' : 'text-gray-400 hover:text-white'}`}>{t.ai_ask}</button>
          <button onClick={() => setActiveTab('voice')} className={`flex-1 p-3 text-sm font-bold transition-colors ${activeTab === 'voice' ? 'bg-gold-500/10 text-gold-400 border-b-2 border-gold-500' : 'text-gray-400 hover:text-white'}`}>{t.ai_listen}</button>
          <button onClick={() => setActiveTab('camera')} className={`flex-1 p-3 text-sm font-bold transition-colors ${activeTab === 'camera' ? 'bg-gold-500/10 text-gold-400 border-b-2 border-gold-500' : 'text-gray-400 hover:text-white'}`}>{t.ai_scan}</button>
        </div>

        {/* Content */}
        <div className="p-4 flex-1 overflow-y-auto bg-black/40 min-h-[300px]">
          
          {/* SEARCH TAB */}
          {activeTab === 'search' && (
            <div className="flex flex-col h-full">
               <form onSubmit={handleSearch} className="flex gap-2 mb-4">
                 <input 
                   type="text" 
                   value={query}
                   onChange={e => setQuery(e.target.value)}
                   placeholder={t.ai_placeholder_text}
                   className="flex-1 bg-black/50 border border-gray-600 rounded-lg px-4 py-2 text-white focus:border-gold-500 focus:outline-none"
                 />
                 <button type="submit" disabled={loading} className="bg-gold-600 hover:bg-gold-500 text-black px-4 py-2 rounded-lg font-bold">
                   {loading ? '...' : '➤'}
                 </button>
               </form>
            </div>
          )}

          {/* VOICE TAB */}
          {activeTab === 'voice' && (
            <div className="flex flex-col items-center justify-center h-full gap-6">
               <div className={`w-24 h-24 rounded-full flex items-center justify-center transition-all ${isRecording ? 'bg-red-500/20 animate-pulse border-4 border-red-500' : 'bg-gray-700 border-4 border-gray-600'}`}>
                   <span className="text-4xl">🎙️</span>
               </div>
               <button 
                 onClick={isRecording ? stopRecording : startRecording}
                 className={`px-8 py-3 rounded-full font-bold text-lg transition-transform active:scale-95 ${isRecording ? 'bg-red-500 text-white' : 'bg-gold-500 text-black'}`}
               >
                 {isRecording ? t.ai_record_stop : t.ai_record_start}
               </button>
               {isRecording && <p className="text-gray-400 animate-pulse">{t.ai_placeholder_listening}</p>}
            </div>
          )}

          {/* CAMERA TAB */}
          {activeTab === 'camera' && (
            <div className="flex flex-col items-center justify-center h-full gap-6">
               <input 
                  type="file" 
                  accept="image/*" 
                  capture="environment" 
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                  className="hidden" 
               />
               <button 
                 onClick={() => fileInputRef.current?.click()}
                 className="w-full h-32 border-2 border-dashed border-gray-500 rounded-xl flex flex-col items-center justify-center hover:border-gold-500 hover:bg-gold-500/10 transition-colors gap-2"
               >
                 <span className="text-4xl">📸</span>
                 <span className="text-gray-400 font-bold">{t.ai_upload_image}</span>
               </button>
            </div>
          )}

          {/* RESULT AREA */}
          <div className="mt-4">
            {loading && (
              <div className="flex items-center justify-center p-4">
                <div className="w-8 h-8 border-4 border-gold-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
            
            {result && !loading && (
              <div className="bg-white/10 p-4 rounded-lg border border-white/5 animate-fadeIn">
                 <div className="prose prose-invert prose-sm max-w-none text-white">
                    {/* Render Markdown-like simple format */}
                    {result.split('\n').map((line, i) => <p key={i} className="mb-2">{line}</p>)}
                 </div>
                 
                 {sources && sources.length > 0 && (
                   <div className="mt-4 pt-4 border-t border-white/10">
                     <h4 className="text-xs text-gold-400 font-bold uppercase mb-2">{t.ai_sources}</h4>
                     <ul className="space-y-1">
                       {sources.map((src, i) => (
                         <li key={i}>
                           <a href={src.uri} target="_blank" rel="noreferrer" className="text-blue-300 text-xs hover:underline flex items-center gap-1">
                             🔗 {src.title}
                           </a>
                         </li>
                       ))}
                     </ul>
                   </div>
                 )}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};