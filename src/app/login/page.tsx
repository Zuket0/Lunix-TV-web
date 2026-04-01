"use client";

import { useState } from "react";
import { Mail, Lock, LogIn, ArrowLeft } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  const router = useRouter();
  const supabase = createClient();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setErrorMsg("Correo o contraseña incorrectos");
      setIsLoading(false);
    } else {
      router.push("/");
      router.refresh();
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#121212] relative overflow-hidden">
      
      {/* Cabecera / Navegación */}
      <header className="absolute top-0 left-0 right-0 p-6 md:px-12 z-50 flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-2 hover:scale-105 transition-transform">
          <span className="text-white text-2xl md:text-3xl font-extrabold tracking-tight">Lunix</span>
          <span className="text-[#BB86FC] text-2xl md:text-3xl font-extrabold tracking-tight">TV</span>
        </Link>
        <Link href="/" className="flex items-center text-gray-400 hover:text-white transition-colors text-sm font-semibold">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Volver al catálogo
        </Link>
      </header>

      {/* Círculos de luz de fondo */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-[#BB86FC]/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-[#BB86FC]/10 blur-[120px] rounded-full pointer-events-none" />

      {/* Contenedor del Formulario */}
      <div className="w-full max-w-md p-8 md:p-10 bg-[#1A1A1A]/80 backdrop-blur-xl rounded-3xl shadow-2xl z-10 border border-white/10 mt-12">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-black text-white tracking-wider">
            Bienvenido
          </h1>
          <p className="text-gray-400 mt-2 text-sm font-medium">
            Ingresa tus credenciales para continuar
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">Correo Electrónico</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Mail className="h-5 w-5 text-gray-500" />
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full pl-12 pr-4 py-3 border border-gray-700/50 rounded-xl bg-[#252525] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#BB86FC] focus:border-transparent transition-all"
                placeholder="usuario@correo.com"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">Contraseña</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Lock className="h-5 w-5 text-gray-500" />
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full pl-12 pr-4 py-3 border border-gray-700/50 rounded-xl bg-[#252525] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#BB86FC] focus:border-transparent transition-all"
                placeholder="••••••••"
                required
              />
            </div>
          </div>

          <div className="flex justify-end mt-1">
            <button type="button" className="text-sm font-medium text-[#BB86FC] hover:text-[#d3aeff] transition-colors hover:underline">
              ¿Olvidaste tu contraseña?
            </button>
          </div>

          {errorMsg && (
            <p className="text-red-500 text-sm font-semibold text-center bg-red-500/10 py-2 rounded-lg border border-red-500/20">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 border border-transparent rounded-xl shadow-lg text-sm font-bold text-black bg-[#BB86FC] hover:bg-[#a66cf0] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#1A1A1A] focus:ring-[#BB86FC] hover:scale-[1.02] transition-all mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <LogIn className="w-5 h-5" />
            {isLoading ? "Verificando..." : "Ingresar a Lunix"}
          </button>
        </form>
      </div>
    </div>
  );
}