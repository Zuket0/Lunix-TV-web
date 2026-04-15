"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import { AVATARS } from "@/lib/constants";
import { useCharacters } from "@/hooks/useCharacters";
import { 
  ArrowLeft, User, CheckCircle2, Loader2, Calendar,
  Film, Tv, Play, Activity, ChevronRight, Camera, Star, ChevronLeft, Settings
} from "lucide-react";

const processVideoUrl = (url?: string) => {
  if (!url) return "";
  if (url.includes("dropbox.com")) {
    return url.replace("www.dropbox.com", "dl.dropboxusercontent.com")
              .replace("dropbox.com", "dl.dropboxusercontent.com")
              .replace("dl=0", "raw=1");
  }
  return url;
};

// ============================================================================
// Carrusel Mini
// ============================================================================
function MiniCategoryRow({ title, items }: { title: string, items: any[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeft, setShowLeft] = useState(false);
  const [showRight, setShowRight] = useState(true);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setShowLeft(scrollLeft > 0);
    setShowRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const { clientWidth } = scrollRef.current;
    const scrollAmount = direction === 'left' ? -clientWidth + 150 : clientWidth - 150;
    scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  };

  useEffect(() => { handleScroll(); }, [items]);

  if (items.length === 0) return null;

  return (
    <div className="flex flex-col relative group/row mb-10 w-full">
      <h2 className="text-base font-bold text-gray-400 uppercase tracking-widest mb-4 z-10 relative">
        {title}
      </h2>
      
      <div className="relative w-full overflow-hidden rounded-xl border border-gray-800 bg-[#1A1A1A]/30">
        
        <div className={`absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-[#151515] to-transparent z-30 pointer-events-none transition-opacity duration-300 ${showLeft ? 'opacity-100' : 'opacity-0'}`} />
        {showLeft && (
          <button onClick={() => scroll('left')} className="absolute left-2 top-1/2 -translate-y-1/2 z-40 bg-black/50 hover:bg-[#BB86FC] hover:text-black hover:scale-110 p-2 rounded-full text-white backdrop-blur-md transition-all opacity-0 group-hover/row:opacity-100 shadow-lg">
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div className={`absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-[#151515] to-transparent z-30 pointer-events-none transition-opacity duration-300 ${showRight ? 'opacity-100' : 'opacity-0'}`} />
        {showRight && (
          <button onClick={() => scroll('right')} className="absolute right-2 top-1/2 -translate-y-1/2 z-40 bg-black/50 hover:bg-[#BB86FC] hover:text-black hover:scale-110 p-2 rounded-full text-white backdrop-blur-md transition-all opacity-0 group-hover/row:opacity-100 shadow-lg">
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        <div ref={scrollRef} onScroll={handleScroll} className="flex space-x-4 overflow-x-auto custom-scrollbar-purple p-4">
          {items.map((item) => (
            <div key={item.id} className="group shrink-0 relative block z-0 hover:z-20 rounded-xl transition-all duration-300">
              <div className="w-[120px] sm:w-[140px] aspect-[2/3] bg-[#252525] rounded-xl overflow-hidden relative shadow-lg ring-1 ring-gray-700 transition-transform duration-300 group-hover:scale-105 group-hover:ring-2 group-hover:ring-[#BB86FC]">
                {item.image ? (
                  <Image src={item.image} alt={item.title} fill className="object-cover" sizes="140px" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs font-bold">Lunix</div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-2 sm:p-3 pointer-events-none">
                  <p className="text-white font-bold text-[10px] sm:text-xs line-clamp-2 leading-tight mb-1">{item.title}</p>
                  {item.rating && (
                    <div className="flex items-center space-x-1">
                      <Star className="w-2.5 h-2.5 text-yellow-500 fill-yellow-500" />
                      <span className="text-white text-[9px] font-bold">{item.rating}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}

// ============================================================================
// PANTALLA PRINCIPAL
// ============================================================================
export default function ProfilePage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const { characters, loading: loadingChars } = useCharacters(); // LLAMADA AL HOOK

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const [userAuth, setUserAuth] = useState<any>(null);
  const [nickname, setNickname] = useState("");
  const [avatarId, setAvatarId] = useState<number>(1);
  const [characterId, setCharacterId] = useState<number>(0);
  
  const [catalog, setCatalog] = useState<any[]>([]);
  const [episodes, setEpisodes] = useState<any[]>([]);
  const [userData, setUserData] = useState<any>(null);

  useEffect(() => {
    async function loadAllData() {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      
      if (authError || !user) {
        router.push("/login");
        return;
      }
      setUserAuth(user);

      const [catRes, epRes, userRes] = await Promise.all([
        supabase.from('catalog').select('*'),
        supabase.from('episodes').select('*'),
        supabase.from('user_data').select('*').eq('user_id', user.id).single()
      ]);

      setCatalog(catRes.data || []);
      setEpisodes(epRes.data || []);
      
      if (userRes.data) {
        setUserData(userRes.data);
        setNickname(userRes.data.nickname || "");
        setAvatarId(userRes.data.avatar_id || 1);
        setCharacterId(userRes.data.character_id || 0);
      }
      setIsLoading(false);
    }
    loadAllData();
  }, [router, supabase]);

  const profileStats = useMemo(() => {
    if (!userData || !catalog.length) return { watchingNow: 0, finMovies: 0, finSeries: 0, finAnimes: 0 };

    const progress = userData.progress || {};
    const finishedIds = new Set<number>();
    const watchingIds = new Set<number>();

    catalog.forEach(item => {
      const type = item.type?.toLowerCase();
      
      if (type === 'movie' || type === 'pelicula') {
        const prog = progress[item.videoUrl] || progress[processVideoUrl(item.videoUrl)];
        if (prog) {
          if (prog.isFinished) finishedIds.add(item.id);
          else watchingIds.add(item.id);
        }
      } else {
        const itemEpisodes = episodes.filter(ep => ep.catalog_id === item.id);
        if (itemEpisodes.length === 0) return;

        let finishedCount = 0;
        let startedAny = false;

        itemEpisodes.forEach(ep => {
          const prog = progress[ep.video_url] || progress[processVideoUrl(ep.video_url)];
          if (prog) {
            startedAny = true;
            if (prog.isFinished) finishedCount++;
          }
        });

        if (startedAny) {
          if (finishedCount === itemEpisodes.length) {
            finishedIds.add(item.id);
          } else {
            watchingIds.add(item.id);
          }
        }
      }
    });

    let finMovies = 0, finSeries = 0, finAnimes = 0;
    finishedIds.forEach(id => {
      const item = catalog.find(c => c.id === id);
      const t = item?.type?.toLowerCase();
      if (t === 'movie' || t === 'pelicula') finMovies++;
      else if (t === 'serie' || t === 'tvshow') finSeries++;
      else if (t === 'anime' || t === 'animacion') finAnimes++;
    });

    return {
      watchingNow: watchingIds.size,
      finMovies,
      finSeries,
      finAnimes
    };
  }, [userData, catalog, episodes]);

  // Listas para los carruseles
  const continueWatchingItems = useMemo(() => {
    if (!userData || !catalog.length) return [];
    const progressDict = userData.progress || {};
    const itemsMap = new Map();
    const progressEntries = Object.entries(progressDict).reverse();

    progressEntries.forEach(([url, data]: [string, any]) => {
      const foundItem = catalog.find(item => {
        const type = item.type?.toLowerCase().trim();
        if (type === 'movie' || type === 'pelicula') {
          return processVideoUrl(item.videoUrl) === url || item.videoUrl === url;
        } else {
          const itemEpisodes = episodes.filter(ep => ep.catalog_id === item.id);
          return itemEpisodes.some(e => processVideoUrl(e.video_url) === url || e.video_url === url);
        }
      });

      if (!foundItem || itemsMap.has(foundItem.id)) return;

      const type = foundItem.type?.toLowerCase().trim();

      if (type === 'movie' || type === 'pelicula') {
        if (!data.isFinished && data.currentTime >= 6) {
          itemsMap.set(foundItem.id, foundItem);
        }
      } else {
        const itemEpisodes = episodes.filter(ep => ep.catalog_id === foundItem.id);
        let totalEpisodes = itemEpisodes.length;
        let finishedEpisodes = 0;
        let hasStartedAny = false;

        itemEpisodes.forEach(ep => {
          const epUrl1 = ep.video_url || "";
          const epUrl2 = processVideoUrl(ep.video_url);
          const epProg = progressDict[epUrl1] || progressDict[epUrl2];

          if (epProg) {
            if (epProg.currentTime >= 6 || epProg.isFinished) hasStartedAny = true;
            if (epProg.isFinished) finishedEpisodes++;
          }
        });

        if (hasStartedAny && finishedEpisodes < totalEpisodes) {
          itemsMap.set(foundItem.id, foundItem);
        }
      }
    });
    
    return Array.from(itemsMap.values());
  }, [userData, catalog, episodes]);

  const myListItems = useMemo(() => {
    if (!userData || !userData.my_list || !catalog.length) return [];
    return catalog.filter(item => userData.my_list.includes(item.id)).reverse(); 
  }, [userData, catalog]);

  const handleSaveProfile = async () => {
    if (!userAuth) return;
    setIsSaving(true);
    try {
      await supabase.from('user_data').update({ 
        nickname: nickname.trim()
      }).eq('user_id', userAuth.id);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  // Datos para la Tarjeta de Perfil
  const activeColor = AVATARS.find(a => a.id === avatarId)?.gradient || AVATARS[0].gradient;
  const activeChar = characters.find(c => Number(c.id) === Number(characterId)); // FIX: Busca en el hook
  const previewInitial = nickname ? nickname.charAt(0).toUpperCase() : userAuth?.email ? userAuth.email.charAt(0).toUpperCase() : "U";

  if (isLoading || loadingChars) return (
    <div className="min-h-screen bg-[#0F0F0F] flex items-center justify-center">
      <Loader2 className="w-12 h-12 text-[#BB86FC] animate-spin" />
    </div>
  );

  return (
    <div className="h-screen overflow-y-auto custom-scrollbar-purple bg-[#0F0F0F] text-white font-sans selection:bg-[#BB86FC]/30">
      
      {/* Scroll morado */}
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar-purple::-webkit-scrollbar { width: 8px; height: 8px; }
        .custom-scrollbar-purple::-webkit-scrollbar-track { background: transparent; border-radius: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb { background-color: #333; border-radius: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb:hover { background-color: #BB86FC; }
      `}} />

      <header className="px-6 md:px-12 py-6 flex items-center border-b border-gray-800/50 bg-[#151515]/80 backdrop-blur-md sticky top-0 z-50">
        <button onClick={() => router.push("/")} className="mr-6 p-2 bg-[#1E1E1E] rounded-full hover:bg-[#BB86FC] hover:text-black transition-all">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center">
          <User className="w-6 h-6 md:w-8 md:h-8 mr-3 text-[#BB86FC]" />
          Mi Perfil
        </h1>
      </header>

      <main className="max-w-[1400px] mx-auto px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          
          {/* COLUMNA 1: TARJETA DE PERFIL*/}
          <div className="lg:col-span-4">
            <div className="bg-[#151515] p-8 rounded-3xl border border-gray-800 shadow-2xl sticky top-28 flex flex-col items-center">
              
              {/* Vista Previa */}
              <div className="relative w-48 h-48 md:w-60 md:h-60 rounded-full overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.4)] ring-4 ring-[#252525] transition-all duration-300">
                <div className={`absolute inset-0 bg-gradient-to-br ${activeColor} transition-all duration-500 ${activeChar?.img ? 'opacity-80' : 'opacity-100'}`} />
                
                {activeChar?.img ? (
                  <Image 
                    src={activeChar.img} 
                    alt="Preview Avatar" 
                    fill 
                    className="object-contain pt-3 z-10 drop-shadow-2xl scale-110" // Agregado scale-110
                    sizes="240px"
                  />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-white font-extrabold text-7xl md:text-8xl z-10 drop-shadow-md">
                    {previewInitial}
                  </span>
                )}
              </div>

              {/* Nombre en Vivo */}
              <h2 className="mt-8 text-3xl md:text-4xl font-extrabold text-white truncate w-full text-center px-2">
                {nickname || userAuth?.email?.split('@')[0] || "Usuario"}
              </h2>
              
              {/* Botón cambiar personaje*/}
              <button 
                onClick={() => router.push("/profile/select-character")}
                className="mt-6 bg-[#1E1E1E] border border-gray-700 hover:border-[#BB86FC] hover:bg-[#252525] text-white font-bold py-2.5 px-6 rounded-full flex items-center transition-all group text-sm"
              >
                <Camera className="w-4 h-4 mr-2 text-gray-400 group-hover:text-[#BB86FC] transition-colors" />
                Editar Apariencia
              </button>

              {/* Estadísticas de Terminadas */}
              <div className="w-full mt-10 space-y-4 border-t border-gray-800 pt-8">
                <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2 text-left w-full"><Activity className="inline w-4 h-4 mr-1.5"/> Historial Completado</p>
                
                <div className="flex items-center justify-between p-2 rounded-lg bg-[#1A1A1A] border border-gray-800/50">
                  <div className="flex items-center text-sm font-semibold"><Film className="w-4 h-4 mr-3 text-gray-500" /> Películas</div>
                  <span className="bg-[#BB86FC]/10 text-[#BB86FC] px-3 py-1 rounded-full text-xs font-bold">{profileStats.finMovies}</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-[#1A1A1A] border border-gray-800/50">
                  <div className="flex items-center text-sm font-semibold"><Tv className="w-4 h-4 mr-3 text-gray-500" /> Series</div>
                  <span className="bg-[#03DAC6]/10 text-[#03DAC6] px-3 py-1 rounded-full text-xs font-bold">{profileStats.finSeries}</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-[#1A1A1A] border border-gray-800/50">
                  <div className="flex items-center text-sm font-semibold"><Play className="w-4 h-4 mr-3 text-gray-500" /> Animes</div>
                  <span className="bg-[#CF6679]/10 text-[#CF6679] px-3 py-1 rounded-full text-xs font-bold">{profileStats.finAnimes}</span>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-gray-800 w-full flex items-center justify-center text-gray-600 text-[10px] font-bold uppercase tracking-wider text-center">
                <Calendar className="w-3 h-3 mr-1.5 shrink-0" /> Registrado en {userAuth?.created_at ? new Date(userAuth.created_at).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }) : '-'}
              </div>

            </div>
          </div>

          {/* COLUMNA 2: FORMULARIO Y CARRUSELES DE PROGRESO */}
          <div className="lg:col-span-8 flex flex-col space-y-10">
            
            {/* FORMULARIO DE EDICIÓN */}
            <div className="bg-[#151515] p-6 md:p-8 rounded-3xl border border-gray-800 shadow-2xl">
              <h3 className="text-base font-bold mb-8 text-[#BB86FC] flex items-center uppercase tracking-widest border-b border-gray-800/50 pb-4">
                <Settings className="w-5 h-5 mr-2" /> Datos de la Cuenta
              </h3>

              <div className="mb-8">
                <label className="block text-sm font-bold text-gray-500 uppercase tracking-widest mb-3">Nombre de Perfil</label>
                <input type="text" placeholder="¿Cómo quieres que te llamemos?" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={20} className="w-full bg-[#1E1E1E] border border-gray-700 text-white px-5 py-4 rounded-xl outline-none focus:border-[#BB86FC] transition-all text-lg font-bold" />
              </div>

              <div className="mb-10 opacity-60">
                <label className="block text-sm font-bold text-gray-500 uppercase tracking-widest mb-3">Correo (No editable)</label>
                <div className="w-full bg-black/30 border border-gray-800 text-gray-500 px-5 py-4 rounded-xl text-sm font-medium">{userAuth?.email}</div>
              </div>

              <div className="flex items-center space-x-6">
                <button onClick={handleSaveProfile} disabled={isSaving} className="bg-[#BB86FC] text-black font-black px-10 py-4 rounded-xl hover:bg-white hover:scale-105 transition-all disabled:opacity-50 flex items-center shadow-lg uppercase text-sm tracking-widest">
                  {isSaving ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : "Guardar Cambios"}
                </button>
                {showSuccess && <span className="text-[#03DAC6] font-bold flex items-center text-sm animate-pulse"><CheckCircle2 className="w-5 h-5 mr-2" /> ¡Listo!</span>}
              </div>
            </div>

            {/* ZONA DE CARRUSELES */}
            <div className="bg-[#151515] p-6 md:p-8 rounded-3xl border border-gray-800 shadow-2xl">
              
              {/* Carrusel 1: Mi Progreso (Continuar Viendo) */}
              <MiniCategoryRow 
                title="Mi Progreso (Continuar viendo)" 
                items={continueWatchingItems} 
              />
              
              {continueWatchingItems.length === 0 && (
                <div className="mb-10 text-gray-500 text-sm italic bg-[#1A1A1A]/30 p-6 rounded-xl border border-gray-800 text-center">
                  No tienes títulos en progreso actualmente.
                </div>
              )}

              {/* Carrusel 2: Mi Lista Guardada */}
              <MiniCategoryRow 
                title="Mi Lista de Pendientes" 
                items={myListItems} 
              />

              {myListItems.length === 0 && (
                <div className="text-gray-500 text-sm italic bg-[#1A1A1A]/30 p-6 rounded-xl border border-gray-800 text-center">
                  Aún no has agregado contenido a tu lista.
                </div>
              )}

            </div>

          </div>

        </div>
      </main>
    </div>
  );
}