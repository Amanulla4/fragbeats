import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Real totals: { creators, clips, views, waiting }, or null until loaded.
export function useSiteStats() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    supabase
      .rpc('get_site_stats')
      .single()
      .then(({ data }) => setStats(data))
  }, [])

  return stats
}
