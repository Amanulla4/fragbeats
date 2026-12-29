// src/components/CommentModal.jsx
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { timeAgo } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { commentError } from '../lib/social'
import Avatar from './Avatar'

function CommentModal({ clip, onClose }) {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const toast = useToast()

  const [comments, setComments] = useState([])
  const [people, setPeople] = useState({})
  const [loading, setLoading] = useState(true)
  const [newComment, setNewComment] = useState('')
  const [posting, setPosting] = useState(false)

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase
        .from('comments')
        .select('*')
        .eq('clip_id', clip.id)
        .order('created_at', { ascending: false })
      const rows = data || []

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, username, verified, avatar_url')
        .in('user_id', [...new Set(rows.map((row) => row.user_id))])
      if (!active) return

      setPeople(Object.fromEntries((profiles || []).map((row) => [row.user_id, row])))
      setComments(rows)
      setLoading(false)
    }

    load()
    return () => {
      active = false
    }
  }, [clip.id])

  async function handleSubmit() {
    if (!user) {
      navigate('/auth', { state: { from: `/clip/${clip.id}` } })
      return
    }

    const text = newComment.trim()
    if (!text || posting) return
    setPosting(true)

    const { data, error } = await supabase
      .from('comments')
      .insert({ user_id: user.id, clip_id: clip.id, text })
      .select()
      .single()

    if (error) {
      toast.error(commentError(error))
    } else {
      setPeople((prev) => ({ ...prev, [user.id]: prev[user.id] || profile }))
      setComments((prev) => [data, ...prev])
      setNewComment('')
    }
    setPosting(false)
  }

  const getUsername = (userId) => people[userId]?.username || 'player'

  return (
    <div className="fixed inset-0 z-[60] flex items-end md:items-center justify-center px-4 pb-4 md:pb-0">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-[#0b1425] border border-cyan-500/20 rounded-xl overflow-hidden z-10">

        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-cyan-500/10">
          <div>
            <h3 className="font-black text-sm tracking-widest text-white" style={{ fontFamily: 'monospace' }}>
              COMMENTS ({comments.length})
            </h3>
            <p className="text-slate-500 text-xs mt-0.5">{clip.game} • {clip.title}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 rounded-full border border-cyan-500/20 flex items-center justify-center text-slate-400 hover:border-cyan-400 hover:text-cyan-400 transition-all duration-200"
          >
            ✕
          </button>
        </div>

        {/* Comments list */}
        <div className="max-h-72 overflow-y-auto p-4 flex flex-col gap-4">
          {loading && (
            <div className="flex flex-col gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-3 animate-pulse">
                  <div className="w-8 h-8 rounded-full bg-cyan-500/10 flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-2.5 bg-cyan-500/10 rounded w-1/4" />
                    <div className="h-2.5 bg-cyan-500/10 rounded w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && comments.length === 0 && (
            <div className="text-center py-8">
              <p className="text-slate-600 text-xs tracking-widest">NO COMMENTS YET</p>
              <p className="text-slate-700 text-xs mt-1">Be the first to drop one 👇</p>
            </div>
          )}

          {!loading && comments.map((comment) => (
            <div key={comment.id} className="flex gap-3">
              <Avatar
                url={people[comment.user_id]?.avatar_url}
                name={getUsername(comment.user_id)}
                className="w-8 h-8 text-xs"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  {people[comment.user_id] ? (
                    <button
                      className="text-cyan-400 text-xs font-bold hover:text-cyan-300 transition-colors"
                      onClick={() => navigate(`/u/${people[comment.user_id].username}`)}
                    >
                      @{people[comment.user_id].username}
                    </button>
                  ) : (
                    <span className="text-cyan-400 text-xs font-bold">
                      @{getUsername(comment.user_id)}
                    </span>
                  )}
                  {people[comment.user_id]?.verified && <span className="text-xs">✅</span>}
                  <span className="text-slate-600 text-xs">{timeAgo(comment.created_at)}</span>
                </div>
                <p className="text-slate-300 text-sm leading-relaxed break-words">{comment.text}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Input */}
        <div className="p-4 border-t border-cyan-500/10 flex gap-3">
          <input
            type="text"
            placeholder={user ? 'Drop a comment...' : 'Login to comment...'}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            readOnly={!user}
            onClick={() => !user && handleSubmit()}
            maxLength={500}
            aria-label="Comment"
            className="min-w-0 flex-1 bg-[#040810] border border-cyan-500/20 rounded-lg px-4 py-2 text-white text-sm outline-none focus:border-cyan-400 transition-colors duration-200 placeholder-slate-600 disabled:opacity-50"
          />
          <button
            onClick={handleSubmit}
            disabled={posting || (user && !newComment.trim())}
            className="bg-gradient-to-r from-cyan-400 to-purple-500 text-black px-4 py-2 rounded-lg font-black text-xs tracking-widest hover:brightness-110 transition-all duration-200 disabled:opacity-50"
            style={{ fontFamily: 'monospace' }}
          >
            {posting ? '...' : 'POST'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default CommentModal
