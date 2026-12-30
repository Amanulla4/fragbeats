// Serves /clip/:id. WhatsApp and other apps do not run the page's JavaScript,
// so the title and picture of the clip are written into the HTML here.
const API = 'https://bnwwlupqydjjwcwaapmh.supabase.co/rest/v1'
const KEY = 'sb_publishable_JI9xJslDtky2QESmucC3jQ_eQYdRMKn'

const escape = (text) =>
  String(text).replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`)

async function query(path) {
  const response = await fetch(`${API}/${path}`, {
    headers: { apikey: KEY },
    signal: AbortSignal.timeout(3000),
  })
  if (!response.ok) throw new Error(`Supabase answered ${response.status}`)
  const [row] = await response.json()
  return row
}

async function loadClip(id) {
  if (!/^\d{1,15}$/.test(id)) return null

  const clip = await query(`clips?id=eq.${id}&select=title,game,user_id,thumbnail_url`)
  if (!clip) return null

  const creator = await query(`profiles?user_id=eq.${clip.user_id}&select=username`)
  return { ...clip, username: creator?.username }
}

export function addPreview(html, clip, url) {
  const title = escape(clip.title || 'Gaming clip')
  const by = clip.username ? ` by @${clip.username}` : ''
  const description = escape(`${clip.game || 'Gaming'} clip${by} on FragBeats`)

  const values = {
    'og:type': 'video.other',
    'og:url': escape(url),
    'og:title': title,
    'og:description': description,
    'twitter:url': escape(url),
    'twitter:title': title,
    'twitter:description': description,
    description,
  }
  if (clip.thumbnail_url) {
    values['og:image'] = escape(clip.thumbnail_url)
    values['twitter:image'] = escape(clip.thumbnail_url)
  }

  let page = html.replace(/<title>[^<]*<\/title>/, () => `<title>${title} | FragBeats</title>`)
  for (const [name, value] of Object.entries(values)) {
    page = page.replace(
      new RegExp(`(<meta (?:property|name)="${name}" content=")[^"]*`),
      (_, start) => start + value
    )
  }

  // These describe the general FragBeats picture.
  return clip.thumbnail_url ? page.replace(/\s*<meta property="og:image:[^>]*>/g, '') : page
}

export async function GET(request) {
  const { origin, searchParams } = new URL(request.url)
  const id = searchParams.get('id') || ''

  const [page, clip] = await Promise.all([
    fetch(`${origin}/index.html`),
    loadClip(id).catch((error) => {
      console.error('Clip preview:', error.message)
      return null
    }),
  ])
  if (!page.ok) return new Response('Please reload the page.', { status: 502 })

  const html = await page.text()
  return new Response(clip ? addPreview(html, clip, `${origin}/clip/${id}`) : html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400',
    },
  })
}
