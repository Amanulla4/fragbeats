// src/pages/Blog.jsx
import { useState } from 'react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import SEO from '../components/SEO'

const CATEGORIES = ['All', 'Updates', 'Music', 'Creator Tips']

const POSTS = [
  {
    id: 1,
    category: 'Updates',
    title: 'FragBeats is live 🚀',
    excerpt: 'Gaming clips and beats now have one home. Here is what you can do today.',
    body: [
      'FragBeats is a place for short gaming clips. Upload a clip of up to 50 MB, choose the game, and pick one of our original beats to play with it.',
      'People can like, comment on, save and share your clip, and follow you for the next one. Your Analytics page shows how each clip is doing.',
      'You can also install FragBeats on your phone: open the browser menu and choose “Add to Home screen”.',
    ],
    emoji: '🚀',
    color: '#00f5ff',
  },
  {
    id: 2,
    category: 'Music',
    title: 'Why lo-fi and gaming fit together 🎵',
    excerpt: 'Steady, wordless music leaves room for the game sound that matters.',
    body: [
      'Lo-fi beats are steady and have no words, so they sit behind a clip without fighting the footsteps, shots and voice chat.',
      'Match the beat to the moment. A slow track suits a patient clutch. Something faster, like Gaming Mode or Synthwave Dreams, suits a quick multi-kill.',
      'On FragBeats the beat plays quieter than your game sound, so the action stays in front.',
    ],
    emoji: '🎵',
    color: '#bf00ff',
  },
  {
    id: 3,
    category: 'Creator Tips',
    title: 'Five ways to make a better clip 🔥',
    excerpt: 'Small edits that make people watch to the end.',
    body: [
      '1. Start close to the action. Cut the running and looting before the fight.',
      '2. Keep it short. 15 to 45 seconds is enough for one good moment.',
      '3. Write a title that says what happens: “1v4 with 10 HP” beats “Nice clip”.',
      '4. Export in 720p or 1080p as MP4, so it stays under 50 MB and loads fast on mobile data.',
      '5. Share the link in your squad group first. Early likes and comments help others find it.',
    ],
    emoji: '🔥',
    color: '#ff6b35',
  },
]

function Blog() {
  const [activeCategory, setActiveCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState(null)

  const filtered = POSTS.filter(post => {
    const matchCategory = activeCategory === 'All' || post.category === activeCategory
    const matchSearch = post.title.toLowerCase().includes(search.toLowerCase()) ||
      post.excerpt.toLowerCase().includes(search.toLowerCase())
    return matchCategory && matchSearch
  })

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <SEO
        title="Blog"
        description="Updates, gaming tips and music vibes from the FragBeats team."
        url="/blog"
      />
      <Navbar />

      <div className="max-w-5xl mx-auto px-8 pt-32 pb-16">

        {/* Header */}
        <p className="text-cyan-400 text-xs tracking-widest uppercase mb-3">// BLOG</p>
        <h1 className="font-black text-4xl md:text-5xl text-white mb-2" style={{ fontFamily: 'monospace' }}>
          FragBeats Blog 📝
        </h1>
        <p className="text-slate-400 mb-8">Updates, gaming tips and music vibes</p>

        {/* Search */}
        <div className="relative mb-6">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
          <input
            type="text"
            placeholder="Search posts..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full border border-cyan-500/20 rounded-lg pl-12 pr-4 py-3 text-sm outline-none focus:border-cyan-400 transition-colors duration-200 placeholder-slate-600"
            style={{ background: 'var(--card)', color: 'var(--text)' }}
          />
        </div>

        {/* Categories */}
        <div className="flex gap-3 flex-wrap mb-10">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 rounded-lg text-xs font-bold tracking-widest transition-all duration-200 ${activeCategory === cat
                ? 'bg-gradient-to-r from-cyan-400 to-purple-500 text-black'
                : 'bg-[#0b1425] border border-cyan-500/20 text-slate-400 hover:border-cyan-400 hover:text-cyan-400'}`}
              style={{ fontFamily: 'monospace' }}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-4">
          {filtered.map((post) => {
            const open = openId === post.id

            return (
              <article key={post.id} className="bg-[#0b1425] border border-cyan-500/10 rounded-xl">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : post.id)}
                  className="w-full text-left p-6 flex gap-5 items-start"
                >
                  <span className="text-4xl">{post.emoji}</span>
                  <span className="flex-1 min-w-0">
                    <span
                      className="inline-block text-xs px-2 py-1 rounded font-bold mb-3"
                      style={{ background: `${post.color}22`, color: post.color }}
                    >
                      {post.category}
                    </span>
                    <span className="block font-black text-white text-lg mb-2" style={{ fontFamily: 'monospace' }}>
                      {post.title}
                    </span>
                    <span className="block text-slate-400 text-sm">{post.excerpt}</span>
                    <span className="block text-cyan-400 text-xs font-bold mt-3">{open ? 'Close' : 'Read'}</span>
                  </span>
                </button>

                {open && (
                  <div className="px-6 pb-6 max-w-2xl flex flex-col gap-3 text-slate-300 leading-relaxed">
                    {post.body.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                )}
              </article>
            )
          })}
        </div>

        {filtered.length === 0 && (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">📝</div>
            <p className="text-slate-400">No posts found</p>
          </div>
        )}

      </div>
      <Footer />
    </div>
  )
}

export default Blog
