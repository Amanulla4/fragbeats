import { supabase } from './supabase'

// Ticked on the sign-up form, saved as soon as the account exists.
let agreedAtSignUp = false
export const rememberAgreement = () => {
  agreedAtSignUp = true
}

export async function agreeToTerms() {
  const { error } = await supabase.rpc('agree_to_terms')
  return error
}

export async function loadStanding() {
  if (agreedAtSignUp) {
    agreedAtSignUp = false
    await agreeToTerms()
  }
  const { data } = await supabase.rpc('get_my_standing')
  return data
}

export async function loadBlocks() {
  const { data, error } = await supabase.rpc('get_my_blocks')
  if (error) throw error
  return data
}

export async function setBlock(userId, on) {
  const { error } = await supabase.rpc('block_user', { p_user: userId, p_on: on })
  return error
}
