"use client";

import { useState, useEffect, useRef, useMemo} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { TYPE_MAP, DICTIONARY, TARGET_GENRES, TARGET_ORIGINS, AVATARS} from "@/lib/constants";
import { useCharacters } from "@/hooks/useCharacters";
import { 
  Film, Tv, Play as PlayIcon, Compass, Bookmark, Search, 
  Loader2, X, Plus, Check, Volume2, VolumeX, ChevronLeft, ChevronRight, MenuIcon,  Star
} from "lucide-react";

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
  seasons?: any[]; 
  created_at?: string; 
  hasNewEpisodes?: boolean; 
}

const CATEGORIES = [
  { id: "Discover", title: "Descubrir", icon: Compass, internalType: "all" },
  { id: "Movies", title: "Películas", icon: Film, internalType: "movie" },
  { id: "Series", title: "Series", icon: Tv, internalType: "serie" },
  { id: "Anime", title: "Anime", icon: PlayIcon, internalType: "anime" },
  { id: "MyList", title: "Mi Lista", icon: Bookmark, internalType: "mylist" },
];

const translateGenres = (genres: string[]) => {
  return genres.map(g => DICTIONARY[g] || g);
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

// ============================================================================
// Video Banner
// ============================================================================
function HeroVideo({ src, isMuted, isActive, startAtMinute10 = false }: { src: string; isMuted: boolean; isActive: boolean; startAtMinute10?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      if (isActive) {
        videoRef.current.play().catch(e => console.log("Autoplay prevent: ", e));
      } else {
        videoRef.current.pause();
      }
    }
  }, [isActive]);

  return (
    <video 
      ref={videoRef}
      src={processVideoUrl(src)} 
      autoPlay={isActive} 
      muted={isMuted} 
      loop 
      playsInline
      className="w-full h-full object-cover object-top"
      onLoadedMetadata={(e) => {
        const targetTime = startAtMinute10 ? 600 : 5; 
        if (e.currentTarget.duration > targetTime) {
          e.currentTarget.currentTime = targetTime;
        } else if (e.currentTarget.duration > 5) {
          e.currentTarget.currentTime = 5;
        }
      }}
    />
  );
}

// ============================================================================
// Fila de Categoria
// ============================================================================
function CategoryRow({ title, items, isPriority = false, isRecent = false }: { title: string, items: CatalogItem[], isPriority?: boolean, isRecent?: boolean }) {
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

  useEffect(() => {
    handleScroll();
  }, [items]);

  const limitDate7Days = new Date();
  limitDate7Days.setDate(limitDate7Days.getDate() - 7);

  return (
    <div className="flex flex-col relative group/row mb-6">
      <h2 className="text-xl md:text-2xl font-bold text-white flex items-center px-6 md:px-12 z-10 relative">
        <span className="w-1.5 h-6 bg-[#BB86FC] mr-3 rounded-full"></span>
        {title}
      </h2>
      
      <div className="relative w-full">
        <div className={`absolute left-0 top-0 bottom-0 w-24 bg-gradient-to-r from-[#0F0F0F] to-transparent z-30 pointer-events-none transition-opacity duration-300 ${showLeft ? 'opacity-100' : 'opacity-0'}`} />
        {showLeft && (
          <button 
            onClick={() => scroll('left')}
            className="absolute left-2 md:left-8 top-1/2 -translate-y-1/2 z-40 bg-black/50 hover:bg-[#BB86FC] hover:text-black hover:scale-110 p-2 md:p-3 rounded-full text-white backdrop-blur-md transition-all opacity-0 group-hover/row:opacity-100 shadow-lg"
          >
            <ChevronLeft className="w-6 h-6 md:w-8 md:h-8" />
          </button>
        )}

        <div className={`absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-[#0F0F0F] to-transparent z-30 pointer-events-none transition-opacity duration-300 ${showRight ? 'opacity-100' : 'opacity-0'}`} />
        {showRight && (
          <button 
            onClick={() => scroll('right')}
            className="absolute right-2 md:right-8 top-1/2 -translate-y-1/2 z-40 bg-black/50 hover:bg-[#BB86FC] hover:text-black hover:scale-110 p-2 md:p-3 rounded-full text-white backdrop-blur-md transition-all opacity-0 group-hover/row:opacity-100 shadow-lg"
          >
            <ChevronRight className="w-6 h-6 md:w-8 md:h-8" />
          </button>
        )}

        <div 
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex space-x-3 md:space-x-6 overflow-x-auto hide-scroll py-6 md:py-8 px-6 md:px-12"
        >
          {items.map((item, index) => {
            const itemDate = item.created_at ? new Date(item.created_at) : new Date(0);
            const isActuallyRecent = itemDate >= limitDate7Days;
            
            const showRecentBadge = isActuallyRecent; 
            const showNewEpsBadge = !showRecentBadge && item.hasNewEpisodes;

            return (
              <Link
                href={`/detail/${item.id}`} 
                key={item.id} 
                id={`lunix-item-${item.id}`}
                onClick={() => sessionStorage.setItem('lunix_return_focus', item.id.toString())}
                className="group shrink-0 relative block z-0 hover:z-20 rounded-xl transition-all duration-500"
              >
                <div className="w-[120px] sm:w-[150px] md:w-[200px] xl:w-[240px] aspect-[2/3] bg-[#1A1A1A] rounded-xl overflow-hidden relative shadow-lg transition-transform duration-300 group-hover:scale-110 group-hover:ring-4 group-hover:ring-[#BB86FC] group-hover:shadow-[0_0_25px_rgba(187,134,252,0.6)]">
                  
                  {showRecentBadge ? (
                    <div className="absolute top-2 right-0 bg-[#BB86FC] text-black text-[9px] md:text-[10px] font-extrabold px-1.5 md:px-2 py-[2px] uppercase shadow-lg z-10 rounded-l-sm tracking-wider">
                      + Recién añadido
                    </div>
                  ) : showNewEpsBadge ? (
                    <div className="absolute top-2 right-0 bg-[#BB86FC] text-black text-[9px] md:text-[10px] font-extrabold px-1.5 md:px-2 py-[2px] uppercase shadow-lg z-10 rounded-l-sm tracking-wider">
                      + Nuevos episodios
                    </div>
                  ) : null}

                  {item.image ? (
                    <Image 
                      src={item.image} 
                      alt={item.title} 
                      fill 
                      className="object-cover" 
                      sizes="(max-width: 640px) 120px, 240px" 
                      priority={isPriority && index < 8} 
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-500 font-bold">Lunix</div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-2 md:p-4">
                    <p className="text-white font-bold text-xs md:text-sm line-clamp-2 leading-tight mb-1">{item.title}</p>
                    {item.rating && (
                      <div className="flex items-center space-x-1">
                        <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
                        <span className="text-white text-[10px] md:text-xs font-bold">{item.rating}</span>
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PANTALLA PRINCIPAL
// ============================================================================
export default function Home() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const mainScrollRef = useRef<HTMLDivElement>(null);

  const { characters } = useCharacters();
  
  // Splash Screen
  const [showSplash, setShowSplash] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState("Descubrir");
  const [allItems, setAllItems] = useState<CatalogItem[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [heroIndex, setHeroIndex] = useState(0);
  const [isHeroMuted, setIsHeroMuted] = useState(true);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [user, setUser] = useState<any>(null);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [myListIds, setMyListIds] = useState<number[]>([]);
  const [progressDict, setProgressDict] = useState<Record<string, { currentTime: number; duration: number; isFinished: boolean }>>({});
  
// ESTADOS PARA EL PERFIL
  const [nickname, setNickname] = useState("");
  const [avatarId, setAvatarId] = useState(1);
  const [characterId, setCharacterId] = useState(0);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  
  // ==========================================================================
  // ATAJOS Admin
  // ==========================================================================
  const adminTimerRef = useRef<NodeJS.Timeout | null>(null);

  const startAdminPress = () => {
    adminTimerRef.current = setTimeout(() => {
      router.push('/admin/dashboard');
    }, 2000); 
  };

  const cancelAdminPress = () => {
    if (adminTimerRef.current) {
      clearTimeout(adminTimerRef.current);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'a') {
        event.preventDefault(); 
        router.push('/admin/dashboard');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router]);

  // CARGAR USUARIO Y SUS DATOS DESDE SUPABASE
  useEffect(() => {
    const fetchUserAndData = async () => {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      const currentUser = user || null;
      
      setUser(currentUser);

      if (currentUser) {
        const { data, error } = await supabase.from('user_data').select('*').eq('user_id', currentUser.id).single();
        if (data) {
          setMyListIds(data.my_list || []);
          setProgressDict(data.progress || {});
          
          // Guardar nickname y avatar en los estados
          setNickname(data.nickname || "");
          setAvatarId(data.avatar_id || 1);
          setCharacterId(data.character_id || 0);
        } else if (error && error.code === 'PGRST116') {
          await supabase.from('user_data').insert({ user_id: currentUser.id, my_list: [], progress: {} });
        }
      } else {
        setMyListIds([]);
        setProgressDict({});
        setNickname("");
        setAvatarId(1);
        setCharacterId(0);
      }
      
      setIsAuthLoading(false);
    };
    
    fetchUserAndData();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      fetchUserAndData();
    });
    return () => authListener.subscription.unsubscribe();
  }, [supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setMyListIds([]);
    setProgressDict({});
    setNickname("");
    setAvatarId(1);
    setIsProfileMenuOpen(false);
    router.refresh();
  };

  // LOGICA PERFIL
  const userInitial = nickname 
    ? nickname.charAt(0).toUpperCase() 
    : user?.email ? user.email.charAt(0).toUpperCase() : "U";

  const userAvatarConfig = AVATARS.find(a => a.id === avatarId) || AVATARS[0];
  const userGradient = userAvatarConfig.gradient;

  const continueWatchingItems = useMemo(() => {
    const itemsMap = new Map();
    
    // Lo tocado más recientemente primero
    const progressEntries = Object.entries(progressDict).reverse();

    progressEntries.forEach(([url, data]) => {
      const foundItem = allItems.find(item => {
        const type = item.type?.toLowerCase().trim();
        if (type === 'movie' || type === 'pelicula') {
          return processVideoUrl(item.videoUrl) === url || item.videoUrl === url;
        } else {
          return item.seasons?.some(s => 
            s.episodes.some((e: any) => processVideoUrl(e.videoUrl) === url || e.videoUrl === url)
          );
        }
      });

      if (!foundItem || itemsMap.has(foundItem.id)) return;

      const type = foundItem.type?.toLowerCase().trim();

      if (type === 'movie' || type === 'pelicula') {
        // Se oculta si ya se terminó Pelis
        if (!data.isFinished && data.currentTime >= 6) {
          itemsMap.set(foundItem.id, foundItem);
        }
      } else {
        // Se oculta SOLO si TODOS los episodios están terminados
        let totalEpisodes = 0;
        let finishedEpisodes = 0;
        let hasStartedAny = false;

        foundItem.seasons?.forEach((season: any) => {
          season.episodes?.forEach((ep: any) => {
            totalEpisodes++;
            const epUrl1 = ep.videoUrl || "";
            const epUrl2 = processVideoUrl(ep.videoUrl);
            const epProg = progressDict[epUrl1] || progressDict[epUrl2];

            if (epProg) {
              if (epProg.currentTime >= 6 || epProg.isFinished) hasStartedAny = true;
              if (epProg.isFinished) finishedEpisodes++;
            }
          });
        });

        if (hasStartedAny && finishedEpisodes < totalEpisodes) {
          itemsMap.set(foundItem.id, foundItem);
        }
      }
    });
    
    return Array.from(itemsMap.values());
  }, [progressDict, allItems]);

  const recentlyAddedItems = useMemo(() => {
    const today = new Date();
    const limitDate = new Date();
    limitDate.setDate(today.getDate() - 7);
    limitDate.setHours(0, 0, 0, 0); 

    let listToFilter = allItems;
    if (selectedCategory !== "Descubrir") {
      const categoryConfig = CATEGORIES.find(c => c.title === selectedCategory);
      if (categoryConfig && categoryConfig.internalType !== "all" && categoryConfig.internalType !== "mylist") {
        const validKeywords = TYPE_MAP[categoryConfig.internalType] || [];
        listToFilter = allItems.filter(item => {
          const itemTypeNormalized = item.type?.toLowerCase().trim();
          return validKeywords.includes(itemTypeNormalized);
        });
      }
    }

    return listToFilter.filter(item => {
      const itemDate = item.created_at ? new Date(item.created_at) : new Date(0);
      const isRecentlyAdded = itemDate >= limitDate;
      return isRecentlyAdded || item.hasNewEpisodes;
    }).sort((a, b) => {
      const dateA = a.hasNewEpisodes ? new Date().getTime() : (a.created_at ? new Date(a.created_at).getTime() : 0);
      const dateB = b.hasNewEpisodes ? new Date().getTime() : (b.created_at ? new Date(b.created_at).getTime() : 0);
      return dateB - dateA; 
    });
  }, [allItems, selectedCategory]);

  useEffect(() => {
    const focusId = sessionStorage.getItem("lunix_return_focus");
    if (mainScrollRef.current && !focusId) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [selectedCategory]);

  useEffect(() => {
    if (allItems.length > 0 && !isLoadingItems) {
      const focusId = sessionStorage.getItem("lunix_return_focus");
      if (focusId) {
        setTimeout(() => {
          const element = document.getElementById(`lunix-item-${focusId}`);
          if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
            element.classList.add("ring-4", "ring-[#BB86FC]", "shadow-[0_0_30px_rgba(187,134,252,0.8)]");
            setTimeout(() => {
              element.classList.remove("ring-4", "ring-[#BB86FC]", "shadow-[0_0_30px_rgba(187,134,252,0.8)]");
            }, 2500);
          }
          sessionStorage.removeItem("lunix_return_focus");
        }, 300);
      }
    }
  }, [allItems, selectedCategory, isLoadingItems]);

  useEffect(() => {
    const hasSeenSplash = sessionStorage.getItem("lunix_has_seen_splash");
    if (hasSeenSplash) {
      setShowSplash(false);
    } else {
      const timer = setTimeout(() => {
        setShowSplash(false);
        sessionStorage.setItem("lunix_has_seen_splash", "true");
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    async function loadCatalog() {
      try {
        setIsLoadingItems(true);
        setError(null);
        
        const { data: catalogData, error: supabaseError } = await supabase
          .from('catalog')
          .select('*')
          .eq('is_active', true) 
          .order('id', { ascending: true });
          
        if (supabaseError) throw new Error(supabaseError.message);

        const { data: episodesData } = await supabase
          .from('episodes')
          .select('*')
          .order('season_number', { ascending: true })
          .order('episode_number', { ascending: true });

        const limitDate5Days = new Date();
        limitDate5Days.setDate(limitDate5Days.getDate() - 5);

        if (catalogData && episodesData) {
          catalogData.forEach((item) => {
            let hasNewEpisodes = false;

            if (item.type.toLowerCase() !== 'movie' && item.type.toLowerCase() !== 'pelicula') {
              const itemEpisodes = episodesData.filter(ep => ep.catalog_id === item.id);
              
              if (itemEpisodes.length > 0) {
                let mergedSeasons = item.seasons ? [...item.seasons] : [];
                
                itemEpisodes.forEach(ep => {
                  // Evaluar si es un episodio nuevo
                  if (ep.created_at) {
                    const epDate = new Date(ep.created_at);
                    if (epDate >= limitDate5Days) {
                      hasNewEpisodes = true;
                    }
                  }

                  const targetName = ep.season_name || `Temporada ${ep.season_number}`;
                  let existingSeason = mergedSeasons.find(s => s.name === targetName);
                  
                  if (!existingSeason) {
                    existingSeason = { name: targetName, episodes: [] };
                    mergedSeasons.push(existingSeason);
                  }
                  
                  existingSeason.episodes.push({
                    title: ep.title,
                    videoUrl: ep.video_url,
                    imageUrl: ep.image_url || item.image,
                  });
                });
                
                item.seasons = mergedSeasons;
              }
            }
            // Guardar la propiedad temporal en el item
            item.hasNewEpisodes = hasNewEpisodes;
          });
        }
        
        setAllItems(catalogData || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error desconocido de red.");
      } finally {
        setIsLoadingItems(false);
      }
    }
    loadCatalog();

    const savedCategory = sessionStorage.getItem("lunix_category");
    if (savedCategory) {
      setSelectedCategory(savedCategory);
    }
  }, [supabase]);

  const handleCategoryChange = (title: string) => {
    setSelectedCategory(title);
    setHeroIndex(0);
    setIsSearchOpen(false);
    setSearchQuery("");
    sessionStorage.setItem("lunix_category", title);
    sessionStorage.removeItem("lunix_return_focus"); 
  };

  const toggleMyList = async (id: number) => {
    if (!user) {
      router.push("/login");
      return;
    }
    const newIds = myListIds.includes(id) 
      ? myListIds.filter(i => i !== id) 
      : [...myListIds, id];
    
    setMyListIds(newIds);
    await supabase.from('user_data').update({ my_list: newIds }).eq('user_id', user.id);
  };

  const currentCatalogList = (() => {
    const categoryConfig = CATEGORIES.find(c => c.title === selectedCategory);
    if (!categoryConfig || allItems.length === 0) return [];
    
    if (categoryConfig.internalType === "mylist") {
      return allItems.filter(item => myListIds.includes(item.id));
    }
    if (categoryConfig.internalType === "all") return allItems; 
    
    const validKeywords = TYPE_MAP[categoryConfig.internalType] || [];
    return allItems.filter(item => {
      const itemTypeNormalized = item.type?.toLowerCase().trim();
      return validKeywords.includes(itemTypeNormalized);
    });
  })();

  const heroItems = (() => {
    if (selectedCategory === "Mi Lista") return [];

    const heroSelection: Record<string, number[]> = {
      "Descubrir": [20, 10, 16, 19],
      "Películas": [1, 2, 3, 4],
      "Series": [1001, 1002, 1003, 1004],
      "Anime": [2001, 2002, 2003, 2004]
    };

    const targetIds = heroSelection[selectedCategory] || [];

    if (targetIds.length > 0) {
      const selected = allItems.filter(item => targetIds.includes(item.id));
      return selected.sort((a, b) => targetIds.indexOf(a.id) - targetIds.indexOf(b.id));
    }

    return currentCatalogList.slice(0, 4);
  })();

  useEffect(() => {
    if (heroItems.length === 0) return;
    const interval = setInterval(() => {
      setHeroIndex((prevIndex) => (prevIndex + 1) % heroItems.length);
    }, 15000); 
    return () => clearInterval(interval);
  }, [heroItems.length]);

  const searchResults = allItems.filter(catalogItem => 
    catalogItem.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const limitDate7DaysForGrids = new Date();
  limitDate7DaysForGrids.setDate(limitDate7DaysForGrids.getDate() - 7);

  if (showSplash) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#0F0F0F] text-white flex-col font-sans overflow-hidden">
        <style dangerouslySetInnerHTML={{__html: `
          @keyframes slideRight {
            0% { transform: translateX(-80px); opacity: 0; }
            100% { transform: translateX(0); opacity: 1; }
          }
          @keyframes slideLeft {
            0% { transform: translateX(80px); opacity: 0; }
            100% { transform: translateX(0); opacity: 1; }
          }
          @keyframes fadeInUp {
            0% { opacity: 0; transform: translateY(20px); }
            100% { opacity: 1; transform: translateY(0); }
          }
          .animate-slide-right { animation: slideRight 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.1) forwards; }
          .animate-slide-left { animation: slideLeft 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.1) forwards; }
          .animate-fade-in-up { animation: fadeInUp 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) 0.5s forwards; opacity: 0; }
        `}} />
        
        <div className="flex items-center mb-3">
          <span className="text-5xl md:text-7xl font-extrabold tracking-tight animate-slide-right">
            Lunix
          </span>
          <span className="text-[#BB86FC] text-5xl md:text-7xl font-extrabold tracking-tight ml-1 animate-slide-left">
            TV
          </span>
        </div>
        <span className="text-gray-500 tracking-widest text-sm md:text-base font-bold uppercase animate-fade-in-up">
          Versión Web
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#0F0F0F] text-white overflow-hidden font-sans relative">
      
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar-purple::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar-purple::-webkit-scrollbar-track { background: transparent; border-radius: 10px; margin: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb { background-color: #333; border-radius: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb:hover { background-color: #BB86FC; }
        .hide-scroll::-webkit-scrollbar { display: none; }
        .hide-scroll { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />

      <aside className="w-64 bg-[#151515] flex flex-col border-r border-gray-800/50 hidden md:flex shrink-0 z-50 shadow-2xl">
        <div 
          className="h-24 flex items-center px-8 shrink-0 cursor-pointer select-none"
          onTouchStart={startAdminPress}
          onTouchEnd={cancelAdminPress}
          onMouseDown={startAdminPress}
          onMouseUp={cancelAdminPress}
          onMouseLeave={cancelAdminPress}
        >
          <span className="text-white text-3xl font-extrabold tracking-tight">Lunix</span>
          <span className="text-[#BB86FC] text-3xl font-extrabold tracking-tight ml-1">TV</span>
        </div>
        
        <div className="px-6 pb-2 text-xs font-bold text-gray-500 tracking-widest mt-4">MENÚ</div>
        <nav className="flex-1 py-2 px-4 space-y-2 overflow-y-auto custom-scrollbar-purple">
          {CATEGORIES.map((category) => {
            const Icon = category.icon;
            const isSelected = selectedCategory === category.title;
            return (
              <button
                key={category.id}
                onClick={() => handleCategoryChange(category.title)}
                className={`w-full flex items-center space-x-4 px-4 py-3 rounded-xl ${
                  isSelected 
                    ? "bg-[#BB86FC]/10 text-[#BB86FC] border border-[#BB86FC]/20" 
                    : "text-gray-400 hover:text-white hover:bg-[#1E1E1E] transition-colors duration-150"
                }`}
              >
                <Icon className="w-5 h-5 sm:w-[22px] sm:h-[22px]" strokeWidth={isSelected ? 2.5 : 2} />
                <span className={`text-base ${isSelected ? "font-bold" : "font-medium"}`}>
                  {category.title}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      {isMobileMenuOpen && (
        <div className="absolute inset-0 bg-black/70 z-[100] md:hidden" onClick={() => setIsMobileMenuOpen(false)}>
          <div className="w-64 h-full bg-[#151515] flex flex-col p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-8">
              <div 
                className="flex items-center cursor-pointer select-none"
                onTouchStart={startAdminPress}
                onTouchEnd={cancelAdminPress}
                onMouseDown={startAdminPress}
                onMouseUp={cancelAdminPress}
                onMouseLeave={cancelAdminPress}
              >
                <span className="text-white text-2xl font-extrabold tracking-tight">Lunix</span>
                <span className="text-[#BB86FC] text-2xl font-extrabold tracking-tight ml-1">TV</span>
              </div>
              <button onClick={() => setIsMobileMenuOpen(false)}><X className="w-6 h-6 text-gray-400"/></button>
            </div>
            {CATEGORIES.map((category) => {
              const Icon = category.icon;
              const isSelected = selectedCategory === category.title;
              return (
                <button
                  key={category.id}
                  onClick={() => { handleCategoryChange(category.title); setIsMobileMenuOpen(false); }}
                  className={`w-full flex items-center space-x-4 p-3 rounded-lg ${
                    isSelected ? "bg-[#BB86FC]/10 text-[#BB86FC]" : "text-gray-400"
                  }`}
                >
                  <Icon className="w-5 h-5"/>
                  <span>{category.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col h-full overflow-hidden relative bg-[#0F0F0F]">
        
        {/* === HEADER DEL HOME ===*/}
        <header className="absolute top-0 w-full p-6 md:px-12 z-50 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent">
          
          <div 
            className="flex items-center space-x-2 md:hidden cursor-pointer select-none"
            onTouchStart={startAdminPress}
            onTouchEnd={cancelAdminPress}
            onMouseDown={startAdminPress}
            onMouseUp={cancelAdminPress}
            onMouseLeave={cancelAdminPress}
          >
             <span className="text-white text-xl sm:text-2xl font-extrabold tracking-tight">Lunix</span>
             <span className="text-[#BB86FC] text-xl sm:text-2xl font-extrabold tracking-tight">TV</span>
          </div>

          <div className="hidden md:flex items-center space-x-2"></div>
          
          <div className="relative flex items-center space-x-3">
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
            {isAuthLoading ? (
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#1E1E1E] animate-pulse"></div>
            ) : user ? (
              <div 
                className="relative group/profile"
                onMouseEnter={() => setIsProfileMenuOpen(true)}
                onMouseLeave={() => setIsProfileMenuOpen(false)}
              >
                {/* BOLA DEL PERFIL DINÁMICA */}
                <button 
                  onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                  className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden flex items-center justify-center shadow-lg ring-2 ring-transparent hover:ring-white transition-all drop-shadow-md"
                >
                  {/* Fondo Gradiente */}
                  <div className={`absolute inset-0 bg-gradient-to-br ${AVATARS.find(a => a.id === avatarId)?.gradient || AVATARS[0].gradient} ${characterId !== 0 ? 'opacity-80' : 'opacity-100'}`} />
                  
                  {characterId !== 0 && characters.find(c => Number(c.id) === Number(characterId))?.img ? (
                    <Image 
                      src={characters.find(c => Number(c.id) === Number(characterId))!.img!} 
                      alt="Avatar" 
                      fill 
                      priority
                      className="object-contain drop-shadow-md z-10 pt-0.5 scale-[1.2]" 
                      sizes="48px" 
                    />
                  ) : (
                    <span className="text-white font-extrabold text-lg sm:text-xl z-10">
                      {userInitial}
                    </span>
                  )}
                </button>

                <div className={`absolute top-full right-0 mt-3 w-48 bg-[#0a0a0a] border border-gray-800 rounded-xl shadow-2xl overflow-hidden transition-all duration-300 z-[100] ${isProfileMenuOpen ? 'opacity-100 visible translate-y-0' : 'opacity-0 invisible -translate-y-2'}`}>
                  <div className="flex flex-col">
                    <button 
                      onClick={() => router.push('/profile')}
                      className="px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E1E1E] hover:text-[#BB86FC] text-left transition-colors w-full"
                    >
                      Perfil
                    </button>
                    <button 
                      onClick={() => router.push('/settings')}
                      className="px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E1E1E] hover:text-[#BB86FC] text-left transition-colors w-full"
                    >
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
              className="p-2 sm:p-3 bg-black/40 backdrop-blur-md rounded-full hover:bg-[#BB86FC] hover:text-black transition-colors w-10 sm:w-12 h-10 sm:h-12 flex items-center justify-center text-white border border-gray-700 lg:hidden"
            >
              <MenuIcon className="w-5 h-5 sm:w-[22px] sm:h-[22px]" />
            </button>
          </div>
        </header>
        {isLoadingItems ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
            <Loader2 className="animate-spin w-12 h-12 md:w-16 md:h-16 mb-4 text-[#BB86FC]" />
          </div>
        ) : error ? (
          <div className="flex-1 flex items-center justify-center text-red-500">{error}</div>
        ) : isSearchOpen && searchQuery.trim() !== "" ? (
          
          <div className="flex-1 overflow-y-auto custom-scrollbar-purple pb-20 pt-28 md:pt-32 px-6 md:px-12">
            <h1 className="text-2xl md:text-3xl font-bold mb-8 text-white tracking-tight flex items-center">
              <Search className="w-6 h-6 md:w-8 md:h-8 mr-3 text-[#BB86FC]" />
              Resultados para "{searchQuery}"
            </h1>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 2xl:grid-cols-8 gap-3 sm:gap-6 md:gap-8">
              {searchResults.length > 0 ? (
                searchResults.map((item) => {
                  const itemDate = item.created_at ? new Date(item.created_at) : new Date(0);
                  const isActuallyRecent = itemDate >= limitDate7DaysForGrids;
                  const showNewEpsBadge = !isActuallyRecent && item.hasNewEpisodes;

                  return (
                    <Link 
                      href={`/detail/${item.id}`} 
                      key={item.id} 
                      id={`lunix-item-${item.id}`}
                      onClick={() => sessionStorage.setItem("lunix_return_focus", item.id.toString())}
                      className="group rounded-2xl transition-all duration-500"
                    >
                      <div className="bg-[#1E1E1E] rounded-2xl overflow-hidden border border-transparent hover:border-[#BB86FC] hover:scale-105 transition-all duration-300 shadow-lg flex flex-col h-full">
                        <div className="relative aspect-[2/3] w-full bg-gray-800 shrink-0">
                          {isActuallyRecent ? (
                            <div className="absolute top-2 right-0 bg-[#BB86FC] text-black text-[9px] md:text-[10px] font-extrabold px-1.5 md:px-2 py-[2px] uppercase shadow-lg z-10 rounded-l-sm tracking-wider">
                              + Recién añadido
                            </div>
                          ) : showNewEpsBadge ? (
                            <div className="absolute top-2 right-0 bg-[#BB86FC] text-black text-[9px] md:text-[10px] font-extrabold px-1.5 md:px-2 py-[2px] uppercase shadow-lg z-10 rounded-l-sm tracking-wider">
                              + Nuevos episodios
                            </div>
                          ) : null}

                          {item.image ? (
                            <Image src={item.image} alt={item.title} fill className="object-cover" sizes="(max-width: 640px) 50vw, 25vw" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">Sin Imagen</div>
                          )}
                        </div>
                        <div className="p-3 flex-1 flex flex-col justify-center">
                          <h3 className="text-white text-sm md:text-base font-semibold truncate group-hover:text-[#BB86FC] transition-colors duration-200">
                            {item.title}
                          </h3>
                          <span className="text-gray-400 text-[10px] sm:text-xs mt-1 capitalize">{item.type === 'movie' ? 'Película' : item.type} • {item.year}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })
              ) : (
                <div className="col-span-full flex flex-col items-center justify-center py-20 text-gray-500">
                  <Search className="w-16 h-16 md:w-20 md:h-20 mb-4 text-gray-700" />
                  <h2 className="text-xl md:text-2xl font-bold">No encontramos coincidencias</h2>
                  <p className="text-sm md:text-base">Intenta buscar con otras palabras o géneros.</p>
                </div>
              )}
            </div>
          </div>

        ) : currentCatalogList.length > 0 ? (
          
          <div 
            ref={mainScrollRef}
            className="flex-1 overflow-y-auto custom-scrollbar-purple pb-20 pt-20 md:pt-0 scroll-smooth"
          >
            {selectedCategory !== "Mi Lista" ? (
              <>
                {heroItems.length > 0 && (
                  <div className="relative w-full h-[60vh] md:h-[70vh] min-h-[400px] mb-12 flex items-end">
                    {heroItems.map((hero, index) => {
                      const hasDirectVideo = hero.trailerUrl || hero.videoUrl;
                      
                      let firstEpisodeUrl;
                      if (hero.seasons) {
                        for (const season of hero.seasons) {
                          const validEp = season.episodes?.find((ep: any) => ep.videoUrl);
                          if (validEp) {
                            firstEpisodeUrl = validEp.videoUrl;
                            break;
                          }
                        }
                      }

                      const videoSource = hasDirectVideo || firstEpisodeUrl;
                      const startAtMinute10 = !hasDirectVideo && !!firstEpisodeUrl;
                      const isActive = index === heroIndex;

                      return (
                        <div 
                          key={hero.id} 
                          className={`absolute inset-0 transition-opacity duration-1000 ${isActive ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}
                        >
                          {videoSource ? (
                            <HeroVideo src={videoSource} isMuted={isHeroMuted} isActive={isActive} startAtMinute10={startAtMinute10} />
                          ) : (
                            <Image src={hero.image} alt={hero.title} fill className="object-cover object-top" priority sizes="100vw"/>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-r from-[#0F0F0F] via-[#0F0F0F]/40 to-transparent" />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0F0F0F] via-transparent to-transparent" />
                        </div>
                      );
                    })}

                    <div className="relative z-20 px-6 md:px-12 pb-12 w-full max-w-4xl">
                      {heroItems.map((hero, index) => {
                        const isSaved = myListIds.includes(hero.id);
                        
                        return (
                          <div 
                            key={hero.id} 
                            className={`transition-all duration-700 absolute bottom-12 left-6 md:left-12 right-6 ${index === heroIndex ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-10 pointer-events-none'}`}
                          >
                            <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-3 sm:mb-4">
                              {hero.rating && (
                                <span className="flex items-center px-2 sm:px-3 py-1 rounded-full border border-yellow-500/50 text-yellow-500 text-[10px] sm:text-xs font-bold tracking-wider bg-yellow-500/10 backdrop-blur-sm">
                                  <Star className="w-3 h-3 sm:w-4 sm:h-4 mr-1 fill-current" />
                                  {hero.rating}
                                </span>
                              )}
                              {translateGenres(hero.genres).slice(0,3).map((g, i) => (
                                <span key={i} className="px-2 sm:px-3 py-1 rounded-full border border-[#BB86FC]/50 text-[#BB86FC] text-[10px] sm:text-xs font-bold tracking-wider bg-[#BB86FC]/10 backdrop-blur-sm">
                                  {g}
                                </span>
                              ))}
                            </div>
                            
                            <div className="flex flex-row items-center gap-x-4 mb-3 sm:mb-4 max-w-full">
                              <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold text-white tracking-tight leading-tight drop-shadow-lg line-clamp-2 shrink">
                                {hero.title}
                              </h1>
                              
                              {hero.logo && (
                                <div className="relative h-12 sm:h-20 md:h-24 w-24 sm:w-36 md:w-48 drop-shadow-2xl shrink-0 hidden sm:block">
                                  <Image 
                                    src={hero.logo} 
                                    alt={`Logo de ${hero.title}`} 
                                    fill 
                                    className="object-contain object-left" 
                                    sizes="(max-width: 640px) 100px, 192px" 
                                  />
                                </div>
                              )}
                            </div>

                            <p className="text-gray-300 text-sm sm:text-lg md:text-xl line-clamp-2 sm:line-clamp-3 max-w-2xl mb-6 sm:mb-8 drop-shadow-md font-medium">
                              {hero.description}
                            </p>

                            <div className="flex items-center space-x-3 sm:space-x-4">
                              <button 
                                onClick={() => {
                                  sessionStorage.setItem("lunix_return_focus", hero.id.toString());
                                  router.push(`/detail/${hero.id}`);
                                }}
                                className="h-10 sm:h-14 px-5 sm:px-8 rounded-md bg-[#BB86FC] text-black font-extrabold text-sm sm:text-lg flex items-center hover:bg-white hover:scale-105 transition-all duration-300 shadow-[0_0_20px_rgba(187,134,252,0.4)]"
                              >
                                <PlayIcon className="w-5 h-5 sm:w-6 sm:h-6 mr-1.5 sm:mr-2 fill-current" />
                                Ver Ahora
                              </button>
                              <button 
                                onClick={() => toggleMyList(hero.id)}
                                className="h-10 sm:h-14 px-4 sm:px-6 rounded-md bg-[#252525]/80 backdrop-blur-md text-white font-bold text-sm sm:text-lg flex items-center border border-gray-600 hover:border-white hover:bg-[#333] transition-all"
                              >
                                {isSaved ? <Check className="w-5 h-5 sm:w-6 sm:h-6 mr-1.5 sm:mr-2 text-[#BB86FC]" /> : <Plus className="w-5 h-5 sm:w-6 sm:h-6 mr-1.5 sm:mr-2" />}
                                Mi Lista
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      <div className="absolute -bottom-2 left-6 md:left-12 flex space-x-2 z-30">
                        {heroItems.map((_, i) => (
                          <div key={i} className={`h-1 rounded-full transition-all duration-500 ${i === heroIndex ? 'w-6 sm:w-8 bg-[#BB86FC]' : 'w-1.5 sm:w-2 bg-gray-600'}`} />
                        ))}
                      </div>
                    </div>

                    <button 
                      onClick={() => setIsHeroMuted(!isHeroMuted)}
                      className="absolute bottom-10 right-6 md:right-12 z-30 p-2 sm:p-3 rounded-full bg-black/40 hover:bg-black/60 border border-gray-600 hover:border-white transition-colors text-white backdrop-blur-md w-10 sm:w-12 h-10 sm:h-12 flex items-center justify-center"
                    >
                      {isHeroMuted ? <VolumeX className="w-5 h-5 sm:w-6 sm:h-6" /> : <Volume2 className="w-5 h-5 sm:w-6 sm:h-6" />}
                    </button>
                  </div>
                )}

                {/* FILA 1: CONTINUAR VIENDO */}
                {selectedCategory === "Descubrir" && continueWatchingItems.length > 0 && (
                  <div className="mt-8 mb-4">
                    <CategoryRow title="Continuar Viendo" items={continueWatchingItems} isPriority={true} />
                  </div>
                )}

                {/* FILA 2: AGREGADO RECIENTEMENTE */}
                {recentlyAddedItems.length > 0 && (
                  <div className="mt-8 mb-4">
                    <CategoryRow 
                      title="Agregado Recientemente" 
                      items={recentlyAddedItems} 
                      isRecent={true}
                    />
                  </div>
                )}

                <div className="flex flex-col">
                  {/* GENEROS NORMALES */}
                  {TARGET_GENRES.map(genreKey => {
                    const itemsInGenre = currentCatalogList.filter(item => {
                      const usesOriginLogic = ["Descubrir", "Películas", "Series"].includes(selectedCategory);
                      if (usesOriginLogic && item.origin) return false;
                      
                      if (!item.genres || item.genres.length === 0) return false;
                      
                      const firstValidGenre = item.genres.find(g => {
                        if (selectedCategory === "Anime" && g === "Anime") return false;
                        return TARGET_GENRES.includes(g);
                      });

                      return firstValidGenre === genreKey;
                    });
                    
                    if (itemsInGenre.length === 0) return null; 
                    const translatedGenre = DICTIONARY[genreKey] || genreKey;
                    return <CategoryRow key={genreKey} title={translatedGenre} items={itemsInGenre} isPriority={genreKey === TARGET_GENRES[0]} />;
                  })}

                  {/* FILAS DE ORÍGENES */}
                  {["Descubrir", "Películas", "Series"].includes(selectedCategory) && TARGET_ORIGINS.map(originKey => {
                    const itemsInOrigin = currentCatalogList.filter(item => item.origin === originKey);
                    if (itemsInOrigin.length === 0) return null;
                    return <CategoryRow key={`origin-${originKey}`} title={originKey} items={itemsInOrigin} />;
                  })}
                </div>
              </>
            ) : (
              <div className="px-6 md:px-12 pt-12 md:pt-32">
                <h1 className="text-3xl md:text-4xl font-bold mb-8 md:mb-10 text-white tracking-tight flex items-center">
                  <Bookmark className="w-7 h-7 sm:w-9 sm:h-9 mr-3 md:mr-4 text-[#BB86FC]" />
                  Mi Lista
                </h1>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 2xl:grid-cols-8 gap-3 sm:gap-6 md:gap-8">
                  {currentCatalogList.map((item) => {
                    const itemDate = item.created_at ? new Date(item.created_at) : new Date(0);
                    const isActuallyRecent = itemDate >= limitDate7DaysForGrids;
                    const showNewEpsBadge = !isActuallyRecent && item.hasNewEpisodes;

                    return (
                      <Link 
                        href={`/detail/${item.id}`} 
                        key={item.id} 
                        id={`lunix-item-${item.id}`}
                        onClick={() => sessionStorage.setItem("lunix_return_focus", item.id.toString())}
                        className="group rounded-2xl transition-all duration-500"
                      >
                        <div className="bg-[#1E1E1E] rounded-2xl overflow-hidden border border-transparent hover:border-[#BB86FC] hover:scale-105 transition-all duration-300 shadow-lg flex flex-col h-full">
                          <div className="relative aspect-[2/3] w-full bg-gray-800 shrink-0">
                            {isActuallyRecent ? (
                              <div className="absolute top-2 right-0 bg-[#BB86FC] text-black text-[9px] md:text-[10px] font-extrabold px-1.5 md:px-2 py-[2px] uppercase shadow-lg z-10 rounded-l-sm tracking-wider">
                                + Recién añadido
                              </div>
                            ) : showNewEpsBadge ? (
                              <div className="absolute top-2 right-0 bg-[#BB86FC] text-black text-[9px] md:text-[10px] font-extrabold px-1.5 md:px-2 py-[2px] uppercase shadow-lg z-10 rounded-l-sm tracking-wider">
                                + Nuevos episodios
                              </div>
                            ) : null}
                            
                            {item.image ? (
                              <Image src={item.image} alt={item.title} fill className="object-cover" sizes="(max-width: 640px) 50vw, 25vw" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">Sin Imagen</div>
                            )}
                          </div>
                          <div className="p-3 flex-1 flex flex-col justify-center">
                            <h3 className="text-white text-sm md:text-base font-semibold truncate group-hover:text-[#BB86FC] transition-colors duration-200">
                              {item.title}
                            </h3>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
            
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
            <Compass className="w-16 h-16 md:w-20 md:h-20 mb-4 text-gray-700" />
            <h2 className="text-2xl font-bold">No hay contenido</h2>
            <p>Aún no tenemos contenido en esta sección.</p>
          </div>
        )}
      </main>
    </div>
  );
}