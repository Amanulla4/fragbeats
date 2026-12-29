import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://bnwwlupqydjjwcwaapmh.supabase.co'
const supabaseKey = 'sb_publishable_JI9xJslDtky2QESmucC3jQ_eQYdRMKn'

// The link in a password email carries its login (or its error) after the #.
// Supabase may open it on the home page, so send it to the right page before
// the router starts.
if (/[#&](type=recovery|error_code=otp_expired)(&|$)/.test(window.location.hash)) {
  window.history.replaceState(null, '', `/reset-password${window.location.hash}`)
}

export const supabase = createClient(supabaseUrl, supabaseKey)
