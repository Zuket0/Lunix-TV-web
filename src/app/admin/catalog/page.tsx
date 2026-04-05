"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import Image from "next/image";
import { Eye, EyeOff, Search, Loader2 } from "lucide-react";

interface CatalogItem {
  id: number;
  title: string;
  type: string;
  image: string;
  is_active: boolean;
}

export default function AdminCatalogScreen() {
  const [supabase] = useState(() => createClient());
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [filteredItems, setFilteredItems] = useState<CatalogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Cargar el catálogo completo
  useEffect(() => {
    async function loadCatalog() {
      const { data, error } = await supabase
        .from('catalog')
        .select('id, title, type, image, is_active')
        .order('id', { ascending: false });
        
      if (!error && data) {
        // Si la columna is_active es null
        const formattedData = data.map(item => ({
          ...item,
          is_active: item.is_active === null ? true : item.is_active
        }));
        setItems(formattedData);
        setFilteredItems(formattedData);
      }
      setIsLoading(false);
    }
    loadCatalog();
  }, [supabase]);

  // Buscador en tiempo real
  useEffect(() => {
    if (searchQuery.trim() === "") {
      setFilteredItems(items);
    } else {
      const lowerQuery = searchQuery.toLowerCase();
      setFilteredItems(items.filter(item => item.title.toLowerCase().includes(lowerQuery)));
    }
  }, [searchQuery, items]);

  // Activar/desactivar pelicula
  const toggleVisibility = async (id: number, currentStatus: boolean) => {
    setUpdatingId(id);
    const newStatus = !currentStatus;

    // Actualizamos en Supabase
    const { error } = await supabase
      .from('catalog')
      .update({ is_active: newStatus })
      .eq('id', id);

    if (!error) {
      // Reflejamos el cambio visualmente
      setItems(prev => prev.map(item => item.id === id ? { ...item, is_active: newStatus } : item));
    } else {
      alert("Error al actualizar el estado");
    }
    setUpdatingId(null);
  };

  return (
    <div className="flex flex-col h-full p-8">
      {/* Cabecera y Buscador */}
      <div className="flex items-center justify-between mb-8 border-b border-gray-800 pb-6 shrink-0">
        <div>
          <h1 className="text-3xl font-extrabold text-[#BB86FC] tracking-tight">Gestor de Visibilidad</h1>
          <p className="text-gray-400 mt-2">Apaga o enciende el contenido para los usuarios de Lunix TV.</p>
        </div>
        
        <div className="relative w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
          <input 
            type="text" 
            placeholder="Buscar por título..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#151515] border border-gray-800 text-white px-10 py-3 rounded-xl outline-none focus:border-[#BB86FC] transition-colors"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex-1 flex justify-center items-center">
          <Loader2 className="w-12 h-12 text-[#BB86FC] animate-spin" />
        </div>
      ) : (
        <div className="flex-1 bg-[#151515] border border-gray-800 rounded-xl flex flex-col min-h-0 overflow-hidden">
          <div className="bg-[#1E1E1E] border-b border-gray-800 shrink-0">
            <div className="grid grid-cols-12 px-6 py-4 text-gray-400 font-medium text-sm">
              <div className="col-span-1">ID</div>
              <div className="col-span-7">Película / Serie</div>
              <div className="col-span-2 text-center">Estado Público</div>
              <div className="col-span-2 text-right">Acción</div>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto custom-scrollbar-purple">
            {filteredItems.map((item) => (
              <div 
                key={item.id} 
                className={`grid grid-cols-12 px-6 py-4 border-b border-gray-800/50 hover:bg-[#1E1E1E] transition-colors items-center ${!item.is_active ? 'opacity-50' : ''}`}
              >
                <div className="col-span-1 text-gray-500 font-bold">#{item.id}</div>
                
                <div className="col-span-7 flex items-center space-x-4 pr-4">
                  <div className="relative w-10 h-14 bg-gray-800 rounded overflow-hidden shrink-0">
                    {item.image && <Image src={item.image} alt={item.title} fill className="object-cover" sizes="40px" />}
                  </div>
                  <div>
                    <div className={`font-bold ${!item.is_active ? 'line-through text-gray-400' : 'text-white'}`}>{item.title}</div>
                    <div className="text-xs text-gray-500 uppercase tracking-wider mt-1">{item.type}</div>
                  </div>
                </div>
                
                <div className="col-span-2 flex justify-center">
                  {item.is_active ? (
                    <span className="px-3 py-1 bg-green-500/10 text-green-500 border border-green-500/20 rounded-full text-xs font-bold">Visible</span>
                  ) : (
                    <span className="px-3 py-1 bg-red-500/10 text-red-500 border border-red-500/20 rounded-full text-xs font-bold">Oculto</span>
                  )}
                </div>
                
                <div className="col-span-2 flex justify-end">
                  <button
                    onClick={() => toggleVisibility(item.id, item.is_active)}
                    disabled={updatingId === item.id}
                    className={`flex items-center justify-center p-2 rounded-lg transition-all ${
                      item.is_active 
                        ? 'bg-gray-800 text-gray-400 hover:text-red-500 hover:bg-red-500/10' 
                        : 'bg-[#BB86FC]/10 text-[#BB86FC] hover:bg-[#BB86FC]/20'
                    }`}
                    title={item.is_active ? "Ocultar del público" : "Hacer visible"}
                  >
                    {updatingId === item.id ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : item.is_active ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
            
            {filteredItems.length === 0 && (
              <div className="p-8 text-center text-gray-500">No se encontraron resultados en el catálogo.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}