import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import AdminSidebar from "./AdminSidebar";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  
  // Verificar la sesión
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  // Buscar el rol en la bd
  const { data } = await supabase
    .from('user_data')
    .select('role')
    .eq('user_id', user.id)
    .single();

  // Si no es admin, chau
  if (!data || data.role !== 'admin') {
    redirect("/");
  }

  // Si es admin, hola
  return (
    <div className="flex flex-col md:flex-row h-screen bg-[#0F0F0F] text-white overflow-hidden font-sans">
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar-purple::-webkit-scrollbar { width: 8px; height: 8px; }
        .custom-scrollbar-purple::-webkit-scrollbar-track { background: #151515; border-radius: 10px; margin-block: 5px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb { background-color: #333; border-radius: 10px; }
        .custom-scrollbar-purple::-webkit-scrollbar-thumb:hover { background-color: #BB86FC; }
      `}} />
      
      <AdminSidebar />
      
      <main className="flex-1 flex flex-col overflow-hidden">
        {children}
      </main>
    </div>
  );
}