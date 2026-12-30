// src/pages/Search.jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { SearchX, Search as SearchIcon } from 'lucide-react'
import Avatar from '../components/Avatar'
import ClipCard from '../components/ClipCard'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import Verified from '../components/Verified'
import { GAMES } from '../lib/games'
import { supabase } from '../lib/supabase'

function Search() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState({ term: '', clips: [], creators: [] })

  // These characters have a meaning in a Supabase filter.
  const term = query.replace(/[%_,()*"\\:]/g, ' ').trim()

  useEffect(() => {
    if (!term) return undefined
    let active = true

    const timer = setTimeout(async () => {
      const like = `%${term.replace(/\s+/g, '%')}%`
      const [clips, creators] = await Promise.all([
        supabase
          .from('clips')
          .select('*')
          .not('video_url', 'is', null)
          .or(`title.ilike."${like}",game.ilike."${like}",music.ilike."${like}"`)
          .order('views', { ascending: false })
          .limit(20),
        supabase
          .from('profiles')
          .select('user_id, username, bio, verified, avatar_url')
          .ilike('username', like)
          .limit(20),
      ])
      if (!active) return

      const failed = clips.error || creators.error
      if (failed) console.error('Search error:', failed.message)
      setResults({ term, clips: clips.data || [], creators: creators.data || [], failed: Boolean(failed) })
    }, 300)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [term])

  const searched = Boolean(term)
  const loading = searched && results.term !== term
  const { clips, creators } = results

  return (
    <div className="min-h-screen">
      <SEO title="Search" description="Search gaming clips and creators on FragBeats." url="/search" />
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 md:px-8 pt-24 pb-20 min-h-[70vh]">
        <h1 className="sr-only">Search</h1>
        <div className="relative">
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" aria-hidden="true" />
          <input
            type="search"
            placeholder="Clips, games, beats or creators"
            aria-label="Search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoFocus
            className="field !pl-12 !min-h-14 !text-lg"
          />
        </div>

        {!searched && (
          <div className="mt-8">
            <h2 className="text-xl mb-3">Browse by game</h2>
            <div className="flex flex-wrap gap-2">
              {GAMES.map((game) => (
                <Link key={game} to={`/explore?game=${encodeURIComponent(game)}`} className="btn">{game}</Link>
              ))}
            </div>
          </div>
        )}

        {loading && <p className="text-muted mt-8">Searching…</p>}

        {searched && !loading && clips.length + creators.length === 0 && (
          <Empty
            icon={SearchX}
            title={results.failed ? 'Search did not work' : `No results for “${query.trim()}”`}
            text={results.failed ? 'Check your connection and try again.' : 'Try a shorter or different word.'}
          />
        )}

        {searched && !loading && creators.length > 0 && (
          <section className="mt-8">
            <h2 className="text-2xl mb-3">Creators</h2>
            <ul className="grid sm:grid-cols-2 gap-x-6">
              {creators.map((creator) => (
                <li key={creator.user_id}>
                  <Link to={`/u/${creator.username}`} className="flex items-center gap-3 py-2.5 rounded-lg hover:bg-card -mx-2 px-2">
                    <Avatar url={creator.avatar_url} name={creator.username} className="w-11 h-11 text-lg" />
                    <span className="min-w-0">
                      <span className="block font-semibold truncate">
                        @{creator.username} {creator.verified && <Verified />}
                      </span>
                      {creator.bio && <span className="block text-muted text-sm truncate">{creator.bio}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {searched && !loading && clips.length > 0 && (
          <section className="mt-8">
            <h2 className="text-2xl mb-4">Clips</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-6">
              {clips.map((clip) => <ClipCard key={clip.id} clip={clip} />)}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Search
