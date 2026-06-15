"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { checkVideoUrl } from "./actions";
import { Play, Check, X, AlertTriangle, Loader2, Clock3, Trash2, RefreshCw, ExternalLink, ChevronRight, ArrowLeft } from "lucide-react";

// Interfaz actualizada para incluir el tipo de catálogo
interface LinkItem {
  catalogId: number;
  seasonNum: number;
  episodeNum: number;
  title: string;
  url: string;
  type: string;
  status: number | string | null;
  seriesType: string;
}

// Interfaz para agrupar por título en la vista de lista
interface CatalogGroup {
  id: number;
  title: string;
  type: string;
  totalLinks: number;
  okLinks: number;
  errorLinks: number;
  pendingLinks: number;
}

const STORAGE_KEY = "lunix_last_checker_result";
const STORAGE_KEY_DATE = "lunix_last_checker_date";

export default function AdminCheckerScreen() {
  const [supabase] = useState(() => createClient());
  const [allLinks, setAllLinks] = useState<LinkItem[]>([]);
  
  // Estados de navegación y filtros
  const [activeTab, setActiveTab] = useState<'all' | 'movie' | 'serie' | 'anime'>('all');
  const [selectedCatalogId, setSelectedCatalogId] = useState<number | null>(null);

  // Estados del escáner
  const [isScanning, setIsScanning] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lastScanDate, setLastScanDate] = useState<string | null>(null);

  // CARGAR DATOS Y FECHA
  useEffect(() => {
    async function loadInitialData() {
      const savedDate = localStorage.getItem(STORAGE_KEY_DATE);
      if (savedDate) setLastScanDate(savedDate);

      const { data: catalogData, error: catalogError } = await supabase.from('catalog').select('*');
      const { data: episodesData, error: episodesError } = await supabase.from('episodes').select('*');
      
      if (catalogError || !catalogData) return;

      const extractedLinks: LinkItem[] = [];

      // RASTREO VIEJO (Películas y JSON)
      catalogData.forEach((item: any) => {
        if (item.is_active === false) return;
        const normalizedType = (item.type === 'movie' || item.type === 'pelicula') ? 'movie' : item.type.toLowerCase();

        if (normalizedType === 'movie' && item.videoUrl) {
          extractedLinks.push({ 
            catalogId: item.id, seasonNum: 0, episodeNum: 0, 
            title: item.title, url: item.videoUrl, type: 'Película', status: null,
            seriesType: normalizedType
          });
        } else if (item.seasons) {
          item.seasons.forEach((season: any, sIdx: number) => {
            const sNum = season.season_number || sIdx + 1;
            season.episodes.forEach((ep: any, eIdx: number) => {
              if (ep.videoUrl) {
                extractedLinks.push({ 
                  catalogId: item.id, seasonNum: sNum, episodeNum: eIdx + 1,
                  title: `${item.title} - ${season.name || 'T' + sNum} - Ep ${eIdx + 1}`, 
                  url: ep.videoUrl, type: 'Episodio (JSON)', status: null,
                  seriesType: normalizedType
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
            if (!series || series.is_active === false) return;
            const normalizedType = series.type.toLowerCase();
            
            extractedLinks.push({
              catalogId: ep.catalog_id, seasonNum: ep.season_number, episodeNum: ep.episode_number,
              title: `${series.title} - T${ep.season_number} - Ep ${ep.episode_number} (${ep.title})`,
              url: ep.video_url, type: 'Episodio (Tabla)', status: null,
              seriesType: normalizedType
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
        setAllLinks(mergedLinks);
      } else {
        setAllLinks(extractedLinks);
      }
    }
    loadInitialData();
  }, [supabase]);

  // Guardar en LocalStorage cada vez que cambien los enlaces
  useEffect(() => {
    if (allLinks.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(allLinks));
    }
  }, [allLinks]);

  // DERIVADOS DE ESTADO
  const currentFilteredLinks = selectedCatalogId 
    ? allLinks.filter(l => l.catalogId === selectedCatalogId) 
    : allLinks;

  const groupedCatalog = (): CatalogGroup[] => {
    const groups: Record<number, CatalogGroup> = {};
    
    allLinks.forEach(link => {
      // Filtrar por la pestaña activa
      if (activeTab !== 'all' && link.seriesType !== activeTab) return;

      if (!groups[link.catalogId]) {
        groups[link.catalogId] = {
          id: link.catalogId,
          title: link.title.split(' - ')[0], 
          type: link.seriesType,
          totalLinks: 0,
          okLinks: 0,
          errorLinks: 0,
          pendingLinks: 0
        };
      }
      
      groups[link.catalogId].totalLinks++;
      if (link.status === 200 || link.status === 302) groups[link.catalogId].okLinks++;
      else if (link.status === null || link.status === 'SCANNING') groups[link.catalogId].pendingLinks++;
      else groups[link.catalogId].errorLinks++;
    });

    // ORDEN POR ID
    return Object.values(groups).sort((a, b) => a.id - b.id);
  };

  // ESCANEO (General o Específico según si hay un selectedCatalogId)
  useEffect(() => {
    async function processNext() {
      if (!isScanning) return;
      
      // Encontrar el siguiente link pendiente dentro del contexto actual
      const contextLinks = selectedCatalogId ? allLinks.filter(l => l.catalogId === selectedCatalogId) : allLinks;
      
      if (currentIndex >= contextLinks.length) {
        setIsScanning(false);
        const now = new Date();
        const formattedDate = `${now.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: '2-digit' })} a las ${now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
        setLastScanDate(formattedDate);
        localStorage.setItem(STORAGE_KEY_DATE, formattedDate);
        return;
      }

      // Buscar el índice real en el array global (`allLinks`)
      const currentLink = contextLinks[currentIndex];
      const realIndex = allLinks.findIndex(l => l.url === currentLink.url);

      if (realIndex !== -1) {
        const resultStatus = await checkVideoUrl(currentLink.url);
        setAllLinks(prev => {
          const newLinks = [...prev];
          newLinks[realIndex].status = resultStatus;
          return newLinks;
        });
      }
      setCurrentIndex(prev => prev + 1);
    }
    processNext();
  }, [isScanning, currentIndex, allLinks, selectedCatalogId]);

  const startScan = () => {
    const contextLinks = selectedCatalogId ? allLinks.filter(l => l.catalogId === selectedCatalogId) : allLinks;
    if (contextLinks.length === 0) return;
    
    setCurrentIndex(0);
    setIsScanning(true);
    
    // Limpiar estados
    setAllLinks(prev => prev.map(l => {
      if (selectedCatalogId && l.catalogId !== selectedCatalogId) return l;
      return { ...l, status: null };
    }));
  };

  // ESCANEO INDIVIDUAL
  const scanSingleLink = async (realIndex: number) => {
    if (isScanning) return; 

    setAllLinks(prev => {
      const newLinks = [...prev];
      newLinks[realIndex].status = 'SCANNING';
      return newLinks;
    });

    const resultStatus = await checkVideoUrl(allLinks[realIndex].url);

    setAllLinks(prev => {
      const newLinks = [...prev];
      newLinks[realIndex].status = resultStatus;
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

  // VISTA 1: Lista agrupada por Catálogo
  const renderCatalogList = () => {
    const groups = groupedCatalog();
    return (
      <div className="flex-1 bg-[#151515] border border-gray-800 rounded-xl flex flex-col min-h-0 overflow-hidden">
        <div className="bg-[#1E1E1E] border-b border-gray-800 shrink-0 px-4 py-3 text-gray-400 font-medium text-xs md:text-sm flex justify-between">
          <span>Títulos ({groups.length})</span>
          <span>Estadísticas / Estado</span>
        </div>
        
        <div className="flex-1 overflow-y-auto custom-scrollbar-purple">
          {groups.map(group => {
            // Lógica directa si es una película
            if (group.type === 'movie') {
              const realIndex = allLinks.findIndex(l => l.catalogId === group.id);
              const link = allLinks[realIndex];

              return (
                <div 
                  key={`movie-${group.id}`} 
                  className={`w-full grid grid-cols-12 px-4 py-4 border-b border-gray-800/50 hover:bg-[#1E1E1E] transition-colors items-center text-left ${currentIndex === realIndex && isScanning && !selectedCatalogId ? 'bg-[#BB86FC]/5' : ''}`}
                >
                  <div className="col-span-7 md:col-span-7 flex flex-col pr-2">
                    <span className="text-white font-bold text-sm md:text-base truncate">
                      {group.title} <span className="text-xs text-gray-500 font-normal ml-2 capitalize">({group.type})</span>
                    </span>
                    <span className="text-gray-500 text-xs mt-1 truncate" title={link?.url}>ID: {group.id} • {link?.url}</span>
                  </div>
                  
                  <div className="col-span-5 md:col-span-5 flex items-center justify-end gap-2 md:gap-4 font-bold text-xs md:text-sm">
                    {link ? getStatusUI(link.status) : <span className="text-gray-500">-</span>}
                    
                    {link && (
                      <div className="flex items-center space-x-1 ml-2">
                        <a 
                          href={link.url} target="_blank" rel="noopener noreferrer"
                          className="p-1.5 rounded-md transition-colors text-gray-500 hover:text-white hover:bg-white/10"
                          title="Probar enlace manualmente"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button 
                          onClick={() => scanSingleLink(realIndex)}
                          disabled={isScanning || link.status === 'SCANNING'}
                          className={`p-1.5 rounded-md transition-colors ${isScanning || link.status === 'SCANNING' ? 'opacity-30 cursor-not-allowed' : 'text-gray-500 hover:text-[#BB86FC] hover:bg-[#BB86FC]/10'}`}
                          title="Reanalizar este enlace"
                        >
                          <RefreshCw className={`w-4 h-4 ${link.status === 'SCANNING' ? 'animate-spin text-[#BB86FC]' : ''}`} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            // Lógica agrupada para Series y Animes
            return (
              <button 
                key={`group-${group.id}`} 
                onClick={() => setSelectedCatalogId(group.id)}
                className="w-full grid grid-cols-12 px-4 py-4 border-b border-gray-800/50 hover:bg-[#1E1E1E] transition-colors items-center text-left group"
              >
                <div className="col-span-8 md:col-span-7 flex flex-col">
                  <span className="text-white font-bold text-sm md:text-base group-hover:text-[#BB86FC] transition-colors truncate">
                    {group.title} <span className="text-xs text-gray-500 font-normal ml-2 capitalize">({group.type})</span>
                  </span>
                  <span className="text-gray-500 text-xs mt-1">ID: {group.id} • {group.totalLinks} enlaces en total</span>
                </div>
                
                <div className="col-span-3 md:col-span-4 flex items-center justify-end md:justify-start gap-3 md:gap-6 text-xs md:text-sm">
                  <div className="hidden md:flex items-center text-green-500" title="Enlaces OK"><Check className="w-4 h-4 mr-1"/> {group.okLinks}</div>
                  <div className="hidden md:flex items-center text-red-500" title="Enlaces Rotos"><X className="w-4 h-4 mr-1"/> {group.errorLinks}</div>
                  <div className="flex items-center text-gray-500 bg-gray-800/50 px-2 py-1 rounded-md" title="Pendientes">
                    {group.pendingLinks > 0 ? `${group.pendingLinks} Pendientes` : 'Analizado'}
                  </div>
                </div>
                
                <div className="col-span-1 flex justify-end text-gray-600 group-hover:text-white transition-colors">
                  <ChevronRight className="w-5 h-5" />
                </div>
              </button>
            );
          })}
          {groups.length === 0 && (
            <div className="text-center text-gray-500 py-10 text-sm">No hay contenido en esta categoría.</div>
          )}
        </div>
      </div>
    );
  };

  // VISTA 2: Radar de Enlaces de un Catálogo específico
  const renderDetailList = () => {
    const contextTitle = currentFilteredLinks.length > 0 ? currentFilteredLinks[0].title.split(' - ')[0] : 'Desconocido';
    
    return (
      <div className="flex-1 bg-[#151515] border border-gray-800 rounded-xl flex flex-col min-h-0 overflow-hidden">
        <div className="bg-[#1E1E1E] border-b border-gray-800 shrink-0 flex items-center p-3">
          <button 
            onClick={() => setSelectedCatalogId(null)}
            className="p-1.5 mr-3 rounded-md bg-black/40 text-gray-400 hover:text-white hover:bg-black/60 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="text-white font-bold truncate">Escaneando: <span className="text-[#BB86FC]">{contextTitle}</span></span>
        </div>
        
        <div className="flex-1 overflow-y-auto custom-scrollbar-purple">
          {currentFilteredLinks.map((link, localIndex) => {
            const realIndex = allLinks.findIndex(l => l.url === link.url);
            
            return (
              <div 
                key={realIndex} 
                className={`grid grid-cols-12 px-4 py-3 border-b border-gray-800/50 hover:bg-[#1E1E1E] transition-colors items-center ${currentIndex === localIndex && isScanning ? 'bg-[#BB86FC]/5' : ''}`}
              >
                <div className="col-span-7 md:col-span-6 text-xs md:text-sm pr-2 md:pr-4 truncate" title={link.url}>
                  {currentIndex === localIndex && isScanning ? <Loader2 className="inline w-3 h-3 md:w-4 md:h-4 mr-2 animate-spin text-[#BB86FC]" /> : null}
                  <span className="text-gray-500 font-bold mr-2">[{link.seasonNum}x{link.episodeNum}]</span>
                  {link.title}
                </div>
                <div className="hidden md:block md:col-span-3 text-sm text-gray-400 truncate pr-2">{link.type}</div>
                
                <div className="col-span-5 md:col-span-3 flex items-center justify-between font-bold text-xs md:text-sm">
                  {getStatusUI(link.status)}
                  <div className="flex items-center space-x-1">
                    <a 
                      href={link.url} target="_blank" rel="noopener noreferrer"
                      className="p-1.5 rounded-md transition-colors text-gray-500 hover:text-white hover:bg-white/10"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button 
                      onClick={() => scanSingleLink(realIndex)}
                      disabled={isScanning || link.status === 'SCANNING'}
                      className={`p-1.5 rounded-md transition-colors ${isScanning || link.status === 'SCANNING' ? 'opacity-30 cursor-not-allowed' : 'text-gray-500 hover:text-[#BB86FC] hover:bg-[#BB86FC]/10'}`}
                    >
                      <RefreshCw className={`w-4 h-4 ${link.status === 'SCANNING' ? 'animate-spin text-[#BB86FC]' : ''}`} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const contextLinksForStats = selectedCatalogId ? currentFilteredLinks : allLinks;

  return (
    <div className="flex flex-col h-full p-4 md:p-8 overflow-hidden">
      {/* Cabecera y Filtros */}
      <div className="flex flex-col mb-6 border-b border-gray-800 pb-4 shrink-0 gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-[#BB86FC] tracking-tight">Radar de Enlaces</h1>
            <div className="flex items-center mt-1 md:mt-2 text-sm md:text-base">
              <p className="text-gray-400">Resultados en caché.</p>
              {lastScanDate && (
                <>
                  <span className="mx-2 text-gray-600">|</span>
                  <p className="text-gray-300 font-medium">Último: <span className="text-[#BB86FC] font-bold">{lastScanDate}</span></p>
                </>
              )}
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <button onClick={clearHistory} className="p-3 rounded-md bg-gray-800 text-gray-400 hover:text-red-500 transition-colors" title="Borrar memoria">
              <Trash2 className="w-5 h-5" />
            </button>
            <button 
              onClick={isScanning ? () => setIsScanning(false) : startScan}
              className={`flex-1 md:flex-none flex justify-center items-center px-4 py-3 md:px-6 rounded-md font-bold transition-all text-sm md:text-base ${isScanning ? 'bg-red-500/20 text-red-500 hover:bg-red-500/30' : 'bg-[#BB86FC] text-black hover:scale-105'}`}
            >
              {isScanning ? (
                <><Loader2 className="w-4 h-4 md:w-5 md:h-5 mr-2 animate-spin" /> Detener {selectedCatalogId ? 'Catálogo' : 'Todo'}</>
              ) : (
                <><Play className="w-4 h-4 md:w-5 md:h-5 mr-2 fill-current" /> Escanear {selectedCatalogId ? 'Catálogo' : 'Todo'}</>
              )}
            </button>
          </div>
        </div>

        {/* Pestañas de Filtrado */}
        {!selectedCatalogId && (
          <div className="flex space-x-2 mt-2 overflow-x-auto custom-scrollbar-purple pb-2">
            {[
              { id: 'all', label: 'Todo el contenido' },
              { id: 'movie', label: 'Películas' },
              { id: 'serie', label: 'Series' },
              { id: 'anime', label: 'Animes' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-1.5 rounded-full text-sm font-bold whitespace-nowrap transition-colors border ${activeTab === tab.id ? 'bg-[#BB86FC] text-black border-[#BB86FC]' : 'bg-transparent text-gray-400 border-gray-700 hover:border-gray-500'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tarjetas de estadísticas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6 shrink-0">
        <div className="bg-[#151515] p-3 md:p-4 rounded-xl border border-gray-800">
          <div className="text-gray-400 text-xs md:text-sm">Analizados</div>
          <div className="text-xl md:text-2xl font-bold mt-1">{contextLinksForStats.filter(l => l.status !== null && l.status !== 'SCANNING').length} / {contextLinksForStats.length}</div>
        </div>
        <div className="bg-[#151515] p-3 md:p-4 rounded-xl border border-green-900/30">
          <div className="text-green-500 text-xs md:text-sm">Operativos</div>
          <div className="text-xl md:text-2xl font-bold mt-1 text-green-500">{contextLinksForStats.filter(l => l.status === 200 || l.status === 302).length}</div>
        </div>
        <div className="bg-[#151515] p-3 md:p-4 rounded-xl border border-red-900/30">
          <div className="text-red-500 text-xs md:text-sm">Caídos</div>
          <div className="text-xl md:text-2xl font-bold mt-1 text-red-500">{contextLinksForStats.filter(l => l.status === 404 || l.status === 410 || l.status === 403).length}</div>
        </div>
        <div className="bg-[#151515] p-3 md:p-4 rounded-xl border border-yellow-900/30">
          <div className="text-yellow-500 text-xs md:text-sm">Problemas</div>
          <div className="text-xl md:text-2xl font-bold mt-1 text-yellow-500">{contextLinksForStats.filter(l => l.status === 500 || l.status === 'TIMEOUT').length}</div>
        </div>
      </div>

      {/* Lista Agrupada vs Detalle de Enlaces */}
      {selectedCatalogId ? renderDetailList() : renderCatalogList()}
      
    </div>
  );
}