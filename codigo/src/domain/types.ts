export const CATEGORIES = ['Camisas', 'Polos', 'T-shirts', 'Camisolas', 'Blazers', 'Casacos', 'Fatos', 'Calças clássicas', 'Chinos', 'Jeans', 'Sapatos', 'Sapatilhas', 'Botas', 'Cintos', 'Relógios', 'Acessórios']
export const COLORS = ['Preto', 'Antracite', 'Cinzento', 'Branco', 'Bege', 'Castanho', 'Camel', 'Azul-marinho', 'Azul', 'Azul-claro', 'Verde', 'Caqui', 'Bordô', 'Vermelho', 'Rosa', 'Amarelo', 'Laranja', 'Roxo', 'Multicor']
export const PATTERNS = ['Liso', 'Riscas', 'Xadrez', 'Estampado', 'Texturado', 'Outro']
export const SEASONS = ['Primavera', 'Verão', 'Outono', 'Inverno']
export const FORMALITY = ['Formal', 'Business casual', 'Smart casual', 'Casual elegante', 'Casual']
export const CONDITION = ['Como nova', 'Bom estado', 'Com uso visível', 'Danificada']
export const AVAILABILITY = ['Disponível', 'A lavar', 'Em arranjo', 'Arquivada']

export const PRO_OCCASIONS = ['Angariação de imóveis', 'Reunião com proprietários', 'Reunião com compradores', 'Visitas a apartamentos', 'Visitas a moradias', 'Apresentação de empreendimentos', 'Reuniões profissionais', 'Assinaturas de CPCV', 'Escrituras', 'Eventos e networking']
export const PERSONAL_OCCASIONS = ['Casual diário', 'Almoços e jantares', 'Eventos sociais', 'Fins de semana', 'Férias', 'Ocasiões especiais']

export const RATINGS = {
  porDecidir: 'Por decidir',
  adequada: 'Adequada',
  soOcasioes: 'Adequada só para certas ocasiões',
  pouco: 'Pouco adequada',
  inadequadaPro: 'Inadequada para uso profissional',
  inadequada: 'Inadequada para qualquer uso',
} as const
export type Rating = keyof typeof RATINGS

export const OCCASION_RATINGS = { adequada: 'Adequada', depende: 'Depende', pouco: 'Pouco adequada', inadequada: 'Inadequada' } as const
export type OccasionRating = keyof typeof OCCASION_RATINGS

export const REASONS = ['Demasiado informal', 'Demasiado formal', 'Aspeto demasiado desportivo', 'Corte inadequado', 'Aspeto demasiado clássico', 'Estado de conservação', 'Não transmite a imagem profissional pretendida', 'Inadequada para determinadas ocasiões', 'Outro motivo']

export interface Item {
  id: string
  createdAt: number
  updatedAt: number
  category: string
  color: string
  pattern: string
  brand: string
  model: string
  seasons: string[]
  formality: string
  material: string
  notes: string
  condition: string
  availability: string
  liked: boolean
  waterproof: boolean
  rating: Rating
  reasons: string[]
  otherReason: string
  byOccasion: Record<string, OccasionRating>
}

export interface Photo { id: string; full: Blob; thumb: Blob }

export interface Profile {
  age: string; height: string; weight: string
  topSize: string; trouserSize: string; jacketSize: string; shoeSize: string
  likedColors: string[]; avoidColors: string[]; styles: string[]
  brands: string; budget: string
}

/** Um conjunto guardado nos favoritos. */
export interface Favorite { id: string; occasion: string; style: string; formality: string; pieces: string[] }
/** Um conjunto marcado como usado numa data (AAAA-MM-DD). */
export interface Wear { id: string; date: string; occasion: string; pieces: string[] }
export type Exceptions = Record<string, string[]>

/** Compromisso e escolha de um dia (a chave é a data). */
export interface PlanEntry { occasion: string; note: string; pieces?: string[] }
export interface Journal { favorites: Favorite[]; history: Wear[]; exceptions: Exceptions; plan: Record<string, PlanEntry> }

export const emptyItem = (): Item => ({
  id: '', createdAt: 0, updatedAt: 0, category: '', color: '', pattern: '', brand: '', model: '',
  seasons: [], formality: '', material: '', notes: '', condition: 'Bom estado', availability: 'Disponível',
  liked: false, waterproof: false, rating: 'porDecidir', reasons: [], otherReason: '', byOccasion: {},
})

export const emptyProfile = (): Profile => ({
  age: '', height: '', weight: '', topSize: '', trouserSize: '', jacketSize: '', shoeSize: '',
  likedColors: [], avoidColors: [], styles: [], brands: '', budget: '',
})
