"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { 
  Film, Tv, Play, Users, AlertTriangle, 
  TrendingUp, Activity, Loader2, Link2Off, CalendarPlus, Bookmark, Eye
} from "lucide-react";
import { 
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer 
} from "recharts";

// Utilidad para limpiar URLs y poder compararlas con el progreso del usuario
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

  useEffect(() => {
    async function fetchDashboardData() {
      setIsLoading(true);
      try {
        // Añadimos videoUrl y seasons para poder rastrear qué vio el usuario
        const { data: catalogData } = await supabase
          .from('catalog')
          .select('id, title, type, is_active, created_at, videoUrl, seasons');
        
        const { data: uData } = await supabase
          .from('user_data')
          .select('*');

        setCatalog(catalogData || []);
        setUsersData(uData || []);
      } catch (error) {
        console.error("Error cargando dashboard:", error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchDashboardData();
  }, [supabase]);

  // MOTOR DE CÁLCULO DE MÉTRICAS Y GRÁFICAS
  const metrics = useMemo(() => {
    if (!catalog.length) return null;

    let movies = 0;
    let series = 0;
    let animes = 0;
    let inactive = 0;
    let addedThisWeek = 0;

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

    // Calcular Top 5 Más Guardados
    const savedCounts: Record<number, number> = {};
    // Calcular Top 5 Más Vistos
    const watchedCounts: Record<number, number> = {};

    usersData.forEach(user => {
      // Conteo de Guardados
      if (user.my_list && Array.isArray(user.my_list)) {
        user.my_list.forEach((id: number) => {
          savedCounts[id] = (savedCounts[id] || 0) + 1;
        });
      }

      // Conteo de Vistos (Cruzando el diccionario progress con el catálogo)
      if (user.progress) {
        Object.keys(user.progress).forEach(url => {
          const matchedItem = catalog.find(c => {
            if (c.type === 'movie' || c.type === 'pelicula') {
              return c.videoUrl === url || processVideoUrl(c.videoUrl) === url;
            } else if (c.seasons) {
              return c.seasons.some((s: any) => 
                s.episodes?.some((ep: any) => ep.videoUrl === url || processVideoUrl(ep.videoUrl) === url)
              );
            }
            return false;
          });

          if (matchedItem) {
            watchedCounts[matchedItem.id] = (watchedCounts[matchedItem.id] || 0) + 1;
          }
        });
      }
    });

    const topSaved = Object.entries(savedCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([idStr, count]) => {
        const item = catalog.find(c => c.id.toString() === idStr);
        return { title: item ? item.title : `ID Desconocido`, count };
      });

    const topWatched = Object.entries(watchedCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([idStr, vistas]) => {
        const item = catalog.find(c => c.id.toString() === idStr);
        return { 
          name: item ? (item.title.length > 15 ? item.title.substring(0,15)+"..." : item.title) : `Desconocido`, 
          vistas 
        };
      });

    // Datos para la gráfica de Pastel
    const distributionData = [
      { name: 'Películas', value: movies, color: '#BB86FC' },
      { name: 'Series', value: series, color: '#03DAC6' },
      { name: 'Anime', value: animes, color: '#CF6679' }
    ];

    return {
      movies, series, animes, totalUsers: usersData.length,
      inactive, addedThisWeek, topSaved, topWatched, distributionData
    };
  }, [catalog, usersData]);

  if (isLoading || !metrics) {
    return (
      <div className="flex h-[50vh] w-full items-center justify-center text-[#BB86FC]">
        <Loader2 className="animate-spin w-12 h-12" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 w-full max-w-7xl mx-auto text-white font-sans overflow-y-auto h-full custom-scrollbar-purple">
      <h1 className="text-3xl font-extrabold mb-8 flex items-center tracking-tight">
        <Activity className="w-8 h-8 mr-3 text-[#BB86FC]" />
        Panel General de Lunix
      </h1>

      {/* --- SECCIÓN 1: KPIs PRINCIPALES --- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-[#1E1E1E] p-6 rounded-xl border border-gray-800 flex items-center justify-between shadow-lg">
          <div>
            <p className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-1">Películas</p>
            <p className="text-4xl font-extrabold text-white">{metrics.movies}</p>
          </div>
          <div className="p-3 bg-black/30 rounded-full"><Film className="w-8 h-8 text-[#BB86FC]" /></div>
        </div>

        <div className="bg-[#1E1E1E] p-6 rounded-xl border border-gray-800 flex items-center justify-between shadow-lg">
          <div>
            <p className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-1">Series</p>
            <p className="text-4xl font-extrabold text-white">{metrics.series}</p>
          </div>
          <div className="p-3 bg-black/30 rounded-full"><Tv className="w-8 h-8 text-[#03DAC6]" /></div>
        </div>

        <div className="bg-[#1E1E1E] p-6 rounded-xl border border-gray-800 flex items-center justify-between shadow-lg">
          <div>
            <p className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-1">Anime</p>
            <p className="text-4xl font-extrabold text-white">{metrics.animes}</p>
          </div>
          <div className="p-3 bg-black/30 rounded-full"><Play className="w-8 h-8 text-[#CF6679]" /></div>
        </div>

        <div className="bg-[#1E1E1E] p-6 rounded-xl border border-gray-800 flex items-center justify-between shadow-lg">
          <div>
            <p className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-1">Usuarios</p>
            <p className="text-4xl font-extrabold text-white">{metrics.totalUsers}</p>
          </div>
          <div className="p-3 bg-black/30 rounded-full"><Users className="w-8 h-8 text-blue-400" /></div>
        </div>
      </div>

      {/* --- SECCIÓN 2: GRÁFICAS --- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        
        {/* Gráfica 1: Distribución (Donut) */}
        <div className="bg-[#1E1E1E] p-6 rounded-xl border border-gray-800 shadow-lg col-span-1">
          <h2 className="text-lg font-bold mb-4 text-center text-gray-300">Distribución del Catálogo</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.distributionData}
                  cx="50%" cy="50%"
                  innerRadius={60} outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {metrics.distributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#151515', borderColor: '#333', borderRadius: '8px', color: '#fff' }}
                  itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center space-x-4 mt-2">
            {metrics.distributionData.map(item => (
              <div key={item.name} className="flex items-center text-xs text-gray-400 font-bold">
                <span className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: item.color }}></span>
                {item.name}
              </div>
            ))}
          </div>
        </div>

        {/* Gráfica 2: Top 5 Más Vistos (Barras) */}
        <div className="bg-[#1E1E1E] p-6 rounded-xl border border-gray-800 shadow-lg col-span-1 lg:col-span-2">
          <h2 className="text-lg font-bold mb-4 flex items-center text-gray-300">
            <Eye className="w-5 h-5 mr-2 text-[#03DAC6]" />
            Top 5 Contenido Más Visto (Reproducciones)
          </h2>
          <div className="h-64 w-full">
            {metrics.topWatched.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.topWatched} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: '#d1d5db', fontSize: 12, fontWeight: 'bold' }} />
                  <Tooltip 
                    cursor={{ fill: '#252525' }}
                    contentStyle={{ backgroundColor: '#151515', borderColor: '#333', borderRadius: '8px', color: '#fff' }}
                  />
                  <Bar dataKey="vistas" fill="#03DAC6" radius={[0, 4, 4, 0]} barSize={25} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-600 font-bold">Sin datos de reproducciones</div>
            )}
          </div>
        </div>

      </div>

      {/* --- SECCIÓN 3: LISTAS DE DETALLES --- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
        
        {/* Salud del Catálogo */}
        <div className="bg-[#1E1E1E] rounded-xl border border-gray-800 shadow-lg overflow-hidden">
          <div className="p-5 border-b border-gray-800 bg-[#151515]">
            <h2 className="text-xl font-bold flex items-center">
              <AlertTriangle className="w-5 h-5 mr-2 text-yellow-500" />
              Salud del Catálogo
            </h2>
          </div>
          <div className="p-6">
            <ul className="space-y-4">
              <li className="flex justify-between items-center text-gray-300">
                <div className="flex items-center">
                  <Film className="w-4 h-4 mr-3 text-gray-500" />
                  <span className="font-medium">Títulos Inactivos (Ocultos)</span>
                </div>
                <span className="bg-gray-800 px-3 py-1 rounded-full text-sm font-bold border border-gray-700">
                  {metrics.inactive}
                </span>
              </li>
              
              <li className="flex justify-between items-center text-gray-300">
                <div className="flex items-center">
                  <Link2Off className="w-4 h-4 mr-3 text-red-500" />
                  <span className="font-medium">Enlaces Caídos (Checker)</span>
                </div>
                <span className="bg-red-900/30 text-red-400 px-3 py-1 rounded-full text-sm font-bold border border-red-900/50">
                  Revisar módulo
                </span>
              </li>

              <li className="flex justify-between items-center text-gray-300 pt-2 border-t border-gray-800/50">
                <div className="flex items-center">
                  <CalendarPlus className="w-4 h-4 mr-3 text-[#BB86FC]" />
                  <span className="font-medium">Agregados últimos 7 días</span>
                </div>
                <span className="bg-[#BB86FC]/10 text-[#BB86FC] px-3 py-1 rounded-full text-sm font-bold border border-[#BB86FC]/30">
                  +{metrics.addedThisWeek}
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Top 5 Guardados (Lista) */}
        <div className="bg-[#1E1E1E] rounded-xl border border-gray-800 shadow-lg overflow-hidden">
          <div className="p-5 border-b border-gray-800 bg-[#151515]">
            <h2 className="text-xl font-bold flex items-center">
              <TrendingUp className="w-5 h-5 mr-2 text-[#BB86FC]" />
              Top 5 Más Guardados (Mi Lista)
            </h2>
          </div>
          <div className="p-6">
            {metrics.topSaved.length > 0 ? (
              <ul className="space-y-4">
                {metrics.topSaved.map((item, index) => (
                  <li key={index} className="flex justify-between items-center">
                    <div className="flex items-center overflow-hidden pr-4">
                      <span className="text-gray-500 font-bold w-6">{index + 1}.</span>
                      <span className="text-gray-200 font-medium truncate">{item.title}</span>
                    </div>
                    <span className="text-xs font-bold text-[#BB86FC] bg-[#BB86FC]/10 px-2 py-1 rounded shrink-0 border border-[#BB86FC]/20">
                      {item.count} usuarios
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 text-gray-500">
                <Bookmark className="w-10 h-10 mb-2 opacity-50" />
                <p className="text-sm">Aún no hay datos suficientes.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}