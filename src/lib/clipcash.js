import { supabase } from './supabase'

export const AMOUNTS = [10, 20, 50, 100]
// UPI apps take at most this much from a QR code that was saved as a picture.
export const MAX_AMOUNT = 2000

export const isUpiId = (text) => /^[a-z0-9._-]{2,64}@[a-z][a-z0-9]{1,30}$/i.test(text.trim())

// Many UPI IDs are the phone number of the person, like 9876543210@ybl
export const showsPhoneNumber = (text) => /^(\+?91)?[6-9]\d{9}(-\d+)?@/.test(text.trim())

export const rupees = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`

// The link inside every UPI QR code.
export const upiLink = ({ upi_id, payee_name }, amount) =>
  `upi://pay?pa=${upi_id}&pn=${encodeURIComponent(payee_name)}&am=${amount}&cu=INR&tn=FragBeats`

export async function loadSupport(clipId) {
  const { data, error } = await supabase.rpc('get_support', { p_clip: clipId })
  if (error) throw error
  return data
}

// The QR code as a picture that a UPI app can open from the gallery.
export async function qrPicture(link) {
  const { encode } = await import('uqr')
  const { data, size } = encode(link, { ecc: 'M', border: 4 })
  const scale = Math.floor(720 / size)
  const canvas = document.createElement('canvas')
  canvas.width = size * scale
  canvas.height = size * scale
  const context = canvas.getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#000'
  data.forEach((row, y) =>
    row.forEach((dark, x) => dark && context.fillRect(x * scale, y * scale, scale, scale))
  )
  return canvas.toDataURL('image/png')
}
