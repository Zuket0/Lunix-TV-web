"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { 
  ArrowLeft, User, CheckCircle2, Loader2, Camera, Bookmark, PlayCircle, Calendar,
  Film, Tv, Play, CheckCircle, Activity
} from "lucide-react";

const AVATARS = [
  { id: 1, gradient: "from-[#BB86FC] to-indigo-600" },
  { id: 2, gradient: "from-blue-500 to-cyan-500" },
  { id: 3, gradient: "from-green-500 to-emerald-600" },
  { id: 4, gradient: "from-yellow-400 to-orange-500" },
  { id: 5, gradient: "from-red-500 to-rose-600" },
  { id: 6, gradient: "from-pink-500 to-purple-600" },
  { id: 7, gradient: "from-gray-400 to-gray-700" },
  { id: 8, gradient: "from-teal-400 to-blue-700" },
];

const processVideoUrl = (url?: string) => {
  if (!url) return "";
  if (url.includes("dropbox.com")) {
    return url.replace("www.dropbox.com", "dl.dropboxusercontent.com")
              .replace("dropbox.com", "dl.dropboxusercontent.com")
              .replace("dl=0", "raw=1");
  }
  return url;
};

export default function ProfilePage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const [userAuth, setUserAuth] = useState<any>(null);
  const [nickname, setNickname] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState<number>(1);
  
  const [catalog, setCatalog] = useState<any[]>([]);
  const [episodes, setEpisodes] = useState<any[]>([]);
  const [userData, setUserData] = useState<any>(null);

  useEffect(() => {
    async function loadAllData() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        router.push("/login");
        return;
      }
      setUserAuth(session.user);

      const [catRes, epRes, userRes] = await Promise.all([
        supabase.from('catalog').select('id, title, type, videoUrl'),
        supabase.from('episodes').select('catalog_id, video_url'),
        supabase.from('user_data').select('*').eq('user_id', session.user.id).single()
      ]);

      setCatalog(catRes.data || []);
      setEpisodes(epRes.data || []);
      
      if (userRes.data) {
        setUserData(userRes.data);
        setNickname(userRes.data.nickname || "");
        setSelectedAvatar(userRes.data.avatar_id || 1);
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

  const handleSaveProfile = async () => {
    if (!userAuth) return;
    setIsSaving(true);
    try {
      await supabase.from('user_data').update({ 
        nickname: nickname.trim(),
        avatar_id: selectedAvatar 
      }).eq('user_id', userAuth.id);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return (
    <div className="min-h-screen bg-[#0F0F0F] flex items-center justify-center">
      <Loader2 className="w-12 h-12 text-[#BB86FC] animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0F0F0F] text-white font-sans selection:bg-[#BB86FC]/30">
      <header className="px-6 md:px-12 py-6 flex items-center border-b border-gray-800/50 bg-[#151515]/80 backdrop-blur-md sticky top-0 z-50">
        <button onClick={() => router.push("/")} className="mr-6 p-2 bg-[#1E1E1E] rounded-full hover:bg-[#BB86FC] hover:text-black transition-all">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center">
          <User className="w-6 h-6 md:w-8 md:h-8 mr-3 text-[#BB86FC]" />
          Mi Perfil
        </h1>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* PANEL DE ESTADÍSTICAS AMPLIADO */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-[#151515] p-6 md:p-8 rounded-2xl border border-gray-800 shadow-2xl">
              <h3 className="text-base md:text-lg font-bold mb-6 text-[#BB86FC] flex items-center uppercase tracking-widest">
                <Activity className="w-5 h-5 mr-2" /> Mi Progreso
              </h3>
              
              <div className="space-y-8">
                <div className="bg-[#1E1E1E] p-5 md:p-6 rounded-xl border-l-4 border-[#BB86FC]">
                  <p className="text-gray-400 text-xs md:text-sm font-bold uppercase tracking-wider mb-2">Viendo ahora</p>
                  <div className="flex items-center justify-between">
                    <span className="text-4xl font-black">{profileStats.watchingNow}</span>
                    <PlayCircle className="w-8 h-8 text-[#BB86FC] opacity-50" />
                  </div>
                  <p className="text-xs md:text-sm text-gray-500 mt-2 italic">Títulos iniciados sin terminar</p>
                </div>

                <div className="space-y-4">
                  <p className="text-gray-400 text-xs md:text-sm font-bold uppercase tracking-wider border-b border-gray-800 pb-2">Terminadas</p>
                  
                  <div className="flex items-center justify-between p-2 hover:bg-white/5 rounded-lg transition-colors">
                    <div className="flex items-center text-sm md:text-base font-semibold">
                      <Film className="w-5 h-5 mr-3 text-gray-400" /> Películas
                    </div>
                    <span className="bg-[#BB86FC]/10 text-[#BB86FC] px-3 py-1 rounded-full text-sm font-bold">{profileStats.finMovies}</span>
                  </div>

                  <div className="flex items-center justify-between p-2 hover:bg-white/5 rounded-lg transition-colors">
                    <div className="flex items-center text-sm md:text-base font-semibold">
                      <Tv className="w-5 h-5 mr-3 text-gray-400" /> Series
                    </div>
                    <span className="bg-[#03DAC6]/10 text-[#03DAC6] px-3 py-1 rounded-full text-sm font-bold">{profileStats.finSeries}</span>
                  </div>

                  <div className="flex items-center justify-between p-2 hover:bg-white/5 rounded-lg transition-colors">
                    <div className="flex items-center text-sm md:text-base font-semibold">
                      <Play className="w-5 h-5 mr-3 text-gray-400" /> Animes
                    </div>
                    <span className="bg-[#CF6679]/10 text-[#CF6679] px-3 py-1 rounded-full text-sm font-bold">{profileStats.finAnimes}</span>
                  </div>
                </div>

                <div className="pt-6 border-t border-gray-800 flex items-center justify-center text-gray-500 text-xs md:text-sm font-bold uppercase tracking-wider">
                  <Calendar className="w-4 h-4 mr-2" /> Registrado en {userAuth?.created_at ? new Date(userAuth.created_at).toLocaleDateString('es-PE', { month: 'short', year: 'numeric' }) : '-'}
                </div>
              </div>
            </div>
          </div>

          {/* FORMULARIO DE EDICIÓN */}
          <div className="lg:col-span-2 bg-[#151515] p-6 md:p-10 rounded-2xl border border-gray-800 shadow-2xl">
            <div className="mb-10">
              <label className="block text-sm font-bold text-gray-500 uppercase tracking-widest mb-6">Elige tu Avatar</label>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-4">
                {AVATARS.map((avatar) => (
                  <button key={avatar.id} onClick={() => setSelectedAvatar(avatar.id)} className={`relative aspect-square rounded-xl overflow-hidden transition-all duration-300 transform hover:scale-110 ${selectedAvatar === avatar.id ? 'ring-4 ring-[#BB86FC] shadow-lg scale-105' : 'opacity-40 hover:opacity-100 ring-1 ring-gray-700'}`}>
                    <div className={`w-full h-full bg-gradient-to-br ${avatar.gradient} flex items-center justify-center`}><User className="w-1/2 h-1/2 text-white/30" /></div>
                    {selectedAvatar === avatar.id && <div className="absolute inset-0 bg-black/10 flex items-center justify-center"><CheckCircle className="w-1/3 h-1/3 text-white drop-shadow-md" /></div>}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-10">
              <label className="block text-sm font-bold text-gray-500 uppercase tracking-widest mb-3">Nombre de Perfil</label>
              <input type="text" placeholder="¿Cómo quieres que te llamemos?" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={20} className="w-full bg-[#1E1E1E] border border-gray-700 text-white px-5 py-4 rounded-xl outline-none focus:border-[#BB86FC] transition-all text-lg font-bold" />
            </div>

            <div className="mb-10">
              <label className="block text-sm font-bold text-gray-500 uppercase tracking-widest mb-3">Cuenta</label>
              <div className="w-full bg-black/30 border border-gray-800 text-gray-500 px-5 py-4 rounded-xl text-sm font-medium">{userAuth?.email}</div>
            </div>

            <div className="flex items-center space-x-6 border-t border-gray-800 pt-8">
              <button onClick={handleSaveProfile} disabled={isSaving} className="bg-[#BB86FC] text-black font-black px-10 py-4 rounded-xl hover:bg-white hover:scale-105 transition-all disabled:opacity-50 flex items-center shadow-lg uppercase text-sm tracking-widest">
                {isSaving ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : "Actualizar Perfil"}
              </button>
              {showSuccess && <span className="text-[#03DAC6] font-bold flex items-center text-sm animate-pulse"><CheckCircle2 className="w-5 h-5 mr-2" /> ¡Listo!</span>}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}