"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { 
  ArrowLeft, Settings, PlayCircle, Subtitles, Lock, Trash2, 
  Loader2, CheckCircle2, AlertCircle, ChevronRight, HeartOff
} from "lucide-react";

export default function SettingsPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [userAuth, setUserAuth] = useState<any>(null);

  // Estados de preferencias
  const [autoplay, setAutoplay] = useState(true);
  const [defaultSubs, setDefaultSubs] = useState(false);

  // Estados de seguridad
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passStatus, setPassStatus] = useState<{type: 'success' | 'error' | null, msg: string}>({type: null, msg: ""});

  // Estados de feedback
  const [showSuccess, setShowSuccess] = useState(false);

  // Estados de eliminación de cuenta
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  useEffect(() => {
    async function loadSettings() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        router.push("/login");
        return;
      }
      setUserAuth(session.user);

      const { data, error } = await supabase
        .from('user_data')
        .select('autoplay_next, default_subtitles')
        .eq('user_id', session.user.id)
        .single();

      if (data) {
        setAutoplay(data.autoplay_next ?? true);
        setDefaultSubs(data.default_subtitles ?? false);
      }
      setIsLoading(false);
    }
    loadSettings();
  }, [router, supabase]);

  const savePreferences = async (newAutoplay: boolean, newSubs: boolean) => {
    if (!userAuth) return;
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('user_data')
        .update({ 
          autoplay_next: newAutoplay,
          default_subtitles: newSubs 
        })
        .eq('user_id', userAuth.id);

      if (error) throw error;
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 2000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassStatus({ type: null, msg: "" });

    if (newPassword.length < 6) {
      setPassStatus({ type: 'error', msg: "La contraseña debe tener al menos 6 caracteres." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassStatus({ type: 'error', msg: "Las contraseñas no coinciden." });
      return;
    }

    setIsSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      setPassStatus({ type: 'error', msg: "Error al actualizar: " + error.message });
    } else {
      setPassStatus({ type: 'success', msg: "Contraseña actualizada correctamente." });
      setNewPassword("");
      setConfirmPassword("");
    }
    setIsSaving(false);
  };

  const clearHistory = async () => {
    if (!confirm("¿Estás seguro de que quieres borrar todo tu historial de reproducción? Esta acción no se puede deshacer.")) return;
    
    setIsSaving(true);
    const { error } = await supabase
      .from('user_data')
      .update({ progress: {} })
      .eq('user_id', userAuth.id);

    if (!error) {
      alert("Historial limpiado correctamente.");
    }
    setIsSaving(false);
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) return;
    setIsSaving(true);

    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: userAuth.email,
        password: deletePassword,
      });

      if (authError) {
        alert("La contraseña es incorrecta. No se pudo verificar tu identidad.");
        setIsSaving(false);
        return;
      }

      await supabase.from('user_data').delete().eq('user_id', userAuth.id);
      await supabase.auth.signOut();
      
      router.push("/");
      router.refresh();
    } catch (err) {
      console.error(err);
      alert("Ocurrió un error al intentar eliminar la cuenta.");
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
    <div className="min-h-screen bg-[#0F0F0F] text-white font-sans selection:bg-[#BB86FC]/30 pb-20">
      <header className="px-6 md:px-12 py-6 flex items-center border-b border-gray-800/50 bg-[#151515]/80 backdrop-blur-md sticky top-0 z-50">
        <button onClick={() => router.push("/")} className="mr-6 p-2 bg-[#1E1E1E] rounded-full hover:bg-[#BB86FC] hover:text-black transition-all">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center">
          <Settings className="w-6 h-6 md:w-8 md:h-8 mr-3 text-[#BB86FC]" />
          Configuración
        </h1>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-10 space-y-8">
        
        {/* SECCIÓN 1: REPRODUCCIÓN */}
        <section className="bg-[#151515] rounded-2xl border border-gray-800 overflow-hidden shadow-xl">
          <div className="p-6 border-b border-gray-800 bg-white/5">
            <h2 className="text-lg font-bold flex items-center text-gray-200">
              <PlayCircle className="w-5 h-5 mr-2 text-[#BB86FC]" /> Preferencias de Reproducción
            </h2>
          </div>
          
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-gray-200">Reproducción automática</p>
                <p className="text-sm text-gray-500">¿Pasar al siguiente episodio automáticamente?</p>
              </div>
              <button 
                onClick={() => { const val = !autoplay; setAutoplay(val); savePreferences(val, defaultSubs); }}
                className={`w-14 h-7 rounded-full relative transition-colors duration-300 ${autoplay ? 'bg-[#BB86FC]' : 'bg-gray-700'}`}
              >
                <div className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all duration-300 ${autoplay ? 'left-8' : 'left-1'}`} />
              </button>
            </div>

            <div className="h-px bg-gray-800 w-full" />

            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-gray-200">Subtítulos automáticos</p>
                <p className="text-sm text-gray-500">Activar subtítulos por defecto si están disponibles.</p>
              </div>
              <button 
                onClick={() => { const val = !defaultSubs; setDefaultSubs(val); savePreferences(autoplay, val); }}
                className={`w-14 h-7 rounded-full relative transition-colors duration-300 ${defaultSubs ? 'bg-[#BB86FC]' : 'bg-gray-700'}`}
              >
                <div className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all duration-300 ${defaultSubs ? 'left-8' : 'left-1'}`} />
              </button>
            </div>
          </div>
        </section>

        {/* SECCIÓN 2: SEGURIDAD */}
        <section className="bg-[#151515] rounded-2xl border border-gray-800 overflow-hidden shadow-xl">
          <div className="p-6 border-b border-gray-800 bg-white/5">
            <h2 className="text-lg font-bold flex items-center text-gray-200">
              <Lock className="w-5 h-5 mr-2 text-[#03DAC6]" /> Seguridad de la cuenta
            </h2>
          </div>
          
          <form onSubmit={handlePasswordChange} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Nueva Contraseña</label>
              <input 
                type="password" 
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-[#1E1E1E] border border-gray-700 rounded-xl px-4 py-3 outline-none focus:border-[#03DAC6] transition-all"
                placeholder="Mínimo 6 caracteres"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Confirmar Contraseña</label>
              <input 
                type="password" 
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-[#1E1E1E] border border-gray-700 rounded-xl px-4 py-3 outline-none focus:border-[#03DAC6] transition-all"
                placeholder="Repite tu contraseña"
              />
            </div>

            {passStatus.msg && (
              <div className={`flex items-center text-sm font-bold p-3 rounded-lg ${passStatus.type === 'success' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                {passStatus.type === 'success' ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <AlertCircle className="w-4 h-4 mr-2" />}
                {passStatus.msg}
              </div>
            )}

            <button 
              type="submit"
              disabled={isSaving || !newPassword}
              className="bg-[#03DAC6] text-black font-black px-6 py-3 rounded-xl hover:bg-white transition-all disabled:opacity-50 text-sm uppercase tracking-wider"
            >
              Actualizar Contraseña
            </button>
          </form>
        </section>

        {/* SECCIÓN 3: GESTIÓN DE DATOS */}
        <section className="bg-[#151515] rounded-2xl border border-gray-800 overflow-hidden shadow-xl">
          <div className="p-6 border-b border-gray-800 bg-white/5">
            <h2 className="text-lg font-bold flex items-center text-gray-200">
              <Trash2 className="w-5 h-5 mr-2 text-orange-500" /> Gestión de Datos
            </h2>
          </div>
          
          <div className="p-6">
            <button 
              onClick={clearHistory}
              className="w-full flex items-center justify-between p-4 rounded-xl border border-gray-800 hover:bg-orange-500/5 hover:border-orange-500/30 transition-all group"
            >
              <div className="text-left">
                <p className="font-bold text-gray-200 group-hover:text-orange-400 transition-colors">Limpiar historial de progreso</p>
                <p className="text-sm text-gray-500">Reinicia el estado de todos tus videos a "No vistos".</p>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-600 group-hover:text-orange-400" />
            </button>
          </div>
        </section>

        {/* SECCIÓN 4: ZONA DE PELIGRO */}
        <section className="bg-[#151515] rounded-2xl border border-red-900/30 overflow-hidden shadow-xl mt-10">
          <div className="p-6 border-b border-red-900/20 bg-red-500/5">
            <h2 className="text-lg font-bold flex items-center text-red-400">
              <HeartOff className="w-5 h-5 mr-2" /> Zona de Peligro
            </h2>
          </div>
          
          <div className="p-6">
            {!showDeleteConfirm ? (
              <button 
                onClick={() => setShowDeleteConfirm(true)}
                className="w-full flex items-center justify-between p-4 rounded-xl border border-red-900/10 hover:bg-red-500/5 hover:border-red-500/30 transition-all group"
              >
                <div className="text-left">
                  <p className="font-bold text-red-400/80 group-hover:text-red-400 transition-colors">Eliminar mi cuenta permanentemente</p>
                  <p className="text-sm text-gray-500">Se borrarán todas tus listas, progreso y datos de acceso.</p>
                </div>
                <ChevronRight className="w-5 h-5 text-red-900/50 group-hover:text-red-400" />
              </button>
            ) : (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl">
                  <p className="text-red-400 font-bold text-sm flex items-center">
                    <AlertCircle className="w-4 h-4 mr-2" /> ¿Estás completamente seguro?
                  </p>
                  <p className="text-gray-400 text-xs mt-1 leading-relaxed">
                    Esta acción es irreversible. Perderás todo tu historial de Lunix TV. 
                    Para confirmar, ingresa tu contraseña actual:
                  </p>
                </div>
                
                <input 
                  type="password"
                  placeholder="Escribe tu contraseña para confirmar"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  className="w-full bg-[#1E1E1E] border border-red-900/30 rounded-xl px-4 py-3 outline-none focus:border-red-500 transition-all text-sm"
                />

                <div className="flex space-x-3 mt-2">
                  <button 
                    onClick={() => { setShowDeleteConfirm(false); setDeletePassword(""); }}
                    className="flex-1 bg-gray-800 text-white font-bold py-3 rounded-xl hover:bg-gray-700 transition-all text-sm"
                  >
                    Cancelar
                  </button>
                  <button 
                    disabled={!deletePassword || isSaving}
                    onClick={handleDeleteAccount}
                    className="flex-1 bg-red-600 text-white font-black py-3 rounded-xl hover:bg-red-500 transition-all disabled:opacity-50 text-sm uppercase tracking-wider"
                  >
                    {isSaving ? "Procesando..." : "Confirmar Borrado"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

      </main>

      {/* Toast de éxito flotante */}
      {showSuccess && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-[#BB86FC] text-black px-6 py-3 rounded-full font-black shadow-2xl flex items-center animate-in slide-in-from-bottom-10">
          <CheckCircle2 className="w-5 h-5 mr-2" /> Preferencias guardadas
        </div>
      )}
    </div>
  );
}