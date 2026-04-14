
export const TYPE_MAP: { [key: string]: string[] } = {
  "movie": ["movie", "pelicula"],
  "serie": ["serie", "tvshow"],
  "anime": ["anime", "animacion"],
};

export const DICTIONARY: Record<string, string> = {
  Action: "Acción", Adventure: "Aventura", Comedy: "Comedia", Drama: "Drama",
  Fantasy: "Fantasía", SciFi: "Ciencia Ficción", Horror: "Terror", Romance: "Romance",
  Mystery: "Misterio", Thriller: "Suspenso", Animation: "Animación", Family: "Familiar",
  Crime: "Crimen", Psychological: "Psicológico", Dramedy: "Comedia Dramática",
  DarkComedy: "Humor Negro", Indie: "Independiente", Epic: "Épica", Melodrama: "Melodrama",
  Anime: "Anime", LiveAction: "Live Action", Isekai: "Isekai", Musical: "Musical",
  Sport: "Deportes", Youth: "Juventud"
};

export const TARGET_GENRES = [
  "Drama", "Action", "Comedy", "SciFi", "Crime", "Romance", "Horror", "Thriller", 
  "Mystery", "Adventure", "Fantasy", "Animation", "Psychological", "Indie", "DarkComedy", 
  "Family", "Musical",
];

export const TARGET_ORIGINS = [
  "Marvel", "DC", "Asiático", "Anime", "Live Action", "Animación"
];

// ============================================================================
// APARIENCIA DE PERFIL
// ============================================================================

export const AVATARS = [
  { id: 1, gradient: "from-[#BB86FC] to-indigo-600" },
  { id: 2, gradient: "from-blue-500 to-cyan-500" },
  { id: 3, gradient: "from-green-500 to-emerald-600" },
  { id: 4, gradient: "from-yellow-400 to-orange-500" },
  { id: 5, gradient: "from-red-500 to-rose-600" },
  { id: 6, gradient: "from-pink-500 to-purple-600" },
  { id: 7, gradient: "from-gray-400 to-gray-700" },
  { id: 8, gradient: "from-teal-400 to-blue-700" },
  { id: 9, gradient: "from-orange-400 to-rose-400" },
  { id: 10, gradient: "from-lime-300 to-teal-500" },
  { id: 11, gradient: "from-fuchsia-400 to-indigo-700" },
  { id: 12, gradient: "from-sky-300 to-blue-600" },
];

export const CHARACTERS = [
  { id: 0, series: "BÁSICO", name: "Ninguno", img: null },
  { id: 1, series: "ONE PIECE", name: "Luffy ", img: "https://vcjcqaoflqprfqodwjyo.supabase.co/storage/v1/object/public/avatars/Luffy.png" },
  { id: 2, series: "ONE PIECE", name: "Zoro", img: "https://vcjcqaoflqprfqodwjyo.supabase.co/storage/v1/object/public/avatars/Zoro-Wano.png" },
  { id: 3, series: "ONE PIECE", name: "Sanji", img: "https://vcjcqaoflqprfqodwjyo.supabase.co/storage/v1/object/public/avatars/Sanji.png" },
  { id: 4, series: "ONE PIECE", name: "Nami", img: "https://vcjcqaoflqprfqodwjyo.supabase.co/storage/v1/object/public/avatars/Nami.png" },
  { id: 5, series: "ONE PIECE", name: "Usopp", img: "https://vcjcqaoflqprfqodwjyo.supabase.co/storage/v1/object/public/avatars/Usopp.png" },
  { id: 6, series: "ONE PIECE", name: "Chopper", img: "https://vcjcqaoflqprfqodwjyo.supabase.co/storage/v1/object/public/avatars/ChopperCry.png" },
  { id: 7, series: "ONE PIECE", name: "Robin", img: "" },
  { id: 8, series: "ONE PIECE", name: "Brook", img: "" },
  { id: 9, series: "ONE PIECE", name: "Franky", img: "" },

  { id: 19, series: "BREAKING BAD", name: "Walter White", img: "https://vcjcqaoflqprfqodwjyo.supabase.co/storage/v1/object/public/avatars/Walter-White.png" },
  { id: 20, series: "BREAKING BAD", name: "Jesse Pinkman", img: "https://vcjcqaoflqprfqodwjyo.supabase.co/storage/v1/object/public/avatars/JessePinkman.png" },
  { id: 21, series: "MALCOLM IN THE MIDDLE", name: "Malcolm", img: "https://vcjcqaoflqprfqodwjyo.supabase.co/storage/v1/object/public/avatars/Malcolm.png" },
  { id: 22, series: "MALCOLM IN THE MIDDLE", name: "Dewey", img: "https://vcjcqaoflqprfqodwjyo.supabase.co/storage/v1/object/public/avatars/Dewey.png" },
];