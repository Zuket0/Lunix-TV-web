"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { Loader2, Plus, Trash2, Camera } from "lucide-react";
import Image from "next/image";

export default function AdminCharactersPage() {
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [characters, setCharacters] = useState<any[]>([]);
  
  // Formulario
  const [name, setName] = useState("");
  const [series, setSeries] = useState("");
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    fetchCharacters();
  }, []);

  const fetchCharacters = async () => {
    const { data } = await supabase.from("characters").select("*").order("id", { ascending: true });
    if (data) setCharacters(data);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !name || !series) return;

    setLoading(true);
    try {
      // Subir a Storage
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Obtener URL Pública
      const { data: { publicUrl } } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      // Insertar en DB
      const { error: dbError } = await supabase.from("characters").insert({
        name: name,
        series: series.toUpperCase(),
        img_url: publicUrl
      });

      if (dbError) throw dbError;

      // Limpiar y refrescar
      setName("");
      setSeries("");
      setFile(null);
      fetchCharacters();
    } catch (err) {
      console.error("Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const deleteCharacter = async (id: number, url: string) => {
    const fileName = url.split('/').pop();
    await supabase.storage.from("avatars").remove([`avatars/${fileName}`]);
    await supabase.from("characters").delete().eq("id", id);
    fetchCharacters();
  };

  return (
    <div className="h-screen flex flex-col bg-[#0F0F0F] text-white">
      
      {/* Estilos del scroll morado */}
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar-purple::-webkit-scrollbar { width: 8px; height: 8px; }
        .custom-scrollbar-purple::-webkit-scrollbar-track { background: transparent; border-radius: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb { background-color: #333; border-radius: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb:hover { background-color: #BB86FC; }
      `}} />

      {/* Cabecera Fija */}
      <div className="p-8 pb-6 shrink-0 border-b border-gray-800/50 bg-[#151515]/80 backdrop-blur-md z-10">
        <h1 className="text-3xl font-bold flex items-center">
          <Camera className="mr-3 text-[#BB86FC]" /> Gestión de Personajes
        </h1>
      </div>

      {/* Contenedor Principal con Scroll */}
      <div className="flex-1 overflow-hidden p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
          
          {/* Formulario (Columna Izquierda) */}
          <div className="lg:col-span-4 h-full overflow-y-auto custom-scrollbar-purple pr-2">
            <form onSubmit={handleUpload} className="bg-[#151515] p-6 rounded-2xl border border-gray-800 space-y-4">
              <h2 className="text-lg font-bold mb-4 border-b border-gray-800/50 pb-2">Nuevo Personaje</h2>
              
              <div>
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest">Imagen PNG</label>
                <input type="file" accept="image/png" onChange={(e) => setFile(e.target.files?.[0] || null)} 
                  className="w-full bg-[#1E1E1E] p-3 rounded-xl mt-2 text-sm border border-gray-700 text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#BB86FC]/10 file:text-[#BB86FC] hover:file:bg-[#BB86FC]/20 transition-all" />
              </div>

              <div>
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest mb-2 block">Nombre</label>
                <input type="text" placeholder="Ej: Luffy" value={name} onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#1E1E1E] p-4 rounded-xl outline-none focus:border-[#BB86FC] border border-gray-700 font-medium" />
              </div>

              <div>
                <label className="text-xs text-gray-500 uppercase font-bold tracking-widest mb-2 block">Serie a la que pertenece</label>
                <input type="text" placeholder="Ej: One Piece" value={series} onChange={(e) => setSeries(e.target.value)}
                  className="w-full bg-[#1E1E1E] p-4 rounded-xl outline-none focus:border-[#BB86FC] border border-gray-700 font-medium" />
              </div>

              <button disabled={loading} className="w-full bg-[#BB86FC] text-black font-extrabold py-4 rounded-xl flex items-center justify-center mt-6 hover:bg-white hover:scale-105 transition-all shadow-lg disabled:opacity-50 disabled:hover:scale-100">
                {loading ? <Loader2 className="animate-spin" /> : <><Plus className="mr-2 w-5 h-5" /> Añadir a la base de datos</>}
              </button>
            </form>
          </div>

          {/* Lista de Personajes (Columna Derecha) */}
          <div className="lg:col-span-8 h-full flex flex-col bg-[#151515] rounded-2xl border border-gray-800 overflow-hidden">
            <div className="p-6 border-b border-gray-800/50 bg-[#1A1A1A]">
              <h2 className="text-lg font-bold">Personajes Existentes ({characters.length})</h2>
            </div>
            
            <div className="flex-1 overflow-y-auto custom-scrollbar-purple p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {characters.map(char => (
                  <div key={char.id} className="bg-[#1E1E1E] p-3 rounded-xl border border-gray-700 flex items-center relative group hover:border-[#BB86FC] transition-colors shadow-sm">
                    
                    <div className="relative w-14 h-14 rounded-full overflow-hidden bg-[#252525] shrink-0 border border-gray-600">
                      {char.img_url ? (
                        <Image src={char.img_url} alt={char.name} fill className="object-contain pt-1 scale-110" sizes="56px" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-bold text-gray-500">N/A</div>
                      )}
                    </div>
                    
                    <div className="flex flex-col ml-4 flex-1 overflow-hidden">
                      <span className="text-white font-bold text-sm truncate">{char.name}</span>
                      <span className="text-gray-500 text-[10px] font-bold uppercase tracking-wider truncate">{char.series}</span>
                    </div>

                    <button 
                      onClick={() => deleteCharacter(char.id, char.img_url)} 
                      className="p-2.5 bg-red-500/10 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-500 hover:text-white text-red-500 transition-all ml-2 shrink-0"
                      title="Eliminar personaje"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                
                {characters.length === 0 && !loading && (
                  <div className="col-span-full py-12 text-center text-gray-500 font-medium">
                    No hay personajes registrados todavía.
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}