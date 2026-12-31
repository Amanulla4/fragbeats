import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Send, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { timeAgo } from '../lib/format'
import { commentError, loadPeople } from '../lib/social'
import { supabase } from '../lib/supabase'
import Avatar from './Avatar'
import ReportModal from './ReportModal'
import Verified from './Verified'

function Comment({ comment, person, mine, onReply, onDelete, onReport, small }) {
  return (
    <div className="flex gap-3">
      <Avatar url={person?.avatar_url} name={person?.username} className={small ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm'} />
      <div className="min-w-0 flex-1">
        <div className="text-sm flex items-center gap-1.5">
          {person ? (
            <Link to={`/u/${person.username}`} className="font-semibold truncate hover:text-accent">
              @{person.username}
            </Link>
          ) : (
            <span className="font-semibold">Player</span>
          )}
          {person?.verified && <Verified />}
          <span className="text-muted flex-shrink-0">{timeAgo(comment.created_at)}</span>
        </div>
        <p className="break-words whitespace-pre-line">{comment.text}</p>
        <div className="flex gap-4 text-sm text-muted">
          <button type="button" onClick={onReply} className="py-1.5 font-medium hover:text-ink">
            Reply
          </button>
          {mine ? (
            <button type="button" onClick={onDelete} className="py-1.5 hover:text-danger">
              Delete
            </button>
          ) : (
            <button type="button" onClick={onReport} className="py-1.5 hover:text-ink">
              Report
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// Give it key={clip.id}: it loads once. fill: the list scrolls and the text
// box stays at the bottom (feed). Otherwise it is part of the page.
function Comments({ clip, from, onCount, fill = false }) {
  const { user, profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const [comments, setComments] = useState([])
  const [people, setPeople] = useState({})
  const [status, setStatus] = useState('loading')
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [posting, setPosting] = useState(false)
  const [reporting, setReporting] = useState(null)

  useEffect(() => {
    let active = true

    async function load() {
      const { data, error } = await supabase
        .from('comments')
        .select('id, user_id, text, parent_id, created_at')
        .eq('clip_id', clip.id)
        .order('created_at')
      const names = await loadPeople((data || []).map((row) => row.user_id))
      if (!active) return

      setPeople(names)
      setComments(data || [])
      setStatus(error ? 'error' : 'ready')
    }

    load()
    return () => {
      active = false
    }
  }, [clip.id])

  function show(next) {
    setComments(next)
    onCount?.(next.length)
  }

  async function post(event) {
    event.preventDefault()
    if (!user) {
      navigate('/auth', { state: { from: from || `/clip/${clip.id}` } })
      return
    }

    const value = text.trim()
    if (!value || posting) return
    setPosting(true)

    const { data, error } = await supabase
      .from('comments')
      .insert({ user_id: user.id, clip_id: clip.id, text: value, parent_id: replyTo?.id ?? null })
      .select('id, user_id, text, parent_id, created_at')
      .single()

    if (error) {
      toast.error(commentError(error))
    } else {
      setPeople((prev) => ({ ...prev, [user.id]: profile }))
      show([...comments, data])
      setText('')
      setReplyTo(null)
    }
    setPosting(false)
  }

  // A reply to a reply joins the same thread and names the person.
  function reply(comment) {
    const name = people[comment.user_id]?.username
    setReplyTo({ id: comment.parent_id || comment.id, name })
    setText(comment.parent_id && name ? `@${name} ` : '')
    inputRef.current?.focus()
  }

  async function remove(comment) {
    const { error } = await supabase.from('comments').delete().eq('id', comment.id)
    if (error) toast.error('Could not delete the comment. Try again.')
    else show(comments.filter((item) => item.id !== comment.id && item.parent_id !== comment.id))
  }

  const threads = comments.filter((comment) => !comment.parent_id).reverse()
  const row = (comment, small) => (
    <Comment
      key={comment.id}
      comment={comment}
      person={people[comment.user_id]}
      mine={comment.user_id === user?.id}
      onReply={() => reply(comment)}
      onDelete={() => remove(comment)}
      onReport={() => setReporting(comment)}
      small={small}
    />
  )

  const form = (
    <form onSubmit={post} className={fill ? 'border-t border-line pt-3' : 'mb-6'}>
      {replyTo && (
        <div className="flex items-center justify-between text-sm text-muted">
          <span>Replying to @{replyTo.name || 'player'}</span>
          <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply" className="icon-btn -my-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      <div className="flex gap-2">
        <input
          ref={inputRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onClick={(event) => !user && post(event)}
          readOnly={!user}
          maxLength={500}
          placeholder={user ? 'Write a comment' : 'Log in to comment'}
          aria-label="Comment"
          className="field min-w-0 flex-1"
        />
        <button
          type="submit"
          disabled={posting || (Boolean(user) && !text.trim())}
          aria-label="Post comment"
          className="btn btn-primary !px-3.5"
        >
          <Send className="w-5 h-5" />
        </button>
      </div>
    </form>
  )

  const list = (
    <div className={fill ? 'flex-1 min-h-0 overflow-y-auto overscroll-contain py-3' : ''}>
      {status === 'loading' && <p className="text-muted py-6 text-center">Loading comments…</p>}
      {status === 'error' && <p className="text-muted py-6 text-center">Comments could not be loaded.</p>}
      {status === 'ready' && threads.length === 0 && (
        <p className="text-muted py-6 text-center">No comments yet. Write the first one.</p>
      )}
      <div className="flex flex-col gap-4">
        {threads.map((comment) => (
          <div key={comment.id}>
            {row(comment)}
            <div className="ml-12 flex flex-col gap-2 [&:not(:empty)]:mt-2">
              {comments.filter((item) => item.parent_id === comment.id).map((item) => row(item, true))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  // Their replies go too, and the replies under their comments.
  function hide(userId) {
    const gone = new Set(comments.filter((item) => item.user_id === userId).map((item) => item.id))
    show(comments.filter((item) => !gone.has(item.id) && !gone.has(item.parent_id)))
  }

  const report = reporting && (
    <ReportModal
      comment={reporting}
      person={{ id: reporting.user_id, username: people[reporting.user_id]?.username }}
      onClose={() => setReporting(null)}
      onBlocked={hide}
    />
  )

  return fill ? (
    <div className="flex flex-col h-full min-h-0">
      {list}
      {form}
      {report}
    </div>
  ) : (
    <>
      {form}
      {list}
      {report}
    </>
  )
}

export default Comments
