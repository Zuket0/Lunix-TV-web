"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/utils/supabase/client";
import { DICTIONARY} from "@/lib/constants";
import { 
  Play, Plus, Check, ArrowLeft, Loader2, AlertTriangle, Search, Clock3, 
  Pause, RotateCcw, RotateCw, Maximize, Volume2, VolumeX, SkipForward, X, MenuIcon, Settings, Star, Eye, ChevronRight, ChevronLeft, Subtitles
} from "lucide-react";

const AVATARS = [
  { id: 1, gradient: "from-[#BB86FC] to-indigo-600" },
  { id: 2, gradient: "from-blue-500 to-cyan-500" },
  { id: 3, gradient: "from-green-500 to-emerald-600" },
  { id: 4, gradient: "from-yellow-400 to-orange-500" },
  { id: 5, gradient: "from-red-500 to-rose-600" },
  { id: 6, gradient: "from-pink-500 to-purple-600" },
  { id: 7, gradient: "from-gray-400 to-gray-700" },
  { id: 8, gradient: "from-teal-400 to-blue-700" },
];

interface Episode {
  id?: number; 
  title: string;
  videoUrl: string;
  imageUrl: string;
  duration?: string;
  audio?: string;
  subtitle_url?: string;
}

interface Season {
  name: string;
  episodes: Episode[];
}

interface CatalogItem {
  id: number;
  title: string;
  type: string;
  rating?: number;
  origin?: string;
  genres: string[];
  year: string;
  author: string;
  description: string;
  image: string;
  logo?: string;
  trailerUrl?: string;
  videoUrl?: string;
  seasons?: Season[];
  audio?: string;
  subtitle_url?: string;
}

const CATEGORIES = [
  { id: "Discover", title: "Descubrir" }, 
  { id: "Movies", title: "Películas" },
  { id: "Series", title: "Series" },
  { id: "Anime", title: "Anime" },
  { id: "MyList", title: "Mi Lista" },
];

const translateGenres = (genres: string[]) => {
  return genres.map(g => DICTIONARY[g] || g).join(", ");
};

const processVideoUrl = (url?: string) => {
  if (!url) return "";
  if (url.includes("dropbox.com")) {
    return url.replace("www.dropbox.com", "dl.dropboxusercontent.com")
              .replace("dropbox.com", "dl.dropboxusercontent.com")
              .replace("dl=0", "raw=1");
  }
  return url;
};

const getCleanSeasonName = (seasonName: string, showTitle: string) => {
  let clean = seasonName;
  if (clean.toLowerCase().startsWith(showTitle.toLowerCase())) {
    clean = clean.substring(showTitle.length).replace(/^[:\-\s]+/, '');
  }
  return clean;
};

const formatTime = (timeInSeconds: number) => {
  if (isNaN(timeInSeconds)) return "00:00";
  const h = Math.floor(timeInSeconds / 3600);
  const m = Math.floor((timeInSeconds % 3600) / 60).toString().padStart(2, '0');
  const s = Math.floor(timeInSeconds % 60).toString().padStart(2, '0');
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
};

const formatMovieDuration = (timeInSeconds: number) => {
  if (isNaN(timeInSeconds) || timeInSeconds === 0) return "";
  const h = Math.floor(timeInSeconds / 3600);
  const m = Math.floor((timeInSeconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};
// ============================================================================
// LUNIX PLAYER
// ============================================================================
function LunixPlayer({ 
  episode, 
  item, 
  initialProgress,
  onClose, 
  onNextEpisode,
  onSaveProgress
}: { 
  episode: Episode; 
  item: CatalogItem;
  initialProgress?: { currentTime: number, isFinished: boolean };
  onClose: () => void;
  onNextEpisode: (ep: Episode) => void;
  onSaveProgress: (url: string, time: number, duration: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showUI, setShowUI] = useState(true);
  
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<'main' | 'speed' | 'subtitles'>('main');
  const [isSubtitlesEnabled, setIsSubtitlesEnabled] = useState(false);
  const [localSubtitleUrl, setLocalSubtitleUrl] = useState<string | null>(null);
  const previousVolume = useRef(1);

  const [volToastData, setVolToastData] = useState({ show: false, value: 100 });
  const [skipToast, setSkipToast] = useState<{show: boolean, type: 'forward' | 'backward', text: string, accumulatedSeconds: number}>({show: false, type: 'forward', text: '', accumulatedSeconds: 0});
  
  // Estado para el Autoplay
  const [autoplayNext, setAutoplayNext] = useState(true);

  const volTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const skipTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSavedTime = useRef(0);

  // Leer preferencias
  useEffect(() => {
    async function fetchPreferences() {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data } = await supabase
          .from('user_data')
          .select('autoplay_next, default_subtitles')
          .eq('user_id', session.user.id)
          .single();
        
        if (data) {
          setAutoplayNext(data.autoplay_next ?? true);
          if (data.default_subtitles && episode.subtitle_url) {
            setIsSubtitlesEnabled(true);
          } else {
            setIsSubtitlesEnabled(false);
          }
        }
      }
    }
    fetchPreferences();
  }, [episode.subtitle_url]);

  const triggerVolToast = (exactVolume: number) => {
    setVolToastData({ show: true, value: Math.round(exactVolume * 100) });
    if (volTimeoutRef.current) clearTimeout(volTimeoutRef.current);
    volTimeoutRef.current = setTimeout(() => setVolToastData(prev => ({...prev, show: false})), 1500);
  };

  const triggerSkipToast = (type: 'forward' | 'backward', baseSeconds: number) => {
    setSkipToast(prev => {
      const isSameDirection = prev.show && prev.type === type;
      const newAccumulated = isSameDirection ? prev.accumulatedSeconds + baseSeconds : baseSeconds;
      
      const sign = type === 'forward' ? '+' : '-';
      const text = `${sign}${newAccumulated}s`;

      return { show: true, type, text, accumulatedSeconds: newAccumulated };
    });

    if (skipTimeoutRef.current) clearTimeout(skipTimeoutRef.current);
    skipTimeoutRef.current = setTimeout(() => {
      setSkipToast(prev => ({ ...prev, show: false, accumulatedSeconds: 0 }));
    }, 800);
  };

  const allEpisodes = item.seasons?.flatMap(s => s.episodes) || [];
  const currentIndex = allEpisodes.findIndex(e => e.videoUrl === episode.videoUrl);
  const nextEpisode = currentIndex >= 0 && currentIndex < allEpisodes.length - 1 ? allEpisodes[currentIndex + 1] : null;

  const hasAutoSkipped = useRef(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    
    async function loadSubtitles() {
      if (!episode.subtitle_url) {
        setLocalSubtitleUrl(null);
        return;
      }
      try {
        const response = await fetch(processVideoUrl(episode.subtitle_url));
        if (!response.ok) throw new Error("No se pudo cargar el subtítulo");
        
        const buffer = await response.arrayBuffer();
        let rawText = '';
        try {
          const decoder = new TextDecoder('utf-8', { fatal: true });
          rawText = decoder.decode(buffer);
        } catch (e) {
          const fallbackDecoder = new TextDecoder('windows-1252');
          rawText = fallbackDecoder.decode(buffer);
        }
       
        rawText = rawText.replace(/\r\n|\r/g, '\n').trim();
        
        let vttText = "WEBVTT\n\n";     
        const blocks = rawText.split(/\n{2,}/);
        
        blocks.forEach(block => {
          const lines = block.split('\n');
          const timeLineIndex = lines.findIndex(line => line.includes('-->'));
          if (timeLineIndex !== -1) {
            const timeLine = lines[timeLineIndex].replace(/,/g, '.');
            const textLines = lines.slice(timeLineIndex + 1).filter(l => l.trim() !== '').join('\n');
            vttText += timeLine + '\n' + textLines + '\n\n';
          }
        });

        const blob = new Blob([vttText], { type: "text/vtt" });
        objectUrl = URL.createObjectURL(blob);
        setLocalSubtitleUrl(objectUrl);
      } catch (error) {
        console.error("Error cargando subtítulos:", error);
      }
    }
    
    loadSubtitles();

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [episode.subtitle_url]);

  useEffect(() => {
    hasAutoSkipped.current = false;
    setCurrentTime(0);
    setDuration(0);
    lastSavedTime.current = 0;
    setIsSettingsMenuOpen(false);
    setActiveMenu('main');
  }, [episode.videoUrl]);

  const timeLeft = duration > 0 ? Math.max(0, Math.ceil(duration - currentTime)) : 0;
  const showNextEpisodeUI = nextEpisode && timeLeft <= 15 && timeLeft > 0;

  // Validar autoplay
  useEffect(() => {
    if (autoplayNext && duration > 0 && timeLeft <= 1 && nextEpisode && !hasAutoSkipped.current) {
      hasAutoSkipped.current = true;
      onNextEpisode(nextEpisode);
    }
  }, [timeLeft, duration, nextEpisode, onNextEpisode, autoplayNext]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    let timeout: NodeJS.Timeout;
    
    const resetUI = () => {
      setShowUI(true);
      clearTimeout(timeout);
      timeout = setTimeout(() => setShowUI(false), 3000);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      
      resetUI();
      
      switch(e.code) {
        case 'Space':
        case 'KeyK':
          e.preventDefault(); 
          togglePlay();
          break;
        case 'KeyF':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'KeyM':
          e.preventDefault();
          toggleMute();
          break;
        case 'ArrowRight':
          e.preventDefault();
          skip(10);
          triggerSkipToast('forward', 10);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          skip(-10);
          triggerSkipToast('backward', 10);
          break;
        case 'ArrowUp':
          e.preventDefault();
          {
            const newVol = Math.min(1, volume + 0.05);
            setVolume(newVol);
            if (videoRef.current) videoRef.current.volume = newVol;
            if (isMuted && newVol > 0) setIsMuted(false);
            triggerVolToast(newVol);
          }
          break;
        case 'ArrowDown':
          e.preventDefault();
          {
            const newVol = Math.max(0, volume - 0.05);
            setVolume(newVol);
            if (videoRef.current) videoRef.current.volume = newVol;
            if (newVol === 0) setIsMuted(true);
            triggerVolToast(newVol);
          }
          break;
      }
    };
    
    resetUI();
    window.addEventListener("mousemove", resetUI);
    window.addEventListener("keydown", handleKeyDown);
    
    return () => {
      window.removeEventListener("mousemove", resetUI);
      window.removeEventListener("keydown", handleKeyDown);
      clearTimeout(timeout);
    };
  
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMuted, volume]);

  const skip = (seconds: number) => {
    if (videoRef.current) videoRef.current.currentTime += seconds;
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    if (videoRef.current) videoRef.current.currentTime = time;
    setCurrentTime(time);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
    if (newVolume > 0) previousVolume.current = newVolume;
    
    if (videoRef.current) {
      videoRef.current.volume = newVolume;
      videoRef.current.muted = newVolume === 0;
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    
    if (isMuted) {
      setIsMuted(false);
      const newVol = previousVolume.current === 0 ? 0.5 : previousVolume.current;
      setVolume(newVol);
      videoRef.current.muted = false;
      videoRef.current.volume = newVol;
      triggerVolToast(newVol);
    } else {
      previousVolume.current = volume;
      setIsMuted(true);
      setVolume(0);
      videoRef.current.muted = true;
      videoRef.current.volume = 0;
      triggerVolToast(0);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(err => console.error(err));
    } else {
      document.exitFullscreen();
    }
  };

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;
  const volumePercentage = isMuted ? 0 : volume * 100;

  return (
    <div ref={containerRef} className={`fixed inset-0 z-[100] bg-black ${showUI ? "cursor-default" : "cursor-none"}`}>
      
      <style dangerouslySetInnerHTML={{__html: `
        .netflix-slider { -webkit-appearance: none; appearance: none; background: transparent; }
        .netflix-slider::-webkit-slider-thumb { -webkit-appearance: none; height: 16px; width: 16px; border-radius: 50%; background: #BB86FC; cursor: pointer; transition: transform 0.1s; box-shadow: 0 0 5px rgba(0,0,0,0.5); }
        .netflix-slider::-webkit-slider-thumb:hover { transform: scale(1.3); }
        
        /* === ESTILO DE SUBS === */
        ::cue { 
          background: transparent !important; 
          color: white; 
          font-family: 'Inter', sans-serif;
          font-size: 1.5rem; 
          font-weight: 800;
          line-height: 1.2;
          
          /* Contorno negro y sombra */
          text-shadow: 
            -1.5px -1.5px 0 #000,  1.5px -1.5px 0 #000,
            -1.5px  1.5px 0 #000,  1.5px  1.5px 0 #000,
             3px  3px 5px rgba(0,0,0,0.9);
        }

        video::-webkit-media-text-track-display {
          transition: transform 0.3s ease-in-out;
          transform: translateY(-20px);
        }

        /* Si el video tiene el HUD, subir todo el bloque */
        video.hud-visible::-webkit-media-text-track-display {
          transform: translateY(-110px);
        }

        @media (max-width: 640px) {
          ::cue { font-size: 1.1rem; }
          video::-webkit-media-text-track-display { transform: translateY(-15px); }
          video.hud-visible::-webkit-media-text-track-display { transform: translateY(-85px); }
        }
      `}} />

      <div 
        className="absolute inset-0 z-0" 
        onClick={() => setShowUI(!showUI)} 
      >
        <video 
          ref={videoRef}
          src={processVideoUrl(episode.videoUrl)}
          className={`w-full h-full object-contain pointer-events-none transition-all duration-300 ${showUI ? "hud-visible" : "hud-hidden"}`} 
          autoPlay
          onTimeUpdate={(e) => {
            const time = e.currentTarget.currentTime;
            setCurrentTime(time);
            if (time - lastSavedTime.current >= 5) {
              lastSavedTime.current = time;
              onSaveProgress(episode.videoUrl, time, e.currentTarget.duration);
            }
          }}
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration);
            if (initialProgress && !initialProgress.isFinished && initialProgress.currentTime > 0) {
              e.currentTarget.currentTime = initialProgress.currentTime;
              setCurrentTime(initialProgress.currentTime);
            }
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={(e) => {
            setIsPlaying(false);
            onSaveProgress(episode.videoUrl, e.currentTarget.currentTime, e.currentTarget.duration);
          }}
        >
          {localSubtitleUrl && isSubtitlesEnabled && (
            <track 
              kind="subtitles" 
              src={localSubtitleUrl} 
              srcLang="es" 
              label="Español" 
              default 
            />
          )}
        </video>
      </div>

      <div className={`absolute top-0 bottom-0 left-0 w-1/3 flex items-center justify-center transition-opacity duration-300 z-50 pointer-events-none ${skipToast.show && skipToast.type === 'backward' ? 'opacity-100' : 'opacity-0'}`}>
        <div className="flex flex-col items-center bg-black/60 p-5 rounded-full backdrop-blur-md">
          <RotateCcw className="w-10 h-10 text-white mb-1" />
          <span className="text-white font-extrabold text-lg">{skipToast.text}</span>
        </div>
      </div>

      <div className={`absolute top-0 bottom-0 right-0 w-1/3 flex items-center justify-center transition-opacity duration-300 z-50 pointer-events-none ${skipToast.show && skipToast.type === 'forward' ? 'opacity-100' : 'opacity-0'}`}>
        <div className="flex flex-col items-center bg-black/60 p-5 rounded-full backdrop-blur-md">
          <RotateCw className="w-10 h-10 text-white mb-1" />
          <span className="text-white font-extrabold text-lg">{skipToast.text}</span>
        </div>
      </div>

      {showNextEpisodeUI && (
        <div className="absolute bottom-28 sm:bottom-32 right-6 sm:right-12 z-50 flex flex-col items-end animate-in fade-in duration-300">
          {/* Muestra el texto del contador si el autoplay está activado */}
          {autoplayNext && (
            <span className="text-white font-bold text-sm sm:text-base mb-3 shadow-black drop-shadow-lg bg-black/60 px-4 py-1.5 rounded-full backdrop-blur-md border border-gray-700">
              El próximo episodio comienza en {timeLeft}...
            </span>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              hasAutoSkipped.current = true;
              onNextEpisode(nextEpisode);
            }}
            className="flex items-center space-x-2 bg-white text-black px-5 sm:px-8 py-2.5 sm:py-3 rounded-md font-extrabold text-sm sm:text-lg hover:bg-[#BB86FC] hover:text-white transition-all shadow-[0_0_20px_rgba(0,0,0,0.5)] hover:scale-105"
          >
            <SkipForward className="w-5 h-5 sm:w-6 sm:h-6" />
            <span>Siguiente episodio</span>
          </button>
        </div>
      )}

      <div className={`absolute inset-0 flex flex-col justify-between transition-opacity duration-300 pointer-events-none ${showUI ? "opacity-100" : "opacity-0"}`}>
        <div className="flex items-start justify-between p-4 sm:p-8 bg-gradient-to-b from-black/90 to-transparent z-10 pointer-events-auto" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center space-x-4 sm:space-x-6">
            <button onClick={() => {
              if (videoRef.current) {
                onSaveProgress(episode.videoUrl, videoRef.current.currentTime, duration);
              }
              onClose();
            }} className="text-white hover:text-[#BB86FC] transition-colors p-2 bg-black/40 rounded-full hover:bg-black/60">
              <ArrowLeft className="w-6 h-6 sm:w-8 sm:h-8" />
            </button>
            <h2 className="text-white text-xl md:text-3xl font-extrabold tracking-tight drop-shadow-md line-clamp-1">{episode.title}</h2>
          </div>
          {item.logo && (
            <div className="relative h-12 sm:h-16 w-24 sm:w-40 shrink-0 drop-shadow-lg">
              <Image src={item.logo} alt="Logo" fill className="object-contain object-right" sizes="(max-width: 640px) 100px, 160px" />
            </div>
          )}
        </div>

        <div className="flex-1 w-full flex items-center justify-center pointer-events-none">
          <div className="flex items-center justify-center space-x-6 sm:space-x-12 pointer-events-auto" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => { skip(-10); triggerSkipToast('backward', 10); }} className="text-white hover:text-[#BB86FC] hover:scale-110 transition-all bg-black/40 p-2 sm:p-3 rounded-full">
              <RotateCcw className="w-7 h-7 sm:w-8 sm:h-8" />
            </button>
            <button onClick={togglePlay} className="text-white hover:text-[#BB86FC] hover:scale-110 transition-all bg-black/40 p-3 sm:p-4 rounded-full shadow-lg">
              {isPlaying ? <Pause className="w-9 h-9 sm:w-12 sm:h-12 fill-current" /> : <Play className="w-9 h-9 sm:w-12 sm:h-12 fill-current" />}
            </button>
            <button onClick={() => { skip(10); triggerSkipToast('forward', 10); }} className="text-white hover:text-[#BB86FC] hover:scale-110 transition-all bg-black/40 p-2 sm:p-3 rounded-full">
              <RotateCw className="w-7 h-7 sm:w-8 sm:h-8" />
            </button>
          </div>
        </div>

        <div className="flex flex-col p-4 sm:p-8 bg-gradient-to-t from-black/90 to-transparent z-10 pointer-events-auto" onClick={(e) => e.stopPropagation()}>
          <input 
            type="range" min={0} max={duration || 100} value={currentTime} onChange={handleSeek}
            className="netflix-slider w-full h-1 rounded-lg cursor-pointer transition-all hover:h-1.5 outline-none mb-3 sm:mb-4"
            style={{ background: `linear-gradient(to right, #BB86FC ${progressPercentage}%, #4B5563 ${progressPercentage}%)` }}
          />
          
          <div className="flex items-center justify-between px-1 sm:px-2">
            <div className="flex items-center space-x-4 sm:space-x-6">
              <button onClick={togglePlay} className="text-white hover:text-[#BB86FC] transition-colors">
                {isPlaying ? <Pause className="w-6 h-6 sm:w-7 sm:h-7 fill-current" /> : <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current" />}
              </button>

              <div className="group flex items-center h-full relative">
                <div className={`absolute bottom-[3.5rem] sm:bottom-[4.5rem] left-0 px-3 py-1.5 bg-black/70 backdrop-blur-md rounded-md border border-gray-600 text-white font-extrabold text-sm transition-all duration-300 pointer-events-none ${volToastData.show ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
                  {volToastData.value}%
                </div>

                <button onClick={toggleMute} className="text-white hover:text-[#BB86FC] transition-colors p-1.5 sm:p-2 -ml-1 sm:-ml-2">
                  {isMuted || volume === 0 ? <VolumeX className="w-6 h-6 sm:w-7 sm:h-7" /> : <Volume2 className="w-6 h-6 sm:w-7 sm:h-7" />}
                </button>
                <div className="w-0 opacity-0 overflow-hidden group-hover:w-20 sm:group-hover:w-24 group-hover:opacity-100 group-hover:ml-1 transition-all duration-300 ease-in-out flex items-center">
                  <input
                    type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={handleVolumeChange}
                    className="netflix-slider w-full h-1 sm:h-1.5 rounded-lg cursor-pointer outline-none"
                    style={{ background: `linear-gradient(to right, #BB86FC ${volumePercentage}%, #4B5563 ${volumePercentage}%)` }}
                  />
                </div>
              </div>
              <span className="text-white font-medium text-sm sm:text-lg tracking-wider">{formatTime(currentTime)}</span>
            </div>

            <div className="flex items-center space-x-4 sm:space-x-6">
              {nextEpisode && (
                <button onClick={() => onNextEpisode(nextEpisode)} className="text-white hover:text-[#BB86FC] transition-colors flex items-center group">
                  <SkipForward className="w-6 h-6 sm:w-7 sm:h-7 md:mr-2 group-hover:scale-110 transition-transform" />
                  <span className="font-bold text-lg hidden md:block">Siguiente</span>
                </button>
              )}
              <span className="text-gray-400 font-medium text-sm sm:text-lg tracking-wider border-l border-gray-600 pl-4 sm:pl-6">{formatTime(duration)}</span>
              
              <div 
                className="relative flex items-center"
                onMouseEnter={() => setIsSettingsMenuOpen(true)}
                onMouseLeave={() => {
                  setIsSettingsMenuOpen(false);
                  setTimeout(() => setActiveMenu('main'), 300);
                }}
              >
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsSettingsMenuOpen(!isSettingsMenuOpen);
                    if (!isSettingsMenuOpen) setActiveMenu('main');
                  }}
                  className="text-white hover:text-[#BB86FC] transition-colors pl-1 sm:pl-2"
                >
                  <Settings className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
                
                <div className={`absolute bottom-full right-0 sm:right-1/2 sm:translate-x-1/2 mb-4 transition-all duration-300 flex flex-col bg-[#151515] rounded-xl overflow-hidden border border-gray-800 shadow-2xl w-60 ${isSettingsMenuOpen ? 'opacity-100 visible translate-y-0' : 'opacity-0 invisible translate-y-2'}`} onClick={(e) => e.stopPropagation()}>
                  
                  {/* MENÚ PRINCIPAL */}
                  {activeMenu === 'main' && (
                    <div className="flex flex-col py-2">
                      <button 
                        onClick={() => setActiveMenu('speed')}
                        className="flex items-center justify-between gap-4 px-4 py-3 text-sm font-bold text-gray-300 hover:bg-[#252525] hover:text-white transition-colors"
                      >
                        <span>Velocidad</span>
                        <div className="flex items-center text-xs text-gray-500 whitespace-nowrap">
                          {playbackSpeed === 1 ? 'Normal' : `${playbackSpeed}x`} <ChevronRight className="w-4 h-4 ml-1" />
                        </div>
                      </button>
                      <button 
                        onClick={() => setActiveMenu('subtitles')}
                        className="flex items-center justify-between gap-4 px-4 py-3 text-sm font-bold text-gray-300 hover:bg-[#252525] hover:text-white transition-colors"
                      >
                        <span>Subtítulos</span>
                        <div className="flex items-center text-xs text-gray-500 whitespace-nowrap">
                          {isSubtitlesEnabled ? 'Español' : 'Desactivado'} <ChevronRight className="w-4 h-4 ml-1" />
                        </div>
                      </button>
                    </div>
                  )}

                  {/* SUBMENÚ: VELOCIDAD */}
                  {activeMenu === 'speed' && (
                    <div className="flex flex-col py-2">
                      <button 
                        onClick={() => setActiveMenu('main')}
                        className="flex items-center px-4 py-3 text-sm font-bold text-gray-300 border-b border-gray-800 hover:bg-[#252525] hover:text-white transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4 mr-2" /> Velocidad
                      </button>
                      {[1.5, 1.25, 1, 0.75, 0.5].map((rate) => (
                        <button
                          key={rate}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPlaybackSpeed(rate);
                            setIsSettingsMenuOpen(false);
                          }}
                          className={`px-6 py-3 text-sm font-bold transition-colors hover:bg-[#252525] ${playbackSpeed === rate ? 'text-[#BB86FC] bg-[#BB86FC]/10' : 'text-gray-300'}`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  )}

                  {/* SUBMENÚ: SUBTÍTULOS */}
                  {activeMenu === 'subtitles' && (
                    <div className="flex flex-col py-2">
                      <button 
                        onClick={() => setActiveMenu('main')}
                        className="flex items-center px-4 py-3 text-sm font-bold text-gray-300 border-b border-gray-800 hover:bg-[#252525] hover:text-white transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4 mr-2" /> Subtítulos
                      </button>
                      
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsSubtitlesEnabled(false);
                          setIsSettingsMenuOpen(false);
                        }}
                        className={`flex items-center justify-between px-6 py-3 text-sm font-bold transition-colors hover:bg-[#252525] ${!isSubtitlesEnabled ? 'text-[#BB86FC] bg-[#BB86FC]/10' : 'text-gray-300'}`}
                      >
                        Desactivado {!isSubtitlesEnabled && <Check className="w-4 h-4" />}
                      </button>
                      
                      {episode.subtitle_url && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsSubtitlesEnabled(true);
                            setIsSettingsMenuOpen(false);
                          }}
                          className={`flex items-center justify-between px-6 py-3 text-sm font-bold transition-colors hover:bg-[#252525] ${isSubtitlesEnabled ? 'text-[#BB86FC] bg-[#BB86FC]/10' : 'text-gray-300'}`}
                        >
                          Español {isSubtitlesEnabled && <Check className="w-4 h-4" />}
                        </button>
                      )}
                    </div>
                  )}

                </div>
              </div>
              
              <button onClick={toggleFullscreen} className="text-white hover:text-[#BB86FC] transition-colors">
                <Maximize className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
// ============================================================================
// Tarjeta de Episodio
// ============================================================================
function EpisodeItemCard({ episode, progressData, onClick }: { episode: Episode; progressData?: any; onClick: () => void }) {
  const [duration, setDuration] = useState<string | null>(episode.duration || null);
  const [loading, setLoading] = useState(!episode.duration);

  useEffect(() => {
    if (episode.duration || !episode.videoUrl) {
      setLoading(false);
      return;
    }
    
    const cachedDurations = JSON.parse(localStorage.getItem('lunix_durations') || '{}');
    if (cachedDurations[episode.videoUrl]) {
      setDuration(cachedDurations[episode.videoUrl]);
      setLoading(false);
      return;
    }

    const fallbackTimer = setTimeout(() => setLoading(false), 2500);
    const vid = document.createElement("video");
    vid.src = processVideoUrl(episode.videoUrl);
    vid.preload = "metadata";
    vid.onloadedmetadata = () => {
      clearTimeout(fallbackTimer);
      if (vid.duration && vid.duration !== Infinity) {
        const minutes = Math.floor(vid.duration / 60);
        const durationText = `${minutes}m`;
        setDuration(durationText);
        
        const updatedDurations = JSON.parse(localStorage.getItem('lunix_durations') || '{}');
        updatedDurations[episode.videoUrl] = durationText;
        localStorage.setItem('lunix_durations', JSON.stringify(updatedDurations));
      }
      setLoading(false);
    };
    vid.onerror = () => {
      clearTimeout(fallbackTimer);
      setLoading(false);
    };

  }, [episode]);

  return (
    <div onClick={onClick} className="group relative z-0 hover:z-20 flex flex-row sm:flex-col bg-transparent sm:bg-[#1E1E1E] rounded-none sm:rounded-xl overflow-hidden shadow-none sm:shadow-lg border-b border-gray-800/50 sm:border-2 sm:border-transparent sm:hover:border-[#BB86FC] sm:hover:scale-105 transition-all duration-300 cursor-pointer shrink-0 py-3 sm:py-0">
      <div className="relative aspect-video w-36 sm:w-full bg-gray-800 shrink-0 rounded-lg sm:rounded-none overflow-hidden">
        {episode.imageUrl ? (
          <Image src={episode.imageUrl} alt={episode.title} fill className="object-cover" sizes="(max-width: 640px) 150px, 320px" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-700 font-bold text-xl sm:text-3xl">Lunix</div>
        )}
        
        {progressData?.isFinished && (
          <div className="absolute inset-0 bg-black/60 z-10 flex items-center justify-center">
            <Eye className="w-8 h-8 text-gray-400 opacity-80" />
          </div>
        )}

        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-300 z-20">
          <div className="p-1.5 sm:p-3 bg-[#BB86FC] rounded-full shadow-lg scale-75 group-hover:scale-100 transition-transform duration-300">
            <Play className="w-4 h-4 sm:w-6 sm:h-6 text-black fill-black" />
          </div>
        </div>

        <div className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md bg-black/80 flex items-center justify-center z-20">
          {loading ? <Loader2 className="w-3 h-3 text-[#BB86FC] animate-spin" /> : duration ? <span className="text-[10px] sm:text-xs text-white font-medium">{duration}</span> : <span className="text-[10px] sm:text-xs text-gray-400">--m</span>}
        </div>

        {progressData && !progressData.isFinished && (
          <div className="absolute bottom-0 left-0 right-0 h-1 sm:h-1.5 bg-gray-600 z-20">
            <div 
              className="h-full bg-[#BB86FC]" 
              style={{ width: `${(progressData.currentTime / progressData.duration) * 100}%` }}
            />
          </div>
        )}
      </div>
      <div className="pl-4 sm:p-4 flex flex-col flex-1 justify-center sm:justify-between bg-transparent sm:bg-[#1E1E1E]">
        <h4 className="text-white text-sm sm:text-base font-semibold group-hover:text-[#BB86FC] transition-colors line-clamp-2">{episode.title}</h4>
        <div className="flex items-center text-[10px] sm:text-xs text-gray-400 sm:text-gray-500 mt-1 sm:mt-3 shrink-0">
          <span>{episode.audio || "Doblado"}</span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// LUNIX TRAILER PLAYER MINI
// ============================================================================
function LunixTrailerPlayer({ trailerUrl, posterUrl }: { trailerUrl: string, posterUrl: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showUI, setShowUI] = useState(false);

  const [volume, setVolume] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isSpeedMenuOpen, setIsSpeedMenuOpen] = useState(false);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    let timeout: NodeJS.Timeout;
    const resetUI = () => {
      setShowUI(true);
      clearTimeout(timeout);
      timeout = setTimeout(() => setShowUI(false), 3000);
    };
    resetUI();
    const container = containerRef.current;
    if (container) {
      container.addEventListener("mousemove", resetUI);
      container.addEventListener("mouseleave", () => setShowUI(false));
    }
    return () => {
      if (container) {
        container.removeEventListener("mousemove", resetUI);
        container.removeEventListener("mouseleave", () => setShowUI(false));
      }
      clearTimeout(timeout);
    };
  }, []);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    if (videoRef.current) videoRef.current.currentTime = time;
    setCurrentTime(time);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
    if (videoRef.current) {
      videoRef.current.volume = newVolume;
      videoRef.current.muted = newVolume === 0;
    }
  };

  const toggleMute = () => {
    const newMuted = !isMuted;
    setIsMuted(newMuted);
    if (videoRef.current) {
      videoRef.current.muted = newMuted;
      if (!newMuted && volume === 0) {
        setVolume(0.5);
        videoRef.current.volume = 0.5;
      } else if (newMuted) {
        videoRef.current.volume = 0;
      } else {
         videoRef.current.volume = volume;
      }
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(err => console.error(err));
    } else {
      document.exitFullscreen();
    }
  };

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;
  const volumePercentage = isMuted ? 0 : volume * 100;

  return (
    <div ref={containerRef} className="relative w-full h-full bg-black overflow-hidden group">
      <style dangerouslySetInnerHTML={{__html: `
        .mini-slider { -webkit-appearance: none; appearance: none; background: transparent; }
        .mini-slider::-webkit-slider-thumb { -webkit-appearance: none; height: 12px; width: 12px; border-radius: 50%; background: #BB86FC; cursor: pointer; transition: transform 0.1s; }
        .mini-slider::-webkit-slider-thumb:hover { transform: scale(1.3); }
      `}} />

      <video
        ref={videoRef}
        src={processVideoUrl(trailerUrl)}
        poster={posterUrl}
        className="w-full h-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onClick={togglePlay}
      />

      <div className={`absolute inset-0 flex flex-col justify-end transition-opacity duration-300 ${showUI ? "opacity-100" : "opacity-0"}`}>
        <div className="flex flex-col p-3 sm:p-4 bg-gradient-to-t from-black/90 to-transparent">
          <input
            type="range" min={0} max={duration || 100} value={currentTime} onChange={handleSeek}
            className="mini-slider w-full h-1 rounded-lg cursor-pointer transition-all hover:h-1.5 outline-none mb-2"
            style={{ background: `linear-gradient(to right, #BB86FC ${progressPercentage}%, #4B5563 ${progressPercentage}%)` }}
          />

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3 sm:space-x-4">
              <button onClick={togglePlay} className="text-white hover:text-[#BB86FC] transition-colors">
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
              </button>

              <div className="group/vol flex items-center">
                <button onClick={toggleMute} className="text-white hover:text-[#BB86FC] transition-colors">
                  {isMuted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>
                <div className="w-0 opacity-0 overflow-hidden group-hover/vol:w-16 group-hover/vol:opacity-100 group-hover/vol:ml-2 transition-all duration-300 ease-in-out flex items-center">
                  <input
                    type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={handleVolumeChange}
                    className="mini-slider w-full h-1 rounded-lg cursor-pointer outline-none"
                    style={{ background: `linear-gradient(to right, #BB86FC ${volumePercentage}%, #4B5563 ${volumePercentage}%)` }}
                  />
                </div>
              </div>
              <span className="text-white font-medium text-xs sm:text-sm tracking-wider">{formatTime(currentTime)} / {formatTime(duration)}</span>
            </div>

            <div className="flex items-center space-x-3">
              <div className="relative group/speed flex items-center">
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsSpeedMenuOpen(!isSpeedMenuOpen);
                  }}
                  className="text-white hover:text-[#BB86FC] transition-colors pl-1 sm:pl-2"
                >
                  <Settings className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
                <div className={`absolute bottom-full right-1/2 translate-x-1/2 mb-4 transition-all duration-300 flex flex-col bg-[#151515] rounded-xl overflow-hidden border border-gray-800 shadow-2xl ${isSpeedMenuOpen ? 'opacity-100 visible' : 'opacity-0 invisible group-hover/speed:opacity-100 group-hover/speed:visible'}`}>
                  {[1.5, 1.25, 1, 0.75, 0.5].map((rate) => (
                    <button
                      key={rate}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPlaybackSpeed(rate);
                        setIsSpeedMenuOpen(false);
                      }}
                      className={`px-6 py-3 text-sm font-bold transition-colors hover:bg-[#252525] ${playbackSpeed === rate ? 'text-[#BB86FC] bg-[#BB86FC]/10' : 'text-gray-300'}`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>
              </div>
              
              <button onClick={toggleFullscreen} className="text-white hover:text-[#BB86FC] transition-colors">
                <Maximize className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PANTALLA DETALLES
// ============================================================================
export default function DetailScreen() {
  const params = useParams();
  const router = useRouter();
  const idParam = params.id as string;
  const [supabase] = useState(() => createClient());

  const [item, setItem] = useState<CatalogItem | null>(null);
  const [allCatalog, setAllCatalog] = useState<CatalogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [selectedSeason, setSelectedSeason] = useState<Season | null>(null);
  const [playingEpisode, setPlayingEpisode] = useState<Episode | null>(null);
const [movieDuration, setMovieDuration] = useState<string | null>(null);

  const [resumeInfo, setResumeInfo] = useState<{ text: string, episode: Episode | null, isResuming: boolean } | null>(null);
  const [isDescExpanded, setIsDescExpanded] = useState(false);

  // --- ESTADOS PARA USUARIO Y MENÚ ---
  const [user, setUser] = useState<any>(null);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [myListIds, setMyListIds] = useState<number[]>([]);
  const [progressDict, setProgressDict] = useState<Record<string, any>>({});

  const [nickname, setNickname] = useState("");
  const [avatarId, setAvatarId] = useState(1);
  
  // Leer la sesión y datos del usuario
  useEffect(() => {
    const fetchUserAndData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const currentUser = session?.user || null;
      setUser(currentUser);

      if (currentUser) {
        const { data, error } = await supabase.from('user_data').select('*').eq('user_id', currentUser.id).single();
        if (data) {
          setMyListIds(data.my_list || []);
          setProgressDict(data.progress || {});
          setNickname(data.nickname || "");
          setAvatarId(data.avatar_id || 1);
        } else if (error && error.code === 'PGRST116') {
          await supabase.from('user_data').insert({ user_id: currentUser.id, my_list: [], progress: {} });
        }
      } else {
        setMyListIds([]);
        setProgressDict({});
        setNickname("");
        setAvatarId(1);
      }
    };
    
    fetchUserAndData();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      fetchUserAndData();
    });
    return () => authListener.subscription.unsubscribe();
  }, [supabase]);

  // Sincronizacion de progreso a Supabase
  const handleSaveProgress = async (url: string, time: number, duration: number) => {
    if (!user || !duration || duration === 0) return;

    setProgressDict(prev => {
      const newProgress = { ...prev };
      
      if (time < 6) {
        if (newProgress[url]) {
          delete newProgress[url];
          // Guardado silencioso en Supabase
          supabase.from('user_data').update({ progress: newProgress }).eq('user_id', user.id).then();
        }
      } else {
        const isFinished = duration - time <= 120;
        newProgress[url] = { currentTime: time, duration, isFinished };
        // Guardado silencioso en Supabase
        supabase.from('user_data').update({ progress: newProgress }).eq('user_id', user.id).then();
      }
      return newProgress;
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setIsProfileMenuOpen(false);
    setMyListIds([]);
    setProgressDict({});
    router.refresh();
  };

  const userInitial = nickname 
    ? nickname.charAt(0).toUpperCase() 
    : user?.email ? user.email.charAt(0).toUpperCase() : "U";

  const userAvatarConfig = AVATARS.find(a => a.id === avatarId) || AVATARS[0];
  const userGradient = userAvatarConfig.gradient;

  // --- LOGIN ---
  const handlePlayRequest = async (ep: Episode) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push("/login");
    } else {
      setPlayingEpisode(ep);
    }
  };

  useEffect(() => {
    if (!item) return;

    let found = false;

    if (item.type.toLowerCase() === 'movie' || item.type.toLowerCase() === 'pelicula') {
      const url1 = item.videoUrl || "";
      const url2 = processVideoUrl(item.videoUrl);
      const progress = progressDict[url1] || progressDict[url2];
      
      if (progress && !progress.isFinished && progress.currentTime > 6) {
        const h = Math.floor(progress.currentTime / 3600);
        const m = Math.floor((progress.currentTime % 3600) / 60);
        const timeText = h > 0 ? `${h}h ${m}m` : `${m}m`;
        
        setResumeInfo({ text: timeText, episode: null, isResuming: true });
        found = true;
      }
    } else if (item.seasons) {
      for (let sIndex = 0; sIndex < item.seasons.length; sIndex++) {
        const season = item.seasons[sIndex];
        for (let eIndex = 0; eIndex < season.episodes.length; eIndex++) {
          const ep = season.episodes[eIndex];
          const url1 = ep.videoUrl || "";
          const url2 = processVideoUrl(ep.videoUrl);
          const progress = progressDict[url1] || progressDict[url2];

          if (progress && !progress.isFinished && progress.currentTime > 6) {
            const cleanSeasonName = getCleanSeasonName(season.name, item.title);
            setResumeInfo({
              text: `${cleanSeasonName} - Ep ${eIndex + 1}`,
              episode: ep,
              isResuming: true
            });
            found = true;
            break;
          }
        }
        if (found) break;
      }
    }
    
    if (!found) setResumeInfo(null);
  }, [item, progressDict]);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    async function fetchItemDetails() {
      try {
        setIsLoading(true);
        
        const { data: catalogData, error: catalogError } = await supabase
          .from('catalog')
          .select('*');
          
        if (catalogError) throw new Error("Error al conectar con la base de datos.");
        
        setAllCatalog(catalogData || []); 
        const foundItem = catalogData?.find((i: CatalogItem) => i.id.toString() === idParam);
        
        if (foundItem) {
          if (foundItem.type.toLowerCase() !== 'movie' && foundItem.type.toLowerCase() !== 'pelicula') {
            const { data: episodesData } = await supabase
              .from('episodes')
              .select('*')
              .eq('catalog_id', foundItem.id)
              .order('season_number', { ascending: true })
              .order('episode_number', { ascending: true });

            if (episodesData && episodesData.length > 0) {
              let mergedSeasons = foundItem.seasons ? [...foundItem.seasons] : [];

              episodesData.forEach(ep => {
                const targetName = ep.season_name || `Temporada ${ep.season_number}`;
                
                let existingSeason = mergedSeasons.find(s => s.name === targetName);
                
                // Si no existe, crear
                if (!existingSeason) {
                  existingSeason = { name: targetName, episodes: [] };
                  mergedSeasons.push(existingSeason);
                }
                
                // Inyectar capitulo de la bd dentro de la carpeta
                existingSeason.episodes.push({
                  title: ep.title,
                  videoUrl: ep.video_url,
                  imageUrl: ep.image_url || foundItem.image,
                  audio: ep.audio || "Doblado",
                  subtitle_url: ep.subtitle_url
                });
              });

              foundItem.seasons = mergedSeasons;
            }
          }
          
          setItem(foundItem);
        } else {
          setError("Contenido no encontrado.");
        }
      } catch (err) {
        setError("Error al cargar los detalles.");
      } finally {
        setIsLoading(false);
      }
    }
    fetchItemDetails();
  }, [idParam, supabase]);

  useEffect(() => {
    if (item && (item.type.toLowerCase() === "movie" || item.type.toLowerCase() === "pelicula") && item.videoUrl) {
      
      const currentVideoUrl = item.videoUrl;
      const cachedDurations = JSON.parse(localStorage.getItem('lunix_durations') || '{}');
      
      if (cachedDurations[currentVideoUrl]) {
        setMovieDuration(cachedDurations[currentVideoUrl]);
        return;
      }

      const vid = document.createElement("video");
      vid.src = processVideoUrl(currentVideoUrl);
      vid.preload = "metadata";
      vid.onloadedmetadata = () => {
        if (vid.duration && vid.duration !== Infinity) {
          const durationText = formatMovieDuration(vid.duration);
          setMovieDuration(durationText);
          const updatedDurations = JSON.parse(localStorage.getItem('lunix_durations') || '{}');
          updatedDurations[currentVideoUrl] = durationText;
          localStorage.setItem('lunix_durations', JSON.stringify(updatedDurations));
        }
      };
    }
  }, [item]);

  const toggleMyList = async () => {
    if (!item) return;
    if (!user) {
      router.push("/login");
      return;
    }
    const newIds = myListIds.includes(item.id) 
      ? myListIds.filter(i => i !== item.id)
      : [...myListIds, item.id];
    
    setMyListIds(newIds);
    await supabase.from('user_data').update({ my_list: newIds }).eq('user_id', user.id);
  };

  const searchResults = allCatalog.filter(catalogItem => 
    catalogItem.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F0F0F] text-white">
        <Loader2 className="animate-spin w-12 h-12 text-[#BB86FC]" />
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0F0F0F] text-white p-6">
        <AlertTriangle className="w-12 h-12 sm:w-16 sm:h-16 mb-4 sm:mb-6 text-[#BB86FC]/50" />
        <h1 className="text-2xl font-bold">Ups...</h1>
        <p className="text-gray-400 text-center max-w-md">{error}</p>
        <button onClick={() => router.back()} className="mt-8 px-8 py-3 bg-[#BB86FC] rounded-full text-black font-extrabold hover:scale-105 transition-transform">
          Volver a Inicio
        </button>
      </div>
    );
  }

  const isMovie = item.type.toLowerCase() === "movie" || item.type.toLowerCase() === "pelicula";
  const isSaved = myListIds.includes(item.id);

  return (
    <>
      {playingEpisode && (
        <LunixPlayer 
          key={playingEpisode.videoUrl}
          episode={playingEpisode} 
          item={item}
          initialProgress={progressDict[playingEpisode.videoUrl] || progressDict[processVideoUrl(playingEpisode.videoUrl)]}
          onClose={() => setPlayingEpisode(null)} 
          onNextEpisode={(ep) => handlePlayRequest(ep)} 
          onSaveProgress={handleSaveProgress}
        />
      )}

      {isMobileMenuOpen && (
        <div className="absolute inset-0 bg-black/70 z-[100] md:hidden" onClick={() => setIsMobileMenuOpen(false)}>
          <div className="w-64 h-full bg-[#151515] flex flex-col p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-8">
              <div className="text-2xl font-extrabold">LunixTV</div>
              <button onClick={() => setIsMobileMenuOpen(false)}><X className="w-6 h-6 text-gray-400"/></button>
            </div>
            {CATEGORIES.map((category) => {
              return (
                <button
                  key={category.id}
                  onClick={() => { router.push('/'); setIsMobileMenuOpen(false); }}
                  className="w-full flex items-center space-x-4 p-3 rounded-lg text-gray-400"
                >
                  <span>{category.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="h-screen bg-[#0F0F0F] text-white flex flex-col font-sans overflow-hidden relative">
        
        <style dangerouslySetInnerHTML={{__html: `
          .custom-scrollbar-purple::-webkit-scrollbar { width: 6px; }
          .custom-scrollbar-purple::-webkit-scrollbar-track { background: transparent; border-radius: 10px; margin-block: 5px; }
          .custom-scrollbar-purple::-webkit-scrollbar-thumb { background-color: #333; border-radius: 10px; }
          .custom-scrollbar-purple::-webkit-scrollbar-thumb:hover { background-color: #BB86FC; }
        `}} />

        <header className="h-20 sm:h-24 flex items-center justify-between px-5 md:px-12 shrink-0 border-b border-gray-800/30">
          <div className="flex items-center space-x-4 sm:space-x-6">
            <button 
              onClick={() => selectedSeason ? setSelectedSeason(null) : router.back()} 
              className="p-2 sm:p-3 bg-[#1E1E1E] rounded-full hover:bg-[#BB86FC] hover:text-black transition-colors"
            >
              <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            <div className="flex items-center space-x-2">
               <span className="text-white text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight">Lunix</span>
               <span className="text-[#BB86FC] text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight">TV</span>
            </div>
          </div>
          
          <div className="relative flex items-center space-x-3">
            {/* Buscador */}
            <div className={`relative flex items-center transition-all duration-300 ${isSearchOpen ? 'w-48 sm:w-64 md:w-80 bg-[#1E1E1E] rounded-full border border-[#BB86FC] overflow-hidden' : 'w-10 sm:w-12 bg-transparent border border-transparent overflow-visible'}`}>
              {isSearchOpen ? (
                 <>
                   <Search className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-gray-400 ml-3 sm:ml-4 shrink-0" />
                   <input
                     type="text" autoFocus placeholder="Buscar..." value={searchQuery}
                     onChange={(e) => setSearchQuery(e.target.value)}
                     className="bg-transparent text-white w-full px-2 sm:px-3 py-2 sm:py-3 outline-none text-xs sm:text-sm placeholder-gray-500"
                   />
                   <button onClick={() => { setIsSearchOpen(false); setSearchQuery(""); }} className="p-2 sm:p-3 hover:text-[#BB86FC] text-gray-400 shrink-0">
                     <X className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
                   </button>
                 </>
              ) : (
                <button onClick={() => setIsSearchOpen(true)} className="p-2 sm:p-3 bg-[#1E1E1E] rounded-full hover:bg-white/10 transition-colors w-10 sm:w-12 h-10 sm:h-12 flex items-center justify-center text-white border border-gray-700">
                  <Search className="w-5 h-5 sm:w-[22px] sm:h-[22px] text-white" />
                </button>
              )}
            </div>

            {/* Menu de Usuario */}
            {user ? (
              <div 
                className="relative group/profile"
                onMouseEnter={() => setIsProfileMenuOpen(true)}
                onMouseLeave={() => setIsProfileMenuOpen(false)}
              >
                <button 
                  onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                  className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br ${userGradient} flex items-center justify-center text-white font-extrabold text-lg sm:text-xl shadow-lg border-2 border-transparent hover:border-white transition-all drop-shadow-md`}
                >
                  {userInitial}
                </button>

                <div className={`absolute top-full right-0 mt-3 w-48 bg-[#0a0a0a] border border-gray-800 rounded-xl shadow-2xl overflow-hidden transition-all duration-300 z-[100] ${isProfileMenuOpen ? 'opacity-100 visible translate-y-0' : 'opacity-0 invisible -translate-y-2'}`}>
                  <div className="flex flex-col">
                    <button onClick={() => router.push('/profile')} className="px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E1E1E] hover:text-[#BB86FC] text-left transition-colors w-full">
                      Perfil
                    </button>
                    <button onClick={() => router.push('/settings')} className="px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E1E1E] hover:text-[#BB86FC] text-left transition-colors w-full">
                      Configuración
                    </button>
                    <div className="h-px bg-gray-800 my-1 w-full" />
                    <button 
                      onClick={handleLogout}
                      className="px-5 py-3 text-sm font-bold text-red-500 hover:bg-red-500/10 text-left transition-colors"
                    >
                      Cerrar Sesión
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button 
                onClick={() => router.push("/login")}
                className="px-4 py-2 sm:px-6 sm:py-2.5 bg-[#BB86FC] text-black font-extrabold text-xs sm:text-sm rounded-full hover:scale-105 transition-transform"
              >
                Ingresar
              </button>
            )}

            <button 
              onClick={() => setIsMobileMenuOpen(true)} 
              className="p-2 sm:p-3 bg-black/40 backdrop-blur-md rounded-full hover:bg-[#BB86FC] hover:text-black transition-colors w-10 sm:w-12 h-10 sm:h-12 flex items-center justify-center text-white border border-gray-700 md:hidden"
            >
              <MenuIcon className="w-5 h-5 sm:w-[22px] sm:h-[22px]" />
            </button>
          </div>
        </header>

        {isSearchOpen && searchQuery.trim() !== "" && (
          <div className="absolute top-20 right-6 md:right-10 w-72 md:w-96 bg-[#151515] border border-gray-800 rounded-xl shadow-2xl overflow-hidden z-50 max-h-[60vh] overflow-y-auto custom-scrollbar-purple flex flex-col pointer-events-auto">
            {searchResults.length > 0 ? (
              searchResults.map(result => (
                <button 
                  key={result.id}
                  onClick={() => { setIsSearchOpen(false); setSearchQuery(""); router.push(`/detail/${result.id}`); }}
                  className="flex items-center space-x-4 p-3 hover:bg-[#252525] transition-colors border-b border-gray-800/50 text-left w-full"
                >
                  <div className="relative h-16 w-12 shrink-0 bg-gray-800 rounded-md overflow-hidden">
                    {result.image && <Image src={result.image} alt={result.title} fill className="object-cover" sizes="48px" />}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-white font-bold text-sm line-clamp-1">{result.title}</span>
                    <span className="text-gray-400 text-xs mt-1 capitalize">{result.type === 'movie' ? 'Película' : result.type} • {result.year}</span>
                  </div>
                </button>
              ))
            ) : (
              <div className="p-6 text-center text-gray-500 text-sm">No se encontraron resultados para "{searchQuery}"</div>
            )}
          </div>
        )}

        <main className="flex-1 flex overflow-hidden">
          <div className="w-full max-w-[1700px] mx-auto flex flex-col lg:flex-row h-full">
            
            {!selectedSeason && (
              <div className="w-full h-[60%] lg:w-1/2 lg:h-full flex flex-col overflow-y-auto pr-2 md:pr-8 pl-5 md:pl-12 pt-6 lg:pt-16 pb-6 lg:pb-12 custom-scrollbar-purple border-b lg:border-b-0 lg:border-r border-gray-800/50 shrink-0">
                
                <div className="flex flex-row items-center justify-between gap-4 mb-4 md:mb-6 w-full shrink-0">
                  <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold leading-tight tracking-tight line-clamp-2">{item.title}</h1>
                  {item.logo && (
                    <div className="relative h-16 sm:h-20 md:h-28 w-32 sm:w-40 md:w-56 shrink-0">
                      <Image src={item.logo} alt="Logo" fill className="object-contain object-right" sizes="(max-width: 640px) 120px, 240px" />
                    </div>
                  )}
                </div>

                <div className="flex items-center space-x-3 text-sm sm:text-base text-gray-400 font-medium mb-4 shrink-0">
                  {item.rating && (
                    <div className="flex items-center text-white bg-white/10 px-2 py-1 rounded-md border border-white/5">
                      <Star className="w-4 h-4 text-yellow-500 fill-yellow-500 mr-1.5" />
                      <span className="font-bold text-sm sm:text-base">{item.rating}</span>
                    </div>
                  )}
                  {item.year && <span>{item.year}</span>}
                  {isMovie && movieDuration && (
                    <>
                      <span>•</span>
                      <span>{movieDuration}</span>
                    </>
                  )}
                  {/* Mostrar idioma solo en pelicula */}
                  {isMovie && (
                    <>
                      <span>•</span>
                      <span>{item.audio || "Doblado"}</span>
                    </>
                  )}
                </div>

                <p className="text-sm sm:text-base text-gray-400 font-medium mb-4 md:mb-5 shrink-0">
                  Director / Autor: <span className="text-gray-200">{item.author}</span>
                </p>

                <div className="flex flex-wrap gap-2 md:gap-3 mb-5 md:mb-6 shrink-0">
                  {item.genres
                    .filter(g => g !== "Anime")
                    .map(g => (
                      <span key={g} className="px-3 sm:px-4 py-1 sm:py-1.5 rounded-full border border-[#BB86FC] text-[#BB86FC] text-[10px] sm:text-sm font-semibold tracking-wide bg-[#BB86FC]/5">
                        {DICTIONARY[g] || g}
                      </span>
                  ))}
                </div>

                {/* SINOPSIS CON LOGICA DE VER MAS EN MOVILES */}
                <div className="mb-6 md:mb-8 shrink-0 max-w-3xl">
                  <p className={`text-gray-300 text-sm sm:text-base md:text-lg leading-relaxed text-justify font-medium transition-all duration-300 ${!isDescExpanded ? 'line-clamp-3 md:line-clamp-none' : ''}`}>
                    {item.description}
                  </p>
                  <button 
                    onClick={() => setIsDescExpanded(!isDescExpanded)}
                    className="text-[#BB86FC] font-bold text-xs sm:text-sm mt-2 md:hidden hover:underline tracking-wide uppercase"
                  >
                    {isDescExpanded ? "Ver menos" : "Ver más..."}
                  </button>
                </div>

                {/* --- BOTON REPRODUCIR --- */}
                <div className="flex flex-col items-start shrink-0 pb-4 mt-2">
                  {resumeInfo && (
                    <span className="text-[#BB86FC] text-xs sm:text-sm font-bold mb-3 pl-1 tracking-wider uppercase">
                      {isMovie ? `Retomar en ${resumeInfo.text}` : `Continuar viendo: ${resumeInfo.text}`}
                    </span>
                  )}
                  <div className="flex items-center space-x-3 sm:space-x-4 pl-1">
                    <button 
                      onClick={() => {
                        if (resumeInfo?.isResuming) {
                          if (isMovie && item.videoUrl) {
                            handlePlayRequest({ title: item.title, videoUrl: item.videoUrl, imageUrl: item.image, subtitle_url: item.subtitle_url });
                          } else if (resumeInfo.episode) {
                            handlePlayRequest(resumeInfo.episode);
                          }
                        } else {
                          if (isMovie && item.videoUrl) {
                            handlePlayRequest({ title: item.title, videoUrl: item.videoUrl, imageUrl: item.image, subtitle_url: item.subtitle_url });
                          } else if (!isMovie && item.seasons && item.seasons.length > 0 && item.seasons[0].episodes.length > 0) {
                            handlePlayRequest(item.seasons[0].episodes[0]);
                          }
                        }
                      }}
                      className="h-10 sm:h-14 px-6 sm:px-8 rounded-full bg-[#BB86FC] text-black font-extrabold text-sm sm:text-lg flex items-center hover:scale-105 transition-transform duration-300"
                    >
                      <Play className="w-5 h-5 sm:w-6 sm:h-6 mr-1.5 sm:mr-2 fill-current" />
                      {resumeInfo?.isResuming ? "Continuar" : "Reproducir"}
                    </button>

                    <button 
                      onClick={toggleMyList}
                      className={`group h-10 sm:h-14 w-10 sm:w-14 rounded-full flex items-center justify-center transition-all duration-300 border-2 ${
                        isSaved ? "bg-[#1E1E1E] border-transparent text-[#BB86FC]" : "bg-transparent border-white hover:bg-white text-white hover:text-black"
                      }`}
                    >
                      {isSaved ? <Check className="w-6 h-6 sm:w-7 sm:h-7 text-[#BB86FC]" /> : <Plus className="w-6 h-6 sm:w-7 sm:h-7 text-current" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className={`w-full flex flex-col overflow-y-auto overflow-x-hidden pt-6 lg:pt-12 pb-10 lg:pb-12 custom-scrollbar-purple ${selectedSeason ? "h-full lg:w-full lg:border-r-0" : "h-[40%] lg:h-full lg:w-1/2"}`}>
              
              {isMovie && (
                <div className="flex flex-col w-full shrink-0 px-5 md:px-10">
                  <h3 className="text-gray-400 text-xs sm:text-sm font-bold tracking-widest uppercase mb-3 md:mb-4 pl-2 shrink-0">
                    Tráiler Oficial
                  </h3>
                  
                  <div className="w-full aspect-video bg-[#0a0a0a] rounded-xl sm:rounded-3xl overflow-hidden relative shadow-2xl border-2 sm:border-4 border-gray-800/50 shrink-0">
                    {item.trailerUrl ? (
                      <LunixTrailerPlayer trailerUrl={item.trailerUrl} posterUrl={item.image} />
                    ) : (
                      <Image src={item.image} alt={item.title} fill className="object-cover opacity-60" sizes="(max-width: 1024px) 100vw, 50vw" />
                    )}
                  </div>
                </div>
              )}

              {!isMovie && !selectedSeason && (
                <div className="flex flex-col w-full h-full overflow-y-auto custom-scrollbar-purple px-5 md:px-10">
                  {item.seasons?.map((season, index) => {
                    const cleanTitle = getCleanSeasonName(season.name, item.title);
                    return (
                      <button
                        key={index}
                        onClick={() => setSelectedSeason(season)}
                        className="group w-full flex items-center justify-between py-4 md:py-6 px-3 md:px-4 border-b border-gray-800/80 hover:bg-[#1E1E1E] transition-colors text-left rounded-lg shrink-0"
                      >
                        <span className="text-white font-extrabold text-lg sm:text-2xl group-hover:text-[#BB86FC] transition-colors">{cleanTitle}</span>
                        <span className="text-gray-400 text-xs sm:text-base group-hover:text-white transition-colors">{season.episodes?.length || 0} episodios</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedSeason && (
                <div className="flex flex-col w-full h-full relative">
                  
                  <div className="sticky top-0 z-50 bg-[#0F0F0F] flex items-center justify-between border-b border-gray-800/50 pt-2 sm:pt-4 pb-4 sm:pb-6 mb-4 sm:mb-6 shrink-0 w-full px-5 md:px-10">
                    <div className="absolute -top-32 left-0 right-0 h-32 bg-[#0F0F0F] pointer-events-none"></div>
                    
                    <div className="flex items-center flex-wrap gap-x-4 sm:gap-x-6 gap-y-1 sm:gap-y-2 relative z-10">
                      <span className="text-white font-extrabold text-2xl sm:text-4xl leading-tight">
                        {item.title}: {getCleanSeasonName(selectedSeason.name, item.title)}
                      </span>
                      <span className="text-gray-400 font-medium text-lg sm:text-xl border-l border-gray-700 pl-4 sm:pl-6">
                        {selectedSeason.episodes?.length || 0} episodios
                      </span>
                    </div>

                    {item.logo && (
                      <div className="relative h-16 sm:h-24 w-36 sm:w-56 shrink-0 hidden md:block relative z-10 ml-4">
                        <Image src={item.logo} alt="Logo" fill className="object-contain object-right" sizes="(max-width: 640px) 150px, 240px" />
                      </div>
                    )}
                  </div>

                  {(!selectedSeason.episodes || selectedSeason.episodes.length === 0) ? (
                    <div className="flex flex-col items-center justify-center py-16 md:py-24 bg-[#151515] rounded-3xl border border-gray-800/50 shadow-inner h-full shrink-0 mx-5 md:mx-10">
                      <AlertTriangle className="w-12 h-12 sm:w-16 sm:h-16 mb-4 sm:mb-6 text-[#BB86FC]/50" />
                      <h3 className="text-2xl sm:text-3xl font-bold text-gray-300 mb-2 sm:mb-3 text-center">Aún no hay episodios</h3>
                      <p className="text-center max-w-md text-gray-500 text-sm sm:text-lg px-4">Próximamente estaremos añadiendo el contenido de esta temporada. ¡Vuelve pronto!</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:gap-4 md:gap-6 px-4 sm:px-5 md:px-10 pb-6 shrink-0">
                      {selectedSeason.episodes?.map((episode, epIndex) => (
                        <EpisodeItemCard 
                          key={episode.videoUrl || epIndex.toString()} 
                          episode={episode} 
                          progressData={progressDict[episode.videoUrl] || progressDict[processVideoUrl(episode.videoUrl)]}
                          onClick={() => handlePlayRequest(episode)} 
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </main>
      </div>
    </>
  );
}