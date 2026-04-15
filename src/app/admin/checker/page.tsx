"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { checkVideoUrl } from "./actions";
import { Play, Check, X, AlertTriangle, Loader2, Clock3, Trash2, RefreshCw, ExternalLink } from "lucide-react";

// Interfaz actualizada con IDs para el ordenamiento
interface LinkItem {
  catalogId: number;
  seasonNum: number;
  episodeNum: number;
  title: string;
  url: string;
  type: string;
  status: number | string | null;
}

const STORAGE_KEY = "lunix_last_checker_result";
const STORAGE_KEY_DATE = "lunix_last_checker_date";

export default function AdminCheckerScreen() {
  const [supabase] = useState(() => createClient());
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lastScanDate, setLastScanDate] = useState<string | null>(null);

  // CARGAR DATOS Y FECHA
  useEffect(() => {
    async function loadInitialData() {
      // Cargar la fecha del último análisis completo
      const savedDate = localStorage.getItem(STORAGE_KEY_DATE);
      if (savedDate) setLastScanDate(savedDate);

      // Datos más recientes a Supabase
      const { data: catalogData, error: catalogError } = await supabase.from('catalog').select('*');
      const { data: episodesData, error: episodesError } = await supabase.from('episodes').select('*');
      
      if (catalogError || !catalogData) return;

      const extractedLinks: LinkItem[] = [];

      // RASTREO VIEJO (Películas y JSON)
      catalogData.forEach((item: any) => {
        // Ignorar películas/series desactivadas
        if (item.is_active === false) return;

        if ((item.type === 'movie' || item.type === 'pelicula') && item.videoUrl) {
          extractedLinks.push({ 
            catalogId: item.id, seasonNum: 0, episodeNum: 0, 
            title: item.title, url: item.videoUrl, type: 'Película', status: null 
          });
        } else if (item.seasons) {
          item.seasons.forEach((season: any, sIdx: number) => {
            const sNum = season.season_number || sIdx + 1;
            season.episodes.forEach((ep: any, eIdx: number) => {
              if (ep.videoUrl) {
                extractedLinks.push({ 
                  catalogId: item.id, seasonNum: sNum, episodeNum: eIdx + 1,
                  title: `${item.title} - ${season.name || 'T' + sNum} - Ep ${eIdx + 1}`, 
                  url: ep.videoUrl, 
                  type: 'Episodio (JSON)', 
                  status: null 
                });
              }
            });
          });
        }
      });

      // RASTREO NUEVO (Tabla Episodes)
      if (episodesData) {
        episodesData.forEach((ep: any) => {
          if (ep.video_url) {
            const series = catalogData.find((c: any) => c.id === ep.catalog_id);
            
            // Ignorar serie desactivada o no existe
            if (!series || series.is_active === false) return;
            
            const seriesTitle = series.title;
            
            extractedLinks.push({
              catalogId: ep.catalog_id, seasonNum: ep.season_number, episodeNum: ep.episode_number,
              title: `${seriesTitle} - T${ep.season_number} - Ep ${ep.episode_number} (${ep.title})`,
              url: ep.video_url,
              type: 'Episodio (Tabla)',
              status: null
            });
          }
        });
      }

      // ORDENAMIENTO ASCENDENTE
      extractedLinks.sort((a, b) => {
        if (a.catalogId !== b.catalogId) return a.catalogId - b.catalogId;
        if (a.seasonNum !== b.seasonNum) return a.seasonNum - b.seasonNum;
        return a.episodeNum - b.episodeNum;
      });

      // FUSION CON LA MEMORIA LOCAL
      const savedResult = localStorage.getItem(STORAGE_KEY);
      if (savedResult) {
        const parsedSaved: LinkItem[] = JSON.parse(savedResult);
        const mergedLinks = extractedLinks.map(freshLink => {
          const found = parsedSaved.find(saved => saved.url === freshLink.url);
          if (found && found.status !== null) {
            return { ...freshLink, status: found.status };
          }
          return freshLink;
        });
        setLinks(mergedLinks);
      } else {
        setLinks(extractedLinks);
      }
    }
    loadInitialData();
  }, [supabase]);

  useEffect(() => {
    if (links.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
    }
  }, [links]);

  // ESCANEO COMPLETO
  useEffect(() => {
    async function processNext() {
      if (!isScanning) return;
      
      if (currentIndex >= links.length) {
        setIsScanning(false);
        
        // Guardar la fecha
        const now = new Date();
        const formattedDate = `${now.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: '2-digit' })} a las ${now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
        
        setLastScanDate(formattedDate);
        localStorage.setItem(STORAGE_KEY_DATE, formattedDate);
        return;
      }

      const currentLink = links[currentIndex];
      const resultStatus = await checkVideoUrl(currentLink.url);

      setLinks(prev => {
        const newLinks = [...prev];
        newLinks[currentIndex].status = resultStatus;
        return newLinks;
      });
      setCurrentIndex(prev => prev + 1);
    }
    processNext();
  }, [isScanning, currentIndex, links]);

  const startScan = () => {
    if (links.length === 0) return;
    setCurrentIndex(0);
    setLinks(prev => prev.map(l => ({ ...l, status: null })));
    setIsScanning(true);
  };

  // --- ESCANEO INDIVIDUAL ---
  const scanSingleLink = async (index: number) => {
    if (isScanning) return; 

    // Poner estado de "CARGANDO"
    setLinks(prev => {
      const newLinks = [...prev];
      newLinks[index].status = 'SCANNING';
      return newLinks;
    });

    // Analizar solo ese link
    const resultStatus = await checkVideoUrl(links[index].url);

    // Actualizar su estado final
    setLinks(prev => {
      const newLinks = [...prev];
      newLinks[index].status = resultStatus;
      return newLinks;
    });
  };

  const clearHistory = () => {
    if (confirm("¿Seguro que quieres borrar el historial de análisis? Esto reseteará la lista.")) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY_DATE);
      window.location.reload();
    }
  };

  const getStatusUI = (status: number | string | null) => {
    if (status === 'SCANNING') return <div className="flex items-center text-[#BB86FC]"><Loader2 className="w-4 h-4 mr-1 animate-spin"/> Analizando...</div>;
    if (status === null) return <span className="text-gray-500 font-medium">- Pendiente -</span>;
    if (status === 200 || status === 302) return <div className="flex items-center text-green-500"><Check className="w-5 h-5 mr-1"/> OK</div>;
    if (status === 404 || status === 410 || status === 403) return <div className="flex items-center text-red-500"><X className="w-5 h-5 mr-1"/> Borrado</div>;
    if (status === 500 || status === 503) return <div className="flex items-center text-yellow-500"><AlertTriangle className="w-5 h-5 mr-1"/> Saturado</div>;
    if (status === 'TIMEOUT') return <div className="flex items-center text-orange-500"><Clock3 className="w-5 h-5 mr-1"/> No responde</div>;
    return <div className="flex items-center text-gray-400"><AlertTriangle className="w-5 h-5 mr-1"/> {status}</div>;
  };

  return (
    <div className="flex flex-col h-full p-4 md:p-8 overflow-hidden">
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 border-b border-gray-800 pb-4 md:pb-6 shrink-0 gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#BB86FC] tracking-tight">Radar de Enlaces</h1>
          <div className="flex items-center mt-1 md:mt-2 text-sm md:text-base">
            <p className="text-gray-400">Resultados en caché.</p>
            {lastScanDate && (
              <>
                <span className="mx-2 text-gray-600">|</span>
                <p className="text-gray-300 font-medium">Último análisis: <span className="text-[#BB86FC] font-bold">{lastScanDate}</span></p>
              </>
            )}
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          <button 
            onClick={clearHistory}
            className="p-3 rounded-md bg-gray-800 text-gray-400 hover:text-red-500 transition-colors"
            title="Borrar memoria"
          >
            <Trash2 className="w-5 h-5" />
          </button>
          
          <button 
            onClick={isScanning ? () => setIsScanning(false) : startScan}
            className={`flex-1 md:flex-none flex justify-center items-center px-4 py-3 md:px-6 rounded-md font-bold transition-all text-sm md:text-base ${isScanning ? 'bg-red-500/20 text-red-500 hover:bg-red-500/30' : 'bg-[#BB86FC] text-black hover:scale-105'}`}
          >
            {isScanning ? (
              <><Loader2 className="w-4 h-4 md:w-5 md:h-5 mr-2 animate-spin" /> Detener</>
            ) : (
              <><Play className="w-4 h-4 md:w-5 md:h-5 mr-2 fill-current" /> Iniciar Escaneo</>
            )}
          </button>
        </div>
      </div>

      {/* Tarjetas de estadísticas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6 shrink-0">
        <div className="bg-[#151515] p-3 md:p-4 rounded-xl border border-gray-800">
          <div className="text-gray-400 text-xs md:text-sm">Analizados</div>
          <div className="text-xl md:text-2xl font-bold mt-1">{links.filter(l => l.status !== null && l.status !== 'SCANNING').length} / {links.length}</div>
        </div>
        <div className="bg-[#151515] p-3 md:p-4 rounded-xl border border-green-900/30">
          <div className="text-green-500 text-xs md:text-sm">Operativos</div>
          <div className="text-xl md:text-2xl font-bold mt-1 text-green-500">{links.filter(l => l.status === 200 || l.status === 302).length}</div>
        </div>
        <div className="bg-[#151515] p-3 md:p-4 rounded-xl border border-red-900/30">
          <div className="text-red-500 text-xs md:text-sm">Caídos</div>
          <div className="text-xl md:text-2xl font-bold mt-1 text-red-500">{links.filter(l => l.status === 404 || l.status === 410 || l.status === 403).length}</div>
        </div>
        <div className="bg-[#151515] p-3 md:p-4 rounded-xl border border-yellow-900/30">
          <div className="text-yellow-500 text-xs md:text-sm">Problemas</div>
          <div className="text-xl md:text-2xl font-bold mt-1 text-yellow-500">{links.filter(l => l.status === 500 || l.status === 'TIMEOUT').length}</div>
        </div>
      </div>

      {/* Tabla */}
      <div className="flex-1 bg-[#151515] border border-gray-800 rounded-xl flex flex-col min-h-0 overflow-hidden">
        <div className="bg-[#1E1E1E] border-b border-gray-800 shrink-0">
          <div className="grid grid-cols-12 px-4 py-3 text-gray-400 font-medium text-xs md:text-sm">
            <div className="col-span-7 md:col-span-6">Título</div>
            <div className="hidden md:block md:col-span-3">Tipo</div>
            <div className="col-span-5 md:col-span-3">Último Estado</div>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto custom-scrollbar-purple">
          {links.map((link, index) => (
            <div 
              key={index} 
              className={`grid grid-cols-12 px-4 py-3 border-b border-gray-800/50 hover:bg-[#1E1E1E] transition-colors items-center ${currentIndex === index && isScanning ? 'bg-[#BB86FC]/5' : ''}`}
            >
              <div className="col-span-7 md:col-span-6 text-xs md:text-sm pr-2 md:pr-4 truncate" title={link.url}>
                {currentIndex === index && isScanning ? <Loader2 className="inline w-3 h-3 md:w-4 md:h-4 mr-2 animate-spin text-[#BB86FC]" /> : null}
                {/* Mostrar el ID */}
                <span className="text-gray-500 font-bold mr-2">[{link.catalogId}]</span>
                {link.title}
              </div>
              <div className="hidden md:block md:col-span-3 text-sm text-gray-400 truncate pr-2">{link.type}</div>
              
              {/* Botones de Acción Individual */}
              <div className="col-span-5 md:col-span-3 flex items-center justify-between font-bold text-xs md:text-sm">
                {getStatusUI(link.status)}
                
                <div className="flex items-center space-x-1">
                  <a 
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-md transition-colors text-gray-500 hover:text-white hover:bg-white/10"
                    title="Probar enlace manualmente en nueva pestaña"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button 
                    onClick={() => scanSingleLink(index)}
                    disabled={isScanning || link.status === 'SCANNING'}
                    className={`p-1.5 rounded-md transition-colors ${isScanning || link.status === 'SCANNING' ? 'opacity-30 cursor-not-allowed' : 'text-gray-500 hover:text-[#BB86FC] hover:bg-[#BB86FC]/10'}`}
                    title="Reanalizar este enlace"
                  >
                    <RefreshCw className={`w-4 h-4 ${link.status === 'SCANNING' ? 'animate-spin text-[#BB86FC]' : ''}`} />
                  </button>
                </div>
              </div>

            </div>
          ))}
          {links.length === 0 && (
            <div className="text-center text-gray-500 py-10 text-sm">
              No hay enlaces para analizar o todo el contenido está desactivado.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}