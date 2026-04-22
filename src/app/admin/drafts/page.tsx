"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@/utils/supabase/client";
import Image from "next/image";
import { 
  Film, Tv, Plus, Save, Loader2, PenTool, LayoutGrid, 
  AlignLeft, Hash, Star, Calendar, User, Tag, MapPin, 
  Volume2, Link as LinkIcon, Image as ImageIcon, Edit2, Trash2, X,
  ArrowLeft, AlertTriangle, Filter, ChevronDown
} from "lucide-react";

export default function AdminDraftsPage() {
  const [supabase] = useState(() => createClient());
  const [drafts, setDrafts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // FILTRO DE GRILLA
  const [filterType, setFilterType] = useState<string>("all");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // CERRAR FILTRO AL HACER CLICK AFUERA
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filterOptions = [
    { id: "all", label: "Todos los contenidos" },
    { id: "movie", label: "Solo Películas" },
    { id: "serie", label: "Solo Series" },
    { id: "anime", label: "Solo Animes" }
  ];

  // RESPONSIVE MOBILE
  const [showMobileForm, setShowMobileForm] = useState(false);

  // MODALES PERSONALIZADOS
  const [actionMenu, setActionMenu] = useState<{isOpen: boolean, item: any | null}>({ isOpen: false, item: null });
  const [customDialog, setCustomDialog] = useState({ 
    isOpen: false, title: "", message: "", type: "alert", isDestructive: false, onConfirm: () => {} 
  });

  // ESTADO DE EDICIÓN
  const [editingId, setEditingId] = useState<number | null>(null);
  const [originalType, setOriginalType] = useState<string>("");
  const [originalSeasonsData, setOriginalSeasonsData] = useState<any[]>([]);
  const [refreshIdTrigger, setRefreshIdTrigger] = useState(0);

  // Formulario
  const [id, setId] = useState<string>("");
  const [type, setType] = useState<string>("movie");
  const [title, setTitle] = useState("");
  const [rating, setRating] = useState("");
  const [year, setYear] = useState("");
  const [image, setImage] = useState("");
  const [logo, setLogo] = useState("");
  const [author, setAuthor] = useState("");
  const [genres, setGenres] = useState("");
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [trailerUrl, setTrailerUrl] = useState("");
  const [origin, setOrigin] = useState("");
  const [audio, setAudio] = useState("none");
  const [subtitleUrl, setSubtitleUrl] = useState("");
  
  const [seasonCount, setSeasonCount] = useState<number>(0);
  const [seasonNames, setSeasonNames] = useState<string[]>([]);

  useEffect(() => {
    fetchDrafts();
  }, [supabase]);

  // CÁLCULO DE ID AUTO
  useEffect(() => {
    async function calculateNextId() {
      if (editingId && type === originalType) {
        setId(String(editingId));
        return;
      }

      let minId = 1, maxId = 1000, defaultId = 1;

      if (type === 'movie') { minId = 1; maxId = 1000; defaultId = 1; } 
      else if (type === 'serie') { minId = 1001; maxId = 2000; defaultId = 1001; } 
      else if (type === 'anime') { minId = 2001; maxId = 3000; defaultId = 2001; }

      const { data, error } = await supabase
        .from('catalog')
        .select('id')
        .gte('id', minId)
        .lte('id', maxId)
        .order('id', { ascending: false })
        .limit(1);

      if (error || !data || data.length === 0) setId(String(defaultId));
      else setId(String(Number(data[0].id) + 1));
    }
    calculateNextId();
  }, [type, editingId, originalType, refreshIdTrigger, supabase]);

  useEffect(() => {
    if (seasonCount > 0) {
      setSeasonNames(prev => {
        const newArr = [...prev];
        while (newArr.length < seasonCount) newArr.push("");
        return newArr.slice(0, seasonCount);
      });
    } else setSeasonNames([]);
  }, [seasonCount]);

  const updateSeasonName = (index: number, val: string) => {
    const updated = [...seasonNames];
    updated[index] = val;
    setSeasonNames(updated);
  };

  const fetchDrafts = async () => {
    setIsLoading(true);
    const { data } = await supabase.from("catalog").select("*").eq("is_active", false).order("created_at", { ascending: false });
    if (data) setDrafts(data);
    setIsLoading(false);
  };

  // FILTRADO DE DATOS
  const filteredDrafts = drafts.filter(d => filterType === "all" || d.type === filterType);

  const showAlert = (title: string, message: string) => {
    setCustomDialog({ isOpen: true, title, message, type: "alert", isDestructive: false, onConfirm: () => {} });
  };

  const showConfirm = (title: string, message: string, onConfirm: () => void, isDestructive = false) => {
    setCustomDialog({ isOpen: true, title, message, type: "confirm", isDestructive, onConfirm });
  };

  const handleCardClick = (item: any) => {
    setActionMenu({ isOpen: true, item });
  };

  const handleEditInit = () => {
    const item = actionMenu.item;
    setActionMenu({ isOpen: false, item: null });
    
    if (title !== "" && !editingId) {
       showConfirm("Descartar borrador", "Hay datos sin guardar en el formulario. ¿Deseas descartarlos para editar este título?", () => loadDataIntoForm(item));
       return;
    }
    loadDataIntoForm(item);
  };

  const loadDataIntoForm = (item: any) => {
    setEditingId(item.id);
    setOriginalType(item.type);
    setId(String(item.id));
    setType(item.type);
    setTitle(item.title || "");
    setRating(item.rating ? String(item.rating) : "");
    setYear(item.year ? String(item.year) : "");
    setImage(item.image || "");
    setLogo(item.logo || "");
    setAuthor(item.author || "");
    setGenres(item.genres && item.genres.length > 0 ? JSON.stringify(item.genres) : "");
    setDescription(item.description || "");
    setVideoUrl(item.videoUrl || "");
    setTrailerUrl(item.trailerUrl || "");
    setOrigin(item.origin || "");
    setAudio(item.audio || "none");
    setSubtitleUrl(item.subtitle_url || "");

    if ((item.type === 'serie' || item.type === 'anime') && item.seasons) {
      setSeasonCount(item.seasons.length);
      setSeasonNames(item.seasons.map((s: any) => s.name));
      setOriginalSeasonsData(item.seasons);
    } else {
      setSeasonCount(0);
      setSeasonNames([]);
      setOriginalSeasonsData([]);
    }
    setShowMobileForm(true);
  };

  const handleCancelEditClick = () => {
    if (title !== "") {
      showConfirm("Cancelar edición", "¿Seguro que quieres descartar los cambios? Perderás lo que hayas modificado.", () => {
        resetForm();
      }, true);
    } else {
      resetForm();
    }
  };

  const handleDeleteRequest = () => {
    const item = actionMenu.item;
    setActionMenu({ isOpen: false, item: null });
    showConfirm("Eliminar Borrador", `¿Estás seguro de eliminar "${item.title}"?`, () => executeDelete(item.id), true);
  };

  const executeDelete = async (deleteId: number) => {
    await supabase.from('catalog').delete().eq('id', deleteId);
    if (editingId === deleteId) resetForm();
    fetchDrafts();
  };

  const resetForm = () => {
    setEditingId(null);
    setOriginalType("");
    setTitle(""); setRating(""); setYear(""); setImage(""); setLogo(""); setAuthor(""); setGenres(""); setDescription("");
    setVideoUrl(""); setTrailerUrl(""); setOrigin(""); setAudio("none"); setSubtitleUrl(""); setSeasonCount(0); setOriginalSeasonsData([]);
    setRefreshIdTrigger(prev => prev + 1); 
    setShowMobileForm(false);
  };

  const formatDropboxUrl = (url: string) => {
    if (!url) return "";
    let cleanUrl = url.trim();
    const lastAmpersand = cleanUrl.lastIndexOf('&');
    if (lastAmpersand !== -1) return cleanUrl.substring(0, lastAmpersand + 1) + "raw=1";
    const lastQuestion = cleanUrl.lastIndexOf('?');
    if (lastQuestion !== -1) return cleanUrl.substring(0, lastQuestion + 1) + "raw=1";
    return cleanUrl;
  };

  const formatGenres = (rawGenres: string) => {
    if (!rawGenres) return [];
    let trimmed = rawGenres.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try { return JSON.parse(trimmed); } 
      catch (e) { return trimmed.replace(/[\[\]"]/g, '').split(',').map(g => g.trim()).filter(Boolean); }
    }
    return trimmed.split(',').map(g => g.trim()).filter(Boolean);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !title || !type) return;
    setIsSaving(true);

    let finalImage = image.trim();
    if (finalImage && !finalImage.toLowerCase().endsWith('.png') && !finalImage.toLowerCase().endsWith('.jpg') && !finalImage.toLowerCase().endsWith('.jpeg')) {
      finalImage += ".png";
    }

    let generatedSeasons = null;
    if ((type === 'serie' || type === 'anime') && seasonCount > 0) {
      generatedSeasons = seasonNames.map((name, index) => ({
        season_number: index + 1,
        name: name || `Temporada ${index + 1}`,
        episodes: originalSeasonsData[index]?.episodes || []
      }));
    }

    const payload = {
      id: Number(id), type, title: title.trim(), rating: rating ? Number(rating) : null, year: year.trim() ? year.trim() : null,
      image: finalImage, logo: type !== 'movie' ? logo.trim() : null, author: author.trim(), genres: formatGenres(genres),
      description: description.trim(), videoUrl: type === 'movie' ? videoUrl.trim() : null, trailerUrl: formatDropboxUrl(trailerUrl),
      seasons: generatedSeasons, origin: origin.trim(), audio: audio === 'none' ? null : audio, subtitle_url: subtitleUrl.trim(),
      is_active: false
    };

    if (editingId) {
      const { error } = await supabase.from('catalog').update(payload).eq('id', editingId);
      if (error) showAlert("Error", `No se pudo actualizar: ${error.message}`);
      else resetForm();
    } else {
      const { error } = await supabase.from('catalog').insert(payload);
      if (error) showAlert("Error", `No se pudo crear: ${error.message}`);
      else resetForm();
    }

    fetchDrafts();
    setIsSaving(false);
  };

  return (
    <div className="flex flex-col lg:flex-row h-screen bg-[#0F0F0F] text-white overflow-hidden relative">
      
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar-purple::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar-purple::-webkit-scrollbar-track { background: transparent; border-radius: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb { background-color: #333; border-radius: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb:hover { background-color: #BB86FC; }
        input[type="number"]::-webkit-inner-spin-button, input[type="number"]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        input[type="number"] { -moz-appearance: textfield; }
      `}} />

      {/* MODAL DE OPCIONES */}
      {actionMenu.isOpen && actionMenu.item && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={() => setActionMenu({isOpen: false, item: null})}>
          <div className="bg-[#151515] border border-gray-800 rounded-2xl p-6 w-full max-w-sm flex flex-col items-center shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold mb-2 text-center">{actionMenu.item.title}</h3>
            <p className="text-gray-400 text-sm mb-6 text-center">¿Qué deseas hacer?</p>
            <div className="w-full space-y-3">
              <button onClick={handleEditInit} className="w-full flex items-center justify-center bg-[#BB86FC] text-black font-bold py-3 rounded-xl hover:bg-white transition-colors">
                <Edit2 className="w-5 h-5 mr-2" /> Editar
              </button>
              <button onClick={handleDeleteRequest} className="w-full flex items-center justify-center bg-red-500/10 text-red-500 border border-red-500/30 font-bold py-3 rounded-xl hover:bg-red-500 hover:text-white transition-colors">
                <Trash2 className="w-5 h-5 mr-2" /> Eliminar
              </button>
              <button onClick={() => setActionMenu({isOpen: false, item: null})} className="w-full py-3 text-gray-500 font-bold hover:text-white transition-colors">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE DIÁLOGO */}
      {customDialog.isOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#151515] border border-gray-800 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center mb-4">
              {customDialog.isDestructive ? <AlertTriangle className="w-6 h-6 text-red-500 mr-3" /> : <PenTool className="w-6 h-6 text-[#BB86FC] mr-3" />}
              <h3 className="text-xl font-bold">{customDialog.title}</h3>
            </div>
            <p className="text-gray-400 text-sm mb-8 leading-relaxed">{customDialog.message}</p>
            <div className="flex justify-end space-x-3">
              {customDialog.type === "confirm" && (
                <button onClick={() => setCustomDialog(prev => ({...prev, isOpen: false}))} className="px-5 py-2.5 rounded-xl font-bold text-gray-400 hover:text-white hover:bg-white/5 transition-colors">
                  Cancelar
                </button>
              )}
              <button 
                onClick={() => { customDialog.onConfirm(); setCustomDialog(prev => ({...prev, isOpen: false})); }} 
                className={`px-5 py-2.5 rounded-xl font-bold transition-colors ${customDialog.isDestructive ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-[#BB86FC] text-black hover:bg-white'}`}
              >
                {customDialog.type === "alert" ? "Entendido" : "Confirmar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ÁREA CENTRAL: GRILLA */}
      <div className={`flex-1 flex flex-col min-w-0 overflow-hidden transition-all ${showMobileForm ? 'hidden lg:flex' : 'flex'}`}>
        <div className="relative z-50 p-6 md:p-8 border-b border-gray-800/50 bg-[#151515]/80 backdrop-blur-md shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold flex items-center">
              <PenTool className="mr-3 text-[#BB86FC]" /> 
              Borradores
            </h1>
            <p className="text-gray-400 mt-1 text-sm">
              {filteredDrafts.length} títulos encontrados
            </p>
          </div>
          
          {/* COMBOBOX DE FILTRO PERSONALIZADO */}
          <div className="relative" ref={filterRef}>
            <button 
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className="flex items-center w-full sm:w-auto bg-[#1E1E1E] border border-gray-700 rounded-xl px-4 py-3 text-sm font-bold text-white hover:border-[#BB86FC] transition-colors"
            >
              <Filter className="w-4 h-4 text-[#BB86FC] mr-2" />
              <span className="flex-1 text-left sm:mr-6">{filterOptions.find(o => o.id === filterType)?.label}</span>
              <ChevronDown className={`w-4 h-4 text-gray-400 ml-2 transition-transform duration-300 ${isFilterOpen ? "rotate-180" : ""}`} />
            </button>

            {isFilterOpen && (
              <div className="absolute right-0 sm:right-0 left-0 sm:left-auto top-full mt-2 w-full sm:w-56 bg-[#151515] border border-gray-800 rounded-xl shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2">
                {filterOptions.map(option => (
                  <button
                    key={option.id}
                    onClick={() => { setFilterType(option.id); setIsFilterOpen(false); }}
                    className={`w-full text-left px-4 py-3 text-sm font-bold transition-colors flex items-center ${filterType === option.id ? 'bg-[#BB86FC]/10 text-[#BB86FC] border-l-2 border-[#BB86FC]' : 'text-gray-300 hover:bg-[#252525] hover:text-white border-l-2 border-transparent'}`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar-purple p-6 md:p-8 relative z-0">
          {isLoading ? (
            <div className="h-full flex items-center justify-center">
              <Loader2 className="w-12 h-12 text-[#BB86FC] animate-spin" />
            </div>
          ) : filteredDrafts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-500">
              <LayoutGrid className="w-16 h-16 mb-4 opacity-50" />
              <p>No hay borradores con este filtro.</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3 sm:gap-4 pb-20 lg:pb-0">
              {filteredDrafts.map(item => (
                <div 
                  key={item.id} 
                  onClick={() => handleCardClick(item)}
                  className="group relative aspect-[2/3] rounded-xl overflow-hidden bg-[#1E1E1E] border border-gray-800 hover:border-[#BB86FC] transition-all shadow-lg cursor-pointer"
                >
                  {item.image ? (
                    <Image src={item.image} alt={item.title} fill className="object-cover group-hover:scale-105 transition-transform duration-500" sizes="(max-width: 640px) 33vw, 15vw" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-gray-600">
                      <ImageIcon className="w-10 h-10" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex flex-col justify-end p-2 sm:p-3">
                    <span className="text-[10px] sm:text-xs font-extrabold text-[#BB86FC] mb-0.5 sm:mb-1">[{item.id}] {item.type.toUpperCase()}</span>
                    <h3 className="font-bold text-[11px] sm:text-sm text-white line-clamp-2 leading-tight">{item.title}</h3>
                  </div>
                  {editingId === item.id && <div className="absolute inset-0 border-4 border-[#BB86FC] rounded-xl z-20 pointer-events-none"></div>}
                </div>
              ))}
            </div>
          )}

          <button 
            onClick={() => setShowMobileForm(true)}
            className="lg:hidden fixed bottom-6 right-6 bg-[#BB86FC] text-black p-4 rounded-full shadow-[0_0_20px_rgba(187,134,252,0.4)] z-40 hover:scale-105 transition-transform"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* ÁREA DERECHA: FORMULARIO */}
      <div className={`w-full lg:w-[450px] xl:w-[500px] shrink-0 border-l border-gray-800 bg-[#151515] flex-col h-full overflow-hidden transition-all z-40 absolute lg:relative inset-0 lg:inset-auto ${showMobileForm ? 'flex' : 'hidden lg:flex'}`}>
        <div className={`p-4 lg:p-6 border-b border-gray-800 shrink-0 flex items-center justify-between ${editingId ? 'bg-[#BB86FC]/10' : 'bg-[#1A1A1A]'}`}>
          <div className="flex items-center">
            <button onClick={() => { if(title!=="" && !editingId){ showConfirm("Descartar", "¿Salir sin guardar?", () => setShowMobileForm(false), true) } else { setShowMobileForm(false); resetForm(); } }} className="mr-3 lg:hidden p-2 bg-[#252525] rounded-full text-white">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-base lg:text-lg font-bold flex items-center">
              {editingId ? <><Edit2 className="mr-2 text-[#BB86FC] w-4 h-4 lg:w-5 lg:h-5" /> Editando: [{editingId}]</> : <><Plus className="mr-2 text-[#BB86FC] w-4 h-4 lg:w-5 lg:h-5" /> Nuevo Borrador</>}
            </h2>
          </div>
          {editingId && (
            <button onClick={handleCancelEditClick} className="p-2 bg-gray-800 rounded-md text-gray-400 hover:text-white hover:bg-gray-700 transition-colors">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar-purple p-4 lg:p-6">
          <form onSubmit={handleSubmit} className="space-y-5 pb-10 lg:pb-0">
            <div className="flex space-x-4">
              <div className="flex-1">
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2">Tipo</label>
                <select value={type} onChange={(e) => setType(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm">
                  <option value="movie">Película</option>
                  <option value="serie">Serie</option>
                  <option value="anime">Anime</option>
                </select>
              </div>
              <div className="w-28">
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><Hash className="w-3 h-3 mr-1"/> ID Fijo</label>
                <input type="text" readOnly value={id} className="w-full bg-[#1A1A1A] text-gray-500 font-bold p-3 rounded-xl border border-gray-800 outline-none text-sm text-center cursor-not-allowed opacity-70" />
              </div>
            </div>

            <div>
              <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2">Título</label>
              <div className="relative">
                <AlignLeft className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full bg-[#1E1E1E] p-3 pl-10 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" placeholder="Ej: Breaking Bad" />
              </div>
            </div>

            <div className="flex space-x-4">
              <div className="flex-1">
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><Star className="w-3 h-3 mr-1"/> Rating</label>
                <input type="number" step="0.1" value={rating} onChange={(e) => setRating(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" placeholder="Ej: 9.5" />
              </div>
              <div className="flex-1">
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><Calendar className="w-3 h-3 mr-1"/> Año</label>
                <input type="text" value={year} onChange={(e) => setYear(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" placeholder="Ej: 2008 o 2022 - Presente" />
              </div>
            </div>

            <div>
              <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><ImageIcon className="w-3 h-3 mr-1"/> Portada (URL)</label>
              <input type="text" required value={image} onChange={(e) => setImage(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" placeholder="Link aquí. El .png es automático." />
            </div>

            {type !== 'movie' && (
              <div>
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><ImageIcon className="w-3 h-3 mr-1"/> Logo (URL)</label>
                <input type="text" value={logo} onChange={(e) => setLogo(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" placeholder="https://..." />
              </div>
            )}

            <div className="flex space-x-4">
              <div className="flex-1">
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><User className="w-3 h-3 mr-1"/> Autor</label>
                <input type="text" value={author} onChange={(e) => setAuthor(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" />
              </div>
              <div className="flex-1">
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><MapPin className="w-3 h-3 mr-1"/> Origen</label>
                <input type="text" value={origin} onChange={(e) => setOrigin(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" />
              </div>
            </div>

            <div>
              <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><Tag className="w-3 h-3 mr-1"/> Géneros</label>
              <input type="text" value={genres} onChange={(e) => setGenres(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" placeholder='["Drama","Thriller"]' />
            </div>

            <div>
              <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2">Descripción / Sinopsis</label>
              <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm custom-scrollbar-purple resize-none" />
            </div>

            {type === 'movie' && (
              <div>
                <label className="text-xs text-[#BB86FC] uppercase font-bold tracking-widest block mb-2 flex items-center"><Film className="w-3 h-3 mr-1"/> Video URL (Película)</label>
                <input type="text" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" />
              </div>
            )}

            <div>
              <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><Tv className="w-3 h-3 mr-1"/> Trailer URL</label>
              <input type="text" value={trailerUrl} onChange={(e) => setTrailerUrl(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" placeholder="El raw=1 es automático." />
            </div>

            <div className="flex space-x-4">
              <div className="flex-1">
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><Volume2 className="w-3 h-3 mr-1"/> Audio</label>
                <select value={audio} onChange={(e) => setAudio(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm">
                  <option value="none">Por defecto</option>
                  <option value="Doblado">Doblado</option>
                  <option value="Subtitulado">Subtitulado</option>
                </select>
              </div>
              <div className="flex-1">
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-2 flex items-center"><LinkIcon className="w-3 h-3 mr-1"/> URL Subtítulo</label>
                <input type="text" value={subtitleUrl} onChange={(e) => setSubtitleUrl(e.target.value)} className="w-full bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" placeholder=".vtt / .srt" />
              </div>
            </div>

            {type !== 'movie' && (
              <div className="p-4 bg-[#1A1A1A] rounded-xl border border-gray-800">
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest block mb-3">Configurar Temporadas</label>
                <div className="flex items-center mb-4">
                  <span className="text-sm text-gray-400 mr-3">Cantidad:</span>
                  <input type="number" min="0" value={seasonCount} onChange={(e) => setSeasonCount(Number(e.target.value))} className="w-20 bg-[#1E1E1E] p-2 rounded-lg border border-gray-700 outline-none text-center text-sm" />
                </div>
                
                {seasonCount > 0 && (
                  <div className="space-y-3 mt-4 border-t border-gray-800 pt-4">
                    {seasonNames.map((name, idx) => (
                      <div key={idx} className="flex items-center space-x-3">
                        <span className="text-xs font-bold text-gray-500 w-12 shrink-0">T{idx + 1}</span>
                        <input 
                          type="text" 
                          value={name} 
                          onChange={(e) => updateSeasonName(idx, e.target.value)} 
                          className="flex-1 bg-[#1E1E1E] p-2.5 rounded-lg border border-gray-700 outline-none focus:border-[#BB86FC] text-sm" 
                          placeholder={`Nombre Temporada ${idx + 1}`} 
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-3 mt-6">
              <button disabled={isSaving} className="w-full bg-[#BB86FC] text-black font-extrabold py-4 rounded-xl flex items-center justify-center hover:bg-white hover:scale-[1.02] transition-all shadow-lg disabled:opacity-50">
                {isSaving ? <Loader2 className="animate-spin w-5 h-5" /> : (
                  editingId ? <><Save className="mr-2 w-5 h-5" /> Guardar Cambios</> : <><Plus className="mr-2 w-5 h-5" /> Guardar Nuevo Borrador</>
                )}
              </button>
              
              {editingId && (
                <button type="button" onClick={handleCancelEditClick} disabled={isSaving} className="w-full bg-transparent text-gray-500 font-bold py-3 rounded-xl hover:text-white transition-colors text-sm">
                  Cancelar Edición
                </button>
              )}
            </div>
            
          </form>
        </div>
      </div>

    </div>
  );
}