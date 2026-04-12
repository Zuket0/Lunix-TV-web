"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { 
  Film, Tv, Play, Users, AlertTriangle, 
  TrendingUp, Activity, Loader2, Link2Off, CalendarPlus, Bookmark, Eye, Clock
} from "lucide-react";
import { 
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer 
} from "recharts";

interface CheckerLinkItem {
  title: string;
  url: string;
  type: string;
  status: number | string | null;
}

const STORAGE_KEY = "lunix_last_checker_result";

const processVideoUrl = (url?: string) => {
  if (!url) return "";
  if (url.includes("dropbox.com")) {
    return url.replace("www.dropbox.com", "dl.dropboxusercontent.com")
              .replace("dropbox.com", "dl.dropboxusercontent.com")
              .replace("dl=0", "raw=1");
  }
  return url;
};

export default function DashboardView() {
  const [supabase] = useState(() => createClient());
  const [isLoading, setIsLoading] = useState(true);

  const [catalog, setCatalog] = useState<any[]>([]);
  const [usersData, setUsersData] = useState<any[]>([]);
  const [allEpisodes, setAllEpisodes] = useState<any[]>([]);
  const [checkerStats, setCheckerStats] = useState({ broken: 0, timeout: 0 });

  useEffect(() => {
    async function fetchDashboardData() {
      setIsLoading(true);
      try {
        // Traer catalogo
        const { data: catalogData } = await supabase
          .from('catalog')
          .select('id, title, type, is_active, created_at, videoUrl, seasons');
        
        // Traer usuarios
        const { data: uData } = await supabase
          .from('user_data')
          .select('*');

        // Traer episodios
        const { data: episodesData } = await supabase
          .from('episodes')
          .select('catalog_id, video_url');

        // Traer checker de LocalStorage
        const savedResult = localStorage.getItem(STORAGE_KEY);
        let brokenCount = 0;
        let timeoutCount = 0;

        if (savedResult) {
          try {
            const parsedSaved: CheckerLinkItem[] = JSON.parse(savedResult);
            parsedSaved.forEach(link => {
              if (link.status === 404 || link.status === 410) brokenCount++;
              else if (link.status === 500 || link.status === 503 || link.status === 'TIMEOUT') timeoutCount++;
            });
          } catch (e) { console.error(e); }
        }

        setCatalog(catalogData || []);
        setUsersData(uData || []);
        setAllEpisodes(episodesData || []);
        setCheckerStats({ broken: brokenCount, timeout: timeoutCount });

      } catch (error) {
        console.error("Error cargando dashboard:", error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchDashboardData();
  }, [supabase]);

  const metrics = useMemo(() => {
    if (!catalog.length) return null;

    let movies = 0, series = 0, animes = 0, inactive = 0, addedThisWeek = 0;
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    catalog.forEach(item => {
      const t = item.type?.toLowerCase().trim();
      if (t === 'movie' || t === 'pelicula') movies++;
      else if (t === 'serie' || t === 'tvshow') series++;
      else if (t === 'anime' || t === 'animacion') animes++;
      if (item.is_active === false) inactive++;
      if (item.created_at && new Date(item.created_at) >= oneWeekAgo) addedThisWeek++;
    });

    const savedCounts: Record<number, number> = {};
    const watchedCounts: Record<number, number> = {};

    usersData.forEach(user => {
      // Conteo de Guardados
      if (user.my_list && Array.isArray(user.my_list)) {
        user.my_list.forEach((id: number) => {
          savedCounts[id] = (savedCounts[id] || 0) + 1;
        });
      }

      // --- LOGICA DE REPRODUCCIONES ---
      if (user.progress) {
        const itemsWatchedByThisUser = new Set<number>();

        Object.entries(user.progress).forEach(([url, progressData]: [string, any]) => {
          // Solo contar si ha visto más de 10 segundos
          if (progressData.currentTime < 10) return;

          // Es una pelicula
          const movieMatch = catalog.find(c => 
            (c.type === 'movie' || c.type === 'pelicula') && 
            (c.videoUrl === url || processVideoUrl(c.videoUrl) === url)
          );

          if (movieMatch) {
            itemsWatchedByThisUser.add(movieMatch.id);
          } else {
            // Es un episodio de la tabla episodes
            const episodeMatch = allEpisodes.find(ep => 
              ep.video_url === url || processVideoUrl(ep.video_url) === url
            );

            if (episodeMatch) {
              itemsWatchedByThisUser.add(episodeMatch.catalog_id);
            } else {
              // Es un episodio del JSON viejo
              const legacyMatch = catalog.find(c => 
                c.seasons?.some((s: any) => 
                  s.episodes?.some((ep: any) => ep.videoUrl === url || processVideoUrl(ep.videoUrl) === url)
                )
              );
              if (legacyMatch) itemsWatchedByThisUser.add(legacyMatch.id);
            }
          }
        });

        // Sumar los items vistos
        itemsWatchedByThisUser.forEach(id => {
          watchedCounts[id] = (watchedCounts[id] || 0) + 1;
        });
      }
    });

    const topSaved = Object.entries(savedCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([idStr, count]) => {
        const item = catalog.find(c => c.id.toString() === idStr);
        return { title: item ? item.title : `ID: ${idStr}`, count };
      });

    const topWatched = Object.entries(watchedCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([idStr, vistas]) => {
        const item = catalog.find(c => c.id.toString() === idStr);
        return { 
          name: item ? (item.title.length > 20 ? item.title.substring(0,20)+"..." : item.title) : `Desconocido`, 
          vistas 
        };
      });

    const distributionData = [
      { name: 'Películas', value: movies, color: '#BB86FC' },
      { name: 'Series', value: series, color: '#03DAC6' },
      { name: 'Anime', value: animes, color: '#CF6679' }
    ];

    return {
      movies, series, animes, totalUsers: usersData.length,
      inactive, addedThisWeek, topSaved, topWatched, distributionData
    };
  }, [catalog, usersData, allEpisodes]);

  if (isLoading || !metrics) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[#BB86FC]">
        <Loader2 className="animate-spin w-12 h-12" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 w-full h-full text-white font-sans overflow-y-auto custom-scrollbar-purple flex flex-col">
      
      <h1 className="text-2xl md:text-3xl font-extrabold mb-6 md:mb-8 flex items-center tracking-tight shrink-0">
        <Activity className="w-8 h-8 mr-3 text-[#BB86FC]" />
        Panel General de Lunix
      </h1>

      {/* --- SECCIÓN 1: KPIs --- */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-6 md:mb-8 shrink-0">
        <div className="bg-[#1E1E1E] p-5 rounded-xl border border-gray-800 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">Películas</p>
            <p className="text-3xl font-extrabold text-white">{metrics.movies}</p>
          </div>
          <div className="p-3 bg-black/30 rounded-full"><Film className="w-6 h-6 text-[#BB86FC]" /></div>
        </div>
        <div className="bg-[#1E1E1E] p-5 rounded-xl border border-gray-800 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">Series</p>
            <p className="text-3xl font-extrabold text-white">{metrics.series}</p>
          </div>
          <div className="p-3 bg-black/30 rounded-full"><Tv className="w-6 h-6 text-[#03DAC6]" /></div>
        </div>
        <div className="bg-[#1E1E1E] p-5 rounded-xl border border-gray-800 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">Anime</p>
            <p className="text-3xl font-extrabold text-white">{metrics.animes}</p>
          </div>
          <div className="p-3 bg-black/30 rounded-full"><Play className="w-6 h-6 text-[#CF6679]" /></div>
        </div>
        <div className="bg-[#1E1E1E] p-5 rounded-xl border border-gray-800 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">Usuarios</p>
            <p className="text-3xl font-extrabold text-white">{metrics.totalUsers}</p>
          </div>
          <div className="p-3 bg-black/30 rounded-full"><Users className="w-6 h-6 text-blue-400" /></div>
        </div>
      </div>

      {/* --- SECCIÓN 2: GRÁFICAS --- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 mb-6 md:mb-8 shrink-0">
        <div className="bg-[#1E1E1E] p-5 rounded-xl border border-gray-800 shadow-sm col-span-1 flex flex-col h-[320px]">
          <h2 className="text-base font-bold mb-4 text-center text-gray-300">Distribución del Catálogo</h2>
          <div className="w-full flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={metrics.distributionData} cx="50%" cy="50%" innerRadius={60} outerRadius={85} paddingAngle={5} dataKey="value" stroke="none">
                  {metrics.distributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#151515', borderColor: '#333', borderRadius: '8px', color: '#fff', fontSize: '12px' }} itemStyle={{ color: '#fff', fontWeight: 'bold' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center space-x-4 mt-2 shrink-0">
            {metrics.distributionData.map(item => (
              <div key={item.name} className="flex items-center text-xs text-gray-400 font-bold">
                <span className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: item.color }}></span>
                {item.name}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#1E1E1E] p-5 rounded-xl border border-gray-800 shadow-sm col-span-1 lg:col-span-2 flex flex-col h-[320px]">
          <h2 className="text-base font-bold mb-4 flex items-center text-gray-300">
            <Eye className="w-4 h-4 mr-2 text-[#03DAC6]" />
            Top 5 Más Visto (Por Título)
          </h2>
          <div className="w-full flex-1 min-h-0">
            {metrics.topWatched.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.topWatched} layout="vertical" margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: '#d1d5db', fontSize: 12, fontWeight: 'bold' }} width={140} />
                  <Tooltip cursor={{ fill: '#252525' }} contentStyle={{ backgroundColor: '#151515', borderColor: '#333', borderRadius: '8px', color: '#fff', fontSize: '13px' }} />
                  <Bar dataKey="vistas" fill="#03DAC6" radius={[0, 4, 4, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-600 font-bold text-sm">Sin datos suficientes</div>
            )}
          </div>
        </div>
      </div>

      {/* --- SECCIÓN 3: LISTAS --- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 pb-8">
        <div className="bg-[#1E1E1E] rounded-xl border border-gray-800 shadow-sm overflow-hidden h-fit">
          <div className="p-4 border-b border-gray-800 bg-[#151515]"><h2 className="text-base font-bold text-gray-300 flex items-center"><AlertTriangle className="w-4 h-4 mr-2 text-yellow-500" />Salud del Catálogo</h2></div>
          <div className="p-5">
            <ul className="space-y-4">
              <li className="flex justify-between items-center text-gray-300 text-sm"><div className="flex items-center"><Film className="w-4 h-4 mr-3 text-gray-500" /><span className="font-medium">Ocultos</span></div><span className="bg-gray-800 px-3 py-1 rounded-full text-xs font-bold border border-gray-700">{metrics.inactive}</span></li>
              <li className="flex justify-between items-center text-gray-300 text-sm"><div className="flex items-center"><Link2Off className="w-4 h-4 mr-3 text-red-500" /><span className="font-medium">Enlaces Caídos</span></div><span className={`px-3 py-1 rounded-full text-xs font-bold border ${checkerStats.broken > 0 ? 'bg-red-900/30 text-red-400 border-red-900/50' : 'bg-green-900/30 text-green-400 border-green-900/50'}`}>{checkerStats.broken}</span></li>
              <li className="flex justify-between items-center text-gray-300 text-sm"><div className="flex items-center"><Clock className="w-4 h-4 mr-3 text-yellow-500" /><span className="font-medium">Timeouts</span></div><span className={`px-3 py-1 rounded-full text-xs font-bold border ${checkerStats.timeout > 0 ? 'bg-yellow-900/30 text-yellow-400 border-yellow-900/50' : 'bg-green-900/30 text-green-400 border-green-900/50'}`}>{checkerStats.timeout}</span></li>
              <li className="flex justify-between items-center text-gray-300 pt-3 border-t border-gray-800/50 text-sm"><div className="flex items-center"><CalendarPlus className="w-4 h-4 mr-3 text-[#BB86FC]" /><span className="font-medium">Nuevos (7 días)</span></div><span className="bg-[#BB86FC]/10 text-[#BB86FC] px-3 py-1 rounded-full text-xs font-bold border border-[#BB86FC]/30">+{metrics.addedThisWeek}</span></li>
            </ul>
          </div>
        </div>

        <div className="bg-[#1E1E1E] rounded-xl border border-gray-800 shadow-sm overflow-hidden h-fit">
          <div className="p-4 border-b border-gray-800 bg-[#151515]"><h2 className="text-base font-bold text-gray-300 flex items-center"><TrendingUp className="w-4 h-4 mr-2 text-[#BB86FC]" />Top 5 Más Guardados</h2></div>
          <div className="p-5">
            {metrics.topSaved.length > 0 ? (
              <ul className="space-y-4">
                {metrics.topSaved.map((item, index) => (
                  <li key={index} className="flex justify-between items-center text-sm"><div className="flex items-center overflow-hidden pr-4"><span className="text-gray-500 font-bold w-6">{index + 1}.</span><span className="text-gray-200 font-medium truncate">{item.title}</span></div><span className="text-xs font-bold text-[#BB86FC] bg-[#BB86FC]/10 px-2 py-1 rounded shrink-0 border border-[#BB86FC]/20">{item.count} users</span></li>
                ))}
              </ul>
            ) : (<div className="flex flex-col items-center justify-center py-6 text-gray-500"><Bookmark className="w-8 h-8 mb-2 opacity-50" /><p className="text-sm mt-2">Sin datos.</p></div>)}
          </div>
        </div>
      </div>
    </div>
  );
}