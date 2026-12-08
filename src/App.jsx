import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import {
  Search, Plus, Gamepad2, Calendar, Disc, Cloud,
  ExternalLink, CheckCircle2, Trash2, Filter, Clock,
  ShoppingBag, Sparkles, X
} from 'lucide-react'

const PLATFORMS = ['PS5', 'PS4', 'PC', 'Nintendo Switch', 'Nintendo Switch 2', 'Xbox Series X/S', 'Xbox 360', 'Outro']
const STATUS_OPTIONS = ['Jogando', 'Backlog', 'Zerado', 'Abandonado']

export default function App() {
  const [library, setLibrary] = useState([])
  const [loadingLibrary, setLoadingLibrary] = useState(true)

  // Filtros da biblioteca
  const [filterFormat, setFilterFormat] = useState('Todos')
  const [filterPlatform, setFilterPlatform] = useState('Todas')
  const [filterStatus, setFilterStatus] = useState('Todos')
  const [filterLicense, setFilterLicense] = useState('Todas')

  // Busca na API (IGDB + Wikidata)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)

  // Modal / Formulário de cadastro
  const [selectedGame, setSelectedGame] = useState(null)
  const [formPlatform, setFormPlatform] = useState('PS5')
  const [formFormat, setFormFormat] = useState('Digital')
  const [formStore, setFormStore] = useState('')
  const [formStatus, setFormStatus] = useState('Backlog')
  const [formLastPlayed, setFormLastPlayed] = useState('')
  const [formPurchasedAt, setFormPurchasedAt] = useState('')
  const [formHasPurchased, setFormHasPurchased] = useState(true)
  const [formIsPsPlus, setFormIsPsPlus] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchLibrary()
  }, [])

  async function fetchLibrary() {
    setLoadingLibrary(true)
    const { data, error } = await supabase
      .from('user_library')
      .select(`
        *,
        games (*)
      `)
      .order('last_played_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })

    if (!error && data) {
      setLibrary(data)
    }
    setLoadingLibrary(false)
  }

  async function handleSearch(e) {
    e.preventDefault()
    if (searchQuery.trim().length < 2) return
    setSearching(true)
    setSearchResults([])

    const { data, error } = await supabase.functions.invoke('search-game', {
      body: { query: searchQuery }
    })

    if (!error && data?.results) {
      setSearchResults(data.results)
    } else {
      alert('Erro ao buscar: ' + (error?.message || JSON.stringify(data) || 'Falha de conexão'))
    }
    setSearching(false)
  }

  function openAddModal(game) {
    setSelectedGame(game)
    setFormPlatform('PS5')
    setFormFormat('Digital')
    setFormStore('')
    setFormStatus('Backlog')
    setFormLastPlayed('') // Inicia em branco ("Sem data") por padrão
    setFormPurchasedAt('')
    setFormHasPurchased(true)
    setFormIsPsPlus(false)
  }

  async function handleSaveGame(e) {
    e.preventDefault()
    if (!selectedGame) return

    if (!formHasPurchased && !formIsPsPlus) {
      alert('Selecione pelo menos um tipo de aquisição (Licença adquirida e/ou PS Plus mensal).')
      return
    }

    setSaving(true)

    try {
      // 1. Garante que o jogo existe na tabela global 'games' (upsert por igdb_id)
      const { data: gameRecord, error: gameError } = await supabase
        .from('games')
        .upsert(
          {
            igdb_id: selectedGame.igdb_id,
            wikidata_qid: selectedGame.wikidata_qid,
            title: selectedGame.title,
            developer: selectedGame.developer,
            publisher: selectedGame.publisher,
            release_date: selectedGame.release_date,
            cover_url: selectedGame.cover_url
          },
          { onConflict: 'igdb_id' }
        )
        .select()
        .single()

      if (gameError) throw gameError

      // 2. Insere a cópia pessoal na 'user_library'
      const { error: libError } = await supabase.from('user_library').insert({
        game_id: gameRecord.id,
        platform: formPlatform,
        format: formFormat,
        store_or_media: formStore || null,
        status: formStatus,
        last_played_at: formLastPlayed || null,
        purchased_at: formPurchasedAt || null,
        has_purchased_license: formHasPurchased,
        is_ps_plus_monthly: formIsPsPlus
      })

      if (libError) throw libError

      setSelectedGame(null)
      setSearchResults([])
      setSearchQuery('')
      fetchLibrary()
    } catch (err) {
      alert('Erro ao salvar jogo: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  async function markPlayedToday(entryId) {
    const today = new Date().toISOString().split('T')[0]
    await supabase
      .from('user_library')
      .update({ last_played_at: today })
      .eq('id', entryId)
    fetchLibrary()
  }

  async function clearLastPlayed(entryId) {
    await supabase
      .from('user_library')
      .update({ last_played_at: null })
      .eq('id', entryId)
    fetchLibrary()
  }

  async function updateStatus(entryId, newStatus) {
    await supabase
      .from('user_library')
      .update({ status: newStatus })
      .eq('id', entryId)
    fetchLibrary()
  }

  async function deleteEntry(entryId) {
    if (!confirm('Remover este registro da sua biblioteca?')) return
    await supabase.from('user_library').delete().eq('id', entryId)
    fetchLibrary()
  }

  const filteredLibrary = library.filter((item) => {
    if (filterFormat !== 'Todos' && item.format !== filterFormat) return false
    if (filterPlatform !== 'Todas' && item.platform !== filterPlatform) return false
    if (filterStatus !== 'Todos' && item.status !== filterStatus) return false
    if (filterLicense === 'Comprado' && !item.has_purchased_license) return false
    if (filterLicense === 'PSPlus' && !item.is_ps_plus_monthly) return false
    if (filterLicense === 'Ambos' && !(item.has_purchased_license && item.is_ps_plus_monthly)) return false
    return true
  })

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      {/* Cabeçalho */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="w-7 h-7 text-indigo-400" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">Meu Catálogo de Jogos</h1>
              <p className="text-xs text-slate-400">IGDB + Wikidata • {library.length} registros</p>
            </div>
          </div>

          {/* Barra de Busca */}
          <form onSubmit={handleSearch} className="flex gap-2 w-full sm:w-96">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar jogo para adicionar..."
                className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-medium transition"
            >
              {searching ? '...' : 'Buscar'}
            </button>
          </form>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-6 space-y-8">
        {/* Resultados da Busca */}
        {searchResults.length > 0 && (
          <section className="bg-slate-900/90 border border-indigo-500/40 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-indigo-300">
                Resultados encontrados ({searchResults.length})
              </h2>
              <button
                onClick={() => setSearchResults([])}
                className="text-xs text-slate-400 hover:text-white"
              >
                Fechar busca
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {searchResults.map((game) => (
                <div
                  key={game.igdb_id}
                  className="flex gap-3 bg-slate-800/80 p-3 rounded-lg border border-slate-700/70"
                >
                  {game.cover_url ? (
                    <img
                      src={game.cover_url}
                      alt={game.title}
                      className="w-16 h-22 object-cover rounded shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-22 bg-slate-700 rounded flex items-center justify-center shrink-0">
                      <Gamepad2 className="w-6 h-6 text-slate-500" />
                    </div>
                  )}

                  <div className="flex flex-col justify-between flex-1 min-w-0">
                    <div>
                      <h3 className="font-semibold text-sm truncate" title={game.title}>
                        {game.title}
                      </h3>
                      <p className="text-xs text-slate-400 truncate">
                        {game.developer || 'Estúdio desconhecido'}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        <span className="text-[10px] bg-slate-700 px-1.5 py-0.5 rounded text-slate-300">
                          IGDB #{game.igdb_id}
                        </span>
                        {game.wikidata_qid && (
                          <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 px-1.5 py-0.5 rounded">
                            {game.wikidata_qid}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => openAddModal(game)}
                      className="mt-2 w-full flex items-center justify-center gap-1 bg-indigo-600 hover:bg-indigo-500 text-xs font-medium py-1.5 rounded transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> Adicionar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Filtros da Biblioteca */}
        <section className="flex flex-wrap items-center gap-3 bg-slate-900 p-3 rounded-xl border border-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 mr-1">
            <Filter className="w-4 h-4" /> Filtros:
          </div>

          <select
            value={filterPlatform}
            onChange={(e) => setFilterPlatform(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs"
          >
            <option value="Todas">Todas as Plataformas</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={filterFormat}
            onChange={(e) => setFilterFormat(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs"
          >
            <option value="Todos">Físico e Digital</option>
            <option value="Físico">Apenas Físico</option>
            <option value="Digital">Apenas Digital</option>
          </select>

          <select
            value={filterLicense}
            onChange={(e) => setFilterLicense(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs"
          >
            <option value="Todas">Todas as Licenças</option>
            <option value="Comprado">Licença Adquirida</option>
            <option value="PSPlus">PS Plus Mensal</option>
            <option value="Ambos">Comprado + PS Plus</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs"
          >
            <option value="Todos">Todos os Status</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </section>

        {/* Grade da Biblioteca */}
        {loadingLibrary ? (
          <p className="text-center text-slate-400 py-12 text-sm">Carregando sua coleção...</p>
        ) : filteredLibrary.length === 0 ? (
          <div className="text-center py-16 bg-slate-900/50 rounded-xl border border-dashed border-slate-800">
            <Gamepad2 className="w-10 h-10 text-slate-600 mx-auto mb-2" />
            <p className="text-slate-400 text-sm">
              Nenhum jogo encontrado com esses filtros.
            </p>
          </div>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredLibrary.map((entry) => {
              const g = entry.games
              return (
                <article
                  key={entry.id}
                  className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-700 transition"
                >
                  <div className="flex gap-3.5 p-4">
                    {g?.cover_url ? (
                      <img
                        src={g.cover_url}
                        alt={g.title}
                        className="w-20 h-28 object-cover rounded-lg shrink-0 shadow"
                      />
                    ) : (
                      <div className="w-20 h-28 bg-slate-800 rounded-lg flex items-center justify-center shrink-0">
                        <Gamepad2 className="w-7 h-7 text-slate-600" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-base leading-snug line-clamp-2">{g?.title}</h3>
                        <button
                          onClick={() => deleteEntry(entry.id)}
                          className="text-slate-500 hover:text-rose-400 shrink-0"
                          title="Remover registro"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-xs text-slate-400 truncate">
                        {g?.developer || '—'} {g?.publisher ? `• ${g.publisher}` : ''}
                      </p>

                      {entry.purchased_at && (
                        <p className="text-[11px] text-slate-400 flex items-center gap-1">
                          <ShoppingBag className="w-3 h-3 text-slate-500" />
                          Comprado em: {new Date(entry.purchased_at + 'T00:00:00').toLocaleDateString('pt-BR')}
                        </p>
                      )}

                      {/* Badges de Plataforma, Formato e Licenças */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-xs font-medium bg-indigo-950 text-indigo-300 border border-indigo-800/70 px-2 py-0.5 rounded">
                          {entry.platform}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs bg-slate-800 text-slate-200 px-2 py-0.5 rounded border border-slate-700">
                          {entry.format === 'Físico' ? (
                            <Disc className="w-3 h-3 text-amber-400" />
                          ) : (
                            <Cloud className="w-3 h-3 text-sky-400" />
                          )}
                          {entry.format}
                          {entry.store_or_media ? ` (${entry.store_or_media})` : ''}
                        </span>
                        {entry.has_purchased_license && (
                          <span className="text-[11px] bg-emerald-950/80 text-emerald-300 border border-emerald-800/70 px-2 py-0.5 rounded">
                            Adquirido
                          </span>
                        )}
                        {entry.is_ps_plus_monthly && (
                          <span className="inline-flex items-center gap-1 text-[11px] bg-amber-950/80 text-amber-300 border border-amber-700/70 px-2 py-0.5 rounded">
                            <Sparkles className="w-3 h-3" /> PS Plus Mensal
                          </span>
                        )}
                      </div>

                      {/* Identificadores Globais */}
                      <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-400">
                        <span>IGDB: #{g?.igdb_id}</span>
                        {g?.wikidata_qid && (
                          <a
                            href={`https://www.wikidata.org/wiki/${g.wikidata_qid}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 text-emerald-400 hover:underline"
                          >
                            {g.wikidata_qid} <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Rodapé do Card: Última vez jogado e Status */}
                  <div className="bg-slate-950/60 border-t border-slate-800/80 px-4 py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs text-slate-300 flex-wrap">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {entry.last_played_at
                          ? new Date(entry.last_played_at + 'T00:00:00').toLocaleDateString('pt-BR')
                          : 'Sem data'}
                      </span>
                      <button
                        onClick={() => markPlayedToday(entry.id)}
                        className="ml-1 text-[11px] bg-slate-800 hover:bg-slate-700 text-indigo-300 px-2 py-0.5 rounded border border-slate-700 transition"
                        title="Registrar que jogou hoje"
                      >
                        Joguei hoje
                      </button>
                      {entry.last_played_at && (
                        <button
                          onClick={() => clearLastPlayed(entry.id)}
                          className="text-[11px] text-slate-500 hover:text-slate-300 px-1 py-0.5"
                          title="Marcar como Sem data"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <select
                      value={entry.status}
                      onChange={(e) => updateStatus(entry.id, e.target.value)}
                      className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs shrink-0"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </article>
              )
            })}
          </section>
        )}
      </main>

      {/* Modal de Cadastro */}
      {selectedGame && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveGame}
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex gap-3 items-center border-b border-slate-800 pb-3">
              {selectedGame.cover_url && (
                <img
                  src={selectedGame.cover_url}
                  alt={selectedGame.title}
                  className="w-12 h-16 object-cover rounded"
                />
              )}
              <div>
                <h3 className="font-bold text-base">{selectedGame.title}</h3>
                <p className="text-xs text-slate-400">
                  {selectedGame.developer} {selectedGame.wikidata_qid ? `• ${selectedGame.wikidata_qid}` : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Plataforma</label>
                <select
                  value={formPlatform}
                  onChange={(e) => setFormPlatform(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Formato</label>
                <select
                  value={formFormat}
                  onChange={(e) => setFormFormat(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="Digital">Digital</option>
                  <option value="Físico">Físico</option>
                </select>
              </div>
            </div>

            {/* Tipo de Aquisição / Licença (permite marcar ambos) */}
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-xl p-3 space-y-2">
              <span className="block text-xs font-medium text-slate-300">
                Origem da Licença (pode marcar ambas)
              </span>
              <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formHasPurchased}
                  onChange={(e) => setFormHasPurchased(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-700 text-indigo-500 focus:ring-indigo-500"
                />
                <span>Licença adquirida (comprado)</span>
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsPsPlus}
                  onChange={(e) => setFormIsPsPlus(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-700 text-amber-500 focus:ring-amber-500"
                />
                <span>Jogo mensal da PS Plus</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Loja ou Mídia (opcional)</label>
                <input
                  type="text"
                  value={formStore}
                  onChange={(e) => setFormStore(e.target.value)}
                  placeholder="Ex: PSN, Blu-ray"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Status</label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-400 flex items-center gap-1">
                    <ShoppingBag className="w-3.5 h-3.5" /> Compra (opcional)
                  </label>
                  {formPurchasedAt && (
                    <button
                      type="button"
                      onClick={() => setFormPurchasedAt('')}
                      className="text-[11px] text-indigo-400 hover:underline"
                    >
                      Limpar
                    </button>
                  )}
                </div>
                <input
                  type="date"
                  value={formPurchasedAt}
                  onChange={(e) => setFormPurchasedAt(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2 text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Última jogatina
                  </label>
                  {formLastPlayed ? (
                    <button
                      type="button"
                      onClick={() => setFormLastPlayed('')}
                      className="text-[11px] text-indigo-400 hover:underline"
                    >
                      Sem data
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-500">Sem data</span>
                  )}
                </div>
                <input
                  type="date"
                  value={formLastPlayed}
                  onChange={(e) => setFormLastPlayed(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedGame(null)}
                className="px-4 py-2 rounded-lg text-sm bg-slate-800 hover:bg-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg text-sm bg-indigo-600 hover:bg-indigo-500 font-medium flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar na Biblioteca'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}