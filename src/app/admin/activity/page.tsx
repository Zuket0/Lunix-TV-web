import { createClient } from "@/utils/supabase/server";

const resources: Record<string, string> = {
  catalog: "Catálogo",
  episodes: "Episodios",
  characters: "Personajes",
};

export default async function AdminActivityPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("admin_activity")
    .select("id, created_at, actor_id, resource, resource_id, operation, label, previous_visibility, current_visibility")
    .order("id", { ascending: false })
    .limit(100);

  const dateFormat = new Intl.DateTimeFormat("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Lima",
  });

  return (
    <section className="h-full overflow-auto p-6 text-white">
      <h1 className="text-2xl font-bold">Historial de operaciones</h1>
      <p className="mt-2 text-gray-400">Últimos 100 cambios de catálogo, episodios y personajes. Hora de Lima.</p>
      {error ? (
        <p role="alert" className="mt-6 text-red-300">No se pudo cargar el historial.</p>
      ) : !data?.length ? (
        <p className="mt-6 text-gray-400">Todavía no hay operaciones registradas.</p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-gray-400">
              <tr>
                <th className="p-3">Fecha</th>
                <th className="p-3">Operación</th>
                <th className="p-3">Recurso</th>
                <th className="p-3">Actor</th>
              </tr>
            </thead>
            <tbody>
              {data.map(entry => {
                const operation = entry.operation === "INSERT" ? "Creación"
                  : entry.operation === "DELETE" ? "Borrado"
                  : entry.previous_visibility !== entry.current_visibility
                    ? entry.current_visibility ? "Publicación" : "Ocultación"
                    : "Edición";

                return (
                  <tr key={entry.id} className="border-t border-white/10">
                    <td className="whitespace-nowrap p-3">{dateFormat.format(new Date(entry.created_at))}</td>
                    <td className="p-3">{operation}</td>
                    <td className="p-3">{resources[entry.resource]} · {entry.label || entry.resource_id}</td>
                    <td className="break-all p-3 text-gray-400">{entry.actor_id || "Sin sesión de aplicación"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
