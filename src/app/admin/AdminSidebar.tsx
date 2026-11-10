"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Library, ArrowLeft, LayoutDashboard, Menu, X, Clock, Users, PenTool, History } from "lucide-react";

export default function AdminSidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

const menuItems = [
  { name: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard },
  { name: "Análisis de Enlaces", path: "/admin/checker", icon: Activity },
  { name: "Catálogo", path: "/admin/catalog", icon: Library },
  { name: "Borradores", path: "/admin/drafts", icon: PenTool },
  { name: "Personajes", path: "/admin/characters", icon: Users },
  { name: "Historial", path: "/admin/activity", icon: History },
  { name: "Sincronizar Subs", path: "/admin/subtitles", icon: Clock },
];

  return (
    <>
      {/* CABECERA MOVIL */}
      <div className="md:hidden flex items-center justify-between bg-[#151515] p-4 border-b border-gray-800 shrink-0">
        <div className="flex items-center space-x-2">
          <LayoutDashboard className="w-6 h-6 text-[#BB86FC]" />
          <span className="text-xl font-extrabold tracking-tight">Lunix <span className="text-[#BB86FC]">Admin</span></span>
        </div>
        <button onClick={() => setIsOpen(true)} className="p-2 text-gray-400 hover:text-white transition-colors">
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* FONDO OSCURO */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/70 z-[100] md:hidden" onClick={() => setIsOpen(false)} />
      )}

      {/* BARRA LATERAL */}
      <aside className={`fixed inset-y-0 left-0 z-[101] w-64 bg-[#151515] border-r border-gray-800 flex flex-col transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${isOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="h-20 flex items-center justify-between px-6 border-b border-gray-800 shrink-0">
          <div className="flex items-center space-x-2">
            <LayoutDashboard className="w-6 h-6 text-[#BB86FC]" />
            <span className="text-xl font-extrabold tracking-tight">Lunix <span className="text-[#BB86FC]">Admin</span></span>
          </div>
          <button onClick={() => setIsOpen(false)} className="md:hidden p-1 text-gray-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto custom-scrollbar-purple">
          {menuItems.map((item) => {
            const isActive = pathname.startsWith(item.path);
            const Icon = item.icon;
            
            return (
              <Link 
                key={item.path} 
                href={item.path}
                onClick={() => setIsOpen(false)}
                className={`flex items-center space-x-3 px-4 py-3 rounded-lg font-bold transition-all ${
                  isActive 
                    ? 'bg-[#BB86FC]/10 text-[#BB86FC]' 
                    : 'text-gray-400 hover:bg-[#1E1E1E] hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-gray-800 shrink-0">
          <Link href="/" className="flex items-center justify-center space-x-2 w-full py-3 rounded-lg text-sm font-bold text-gray-400 hover:bg-[#1E1E1E] hover:text-white transition-all">
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a Lunix TV</span>
          </Link>
        </div>
      </aside>
    </>
  );
}