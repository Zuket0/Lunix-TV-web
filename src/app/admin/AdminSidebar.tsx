"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Library, ArrowLeft, LayoutDashboard } from "lucide-react";

export default function AdminSidebar() {
  const pathname = usePathname();

  const menuItems = [
    { name: "Análisis de Enlaces", path: "/admin/checker", icon: Activity },
    { name: "Catálogo", path: "/admin/catalog", icon: Library },
  ];

  return (
    <aside className="w-64 bg-[#151515] border-r border-gray-800 flex flex-col shrink-0">
      <div className="h-20 flex items-center px-6 border-b border-gray-800 shrink-0">
        <div className="flex items-center space-x-2">
          <LayoutDashboard className="w-6 h-6 text-[#BB86FC]" />
          <span className="text-xl font-extrabold tracking-tight">Lunix <span className="text-[#BB86FC]">Admin</span></span>
        </div>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto custom-scrollbar-purple">
        {menuItems.map((item) => {
          const isActive = pathname.startsWith(item.path);
          const Icon = item.icon;
          
          return (
            <Link 
              key={item.path} 
              href={item.path}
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
  );
}