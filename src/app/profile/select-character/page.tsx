"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/utils/supabase/client";
import { AVATARS, CHARACTERS } from "@/lib/constants";
import { 
  ArrowLeft, User, Loader2, Eye
} from "lucide-react";

export default function SelectCharacterPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [userAuth, setUserAuth] = useState<any>(null);
  const [nickname, setNickname] = useState("");
  
  // Estados para Vista previa
  const [tempAvatarId, setTempAvatarId] = useState<number>(1);
  const [tempCharacterId, setTempCharacterId] = useState<number>(0); 

  useEffect(() => {
    async function loadData() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        router.push("/login");
        return;
      }
      setUserAuth(session.user);

      const { data: userRes } = await supabase.from('user_data').select('*').eq('user_id', session.user.id).single();
      
      if (userRes) {
        setNickname(userRes.nickname || "");
        setTempAvatarId(userRes.avatar_id || 1);
        setTempCharacterId(userRes.character_id || 0);
      }
      setIsLoading(false);
    }
    loadData();
  }, [router, supabase]);

  const handleSaveAndExit = async () => {
    if (!userAuth) return;
    setIsSaving(true);
    try {
      await supabase.from('user_data').update({ 
        avatar_id: tempAvatarId,
        character_id: tempCharacterId
      }).eq('user_id', userAuth.id);
      
      router.push("/profile");
    } catch (err) {
      console.error(err);
      setIsSaving(false);
    }
  };

  // Agrupar personajes por serie
  const groupedCharacters = useMemo(() => {
    return CHARACTERS.reduce((groups, char) => {
      if (!groups[char.series]) groups[char.series] = [];
      groups[char.series].push(char);
      return groups;
    }, {} as Record<string, typeof CHARACTERS>);
  }, []);

  const previewColor = AVATARS.find(a => a.id === tempAvatarId)?.gradient || AVATARS[0].gradient;
  const previewChar = CHARACTERS.find(c => c.id === tempCharacterId);
  const previewInitial = nickname ? nickname.charAt(0).toUpperCase() : userAuth?.email ? userAuth.email.charAt(0).toUpperCase() : "U";

  // PRECARGADOR DE IMÁGENES
  useEffect(() => {
    if (CHARACTERS && CHARACTERS.length > 0) {
      CHARACTERS.forEach((char) => {
        if (char.img) {
          const img = new window.Image();
          img.src = char.img;
        }
      });
    }
  }, []);

  if (isLoading) return (
    <div className="min-h-screen bg-[#0F0F0F] flex items-center justify-center">
      <Loader2 className="w-12 h-12 text-[#BB86FC] animate-spin" />
    </div>
  );

  return (
    <div className="h-screen overflow-y-auto custom-scrollbar-purple bg-[#0F0F0F] text-white font-sans selection:bg-[#BB86FC]/30">
      
      {/* SCROLL MORADO */}
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar-purple::-webkit-scrollbar { width: 8px; height: 8px; }
        .custom-scrollbar-purple::-webkit-scrollbar-track { background: transparent; border-radius: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb { background-color: #333; border-radius: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb:hover { background-color: #BB86FC; }
      `}} />

      {/* HEADER */}
      <header className="px-6 md:px-12 py-6 flex items-center border-b border-gray-800/50 bg-[#151515]/80 backdrop-blur-md sticky top-0 z-50">
        <button onClick={() => router.push("/profile")} className="mr-6 p-2 bg-[#1E1E1E] rounded-full hover:bg-[#BB86FC] hover:text-black transition-all">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white flex items-center">
          <User className="w-5 h-5 md:w-7 md:h-7 mr-3 text-gray-400" />
          Escoge tu personaje
        </h1>
      </header>

      <main className="max-w-[1400px] mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 relative">
          
          {/* COLUMNA IZQUIERDA: LISTA DE PERSONAJES POR SERIE */}
          <div className="lg:col-span-8">
            {Object.entries(groupedCharacters).map(([seriesName, characters]) => (
              <div key={seriesName} className="mb-10 w-full">
                
                <h4 className="text-xs font-bold text-gray-200 tracking-wider mb-2 border-b border-gray-800/80 pb-2 uppercase">
                  {seriesName}
                </h4>
                
                {/* Carrusel Horizontal */}
                <div className="flex gap-5 overflow-x-auto custom-scrollbar-purple pb-6 pt-4 px-2 -mx-2">
                  {characters.map((char) => {
                    const isSelected = tempCharacterId === char.id;
                    return (
                      <div key={char.id} className="flex flex-col items-center space-y-3 shrink-0">
                        {/* Botón de Personaje con fix de recorte */}
                        <button 
                          onClick={() => setTempCharacterId(char.id)} 
                          className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-[#1E1E1E] transition-all duration-200 border-[3px] ${
                            isSelected 
                              ? 'border-[#BB86FC] ring-4 ring-[#BB86FC]/20 shadow-[0_0_20px_rgba(187,134,252,0.3)] bg-gray-500/40 scale-105' 
                              : 'border-transparent hover:border-gray-500 opacity-70 hover:opacity-100'
                          }`}
                        >
                          {char.img ? (
                            <Image 
                              src={char.img} 
                              alt={char.name} 
                              fill 
                              className="object-contain pt-2 scale-110 drop-shadow-xl transition-transform group-hover:scale-125" 
                              sizes="112px" 
                            />
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <User className="w-1/2 h-1/2 text-gray-400 drop-shadow-md" />
                            </div>
                          )}
                        </button>
                        
                        {/* Nombre debajo de la burbuja */}
                        <span className={`text-[11px] sm:text-xs font-medium ${isSelected ? 'text-white' : 'text-gray-400'}`}>
                          {char.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* COLUMNA DERECHA: VISTA PREVIA Y COLORES */}
          <div className="lg:col-span-4">
            <div className="sticky top-28 flex flex-col items-center w-full bg-[#151515] p-6 md:p-8 rounded-3xl border border-gray-800 shadow-2xl">
              
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-8 w-full text-left flex items-center">
                <Eye className="w-4 h-4 mr-2" /> Vista Previa
              </h3>
              
              {/* Círculo Gigante de Vista Previa Dinámica */}
              <div className="relative w-48 h-48 md:w-56 md:h-56 rounded-full overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.4)] ring-4 ring-[#252525] transition-all duration-300">
                {/* Fondo Degradado Temporal */}
                <div className={`absolute inset-0 bg-gradient-to-br ${previewColor} transition-all duration-500 ${previewChar?.img ? 'opacity-80' : 'opacity-100'}`} />
                
                {/* Personaje Temporal o Inicial */}
                {previewChar?.img ? (
                  <Image 
                    src={previewChar.img} 
                    alt="Preview Avatar" 
                    fill 
                    className="object-contain pt-3 z-10 drop-shadow-2xl transition-transform duration-500" 
                    sizes="224px"
                  />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-white font-extrabold text-6xl md:text-7xl z-10 drop-shadow-md">
                    {previewInitial}
                  </span>
                )}
              </div>

              {/* Nombre de Perfil */}
              <h2 className="mt-8 text-2xl md:text-3xl font-extrabold text-white truncate w-full px-2 text-center">
                {nickname || userAuth?.email?.split('@')[0] || "Usuario"}
              </h2>
              
              <p className="text-gray-500 text-xs uppercase tracking-widest mt-2 mb-10">
                Así te verás en Lunix TV
              </p>

              {/* SELECTOR DE COLOR */}
              <div className="w-full mb-8 border-t border-gray-800 pt-8">
                <label className="block text-sm font-bold text-gray-400 uppercase tracking-widest mb-4">Color de Fondo</label>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                  {AVATARS.map((avatar) => (
                    <button 
                      key={avatar.id} 
                      onClick={() => setTempAvatarId(avatar.id)} 
                      className={`relative aspect-square rounded-2xl overflow-hidden transition-all duration-200 ${
                        tempAvatarId === avatar.id 
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#151515] scale-105 shadow-lg' 
                          : 'opacity-70 hover:opacity-100 hover:scale-105 hover:ring-2 hover:ring-gray-600'
                      }`}
                    >
                      <div className={`w-full h-full bg-gradient-to-br ${avatar.gradient}`} />
                    </button>
                  ))}
                </div>
              </div>

              {/* BOTONES GUARDAR / CANCELAR */}
              <div className="w-full border-t border-gray-800 pt-6 flex flex-col space-y-4">
                <button 
                  onClick={handleSaveAndExit} 
                  disabled={isSaving} 
                  className="w-full bg-[#BB86FC] text-black font-extrabold py-4 rounded-xl hover:bg-white hover:scale-105 transition-all disabled:opacity-50 flex items-center justify-center text-sm tracking-widest uppercase shadow-[0_0_15px_rgba(187,134,252,0.2)]"
                >
                  {isSaving ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : "Guardar Cambios"}
                </button>
                <button 
                  onClick={() => router.push("/profile")} 
                  disabled={isSaving} 
                  className="w-full bg-transparent text-gray-500 font-bold py-3 rounded-xl hover:text-white transition-colors text-sm tracking-wide"
                >
                  Cancelar
                </button>
              </div>

            </div>
          </div>

        </div>
      </main>
    </div>
  );
}