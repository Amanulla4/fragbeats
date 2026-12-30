import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

// Sends one notification to the player's phones. Only the database calls this:
// it adds a secret header, and the database checks that secret again on every
// call below.

const SITE = 'https://fragbeats.vercel.app'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
)

type Device = { endpoint: string; keys: { p256dh: string; auth: string } }

Deno.serve(async (request) => {
  const secret = request.headers.get('x-push-secret')
  if (!secret) return new Response('Not allowed', { status: 403 })

  const { id } = await request.json().catch(() => ({ id: null }))

  // The new pair is only kept when there is none yet.
  const fresh = webpush.generateVAPIDKeys()
  const keys = await supabase.rpc('load_push_keys', {
    p_secret: secret,
    p_public: fresh.publicKey,
    p_private: fresh.privateKey,
  })
  if (keys.error) {
    return new Response('Not allowed', { status: 403 })
  }

  const job = Number.isInteger(id)
    ? await supabase.rpc('get_push_job', { p_secret: secret, p_id: id })
    : { data: null, error: null }
  if (job.error) {
    console.error('Could not load the notification:', job.error.message)
    return new Response('Failed', { status: 500 })
  }
  if (!job.data) return Response.json({ sent: 0 })

  webpush.setVapidDetails(SITE, keys.data.public, keys.data.private)

  const gone: string[] = []
  let sent = 0

  await Promise.all(
    (job.data.devices as Device[]).map(async (device) => {
      try {
        await webpush.sendNotification(device, JSON.stringify(job.data.message), {
          TTL: 24 * 60 * 60,
          urgency: 'high',
          timeout: 10000,
        })
        sent += 1
      } catch (failure) {
        const status = (failure as { statusCode?: number }).statusCode
        // The player removed the app or blocked notifications.
        if (status === 404 || status === 410) gone.push(device.endpoint)
        else console.error('Push failed:', status ?? String(failure))
      }
    }),
  )

  if (gone.length > 0) {
    await supabase.rpc('forget_push_devices', { p_secret: secret, p_endpoints: gone })
  }

  return Response.json({ sent, removed: gone.length })
})
