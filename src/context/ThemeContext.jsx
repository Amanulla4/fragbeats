import { createContext, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext()

function savedTheme() {
  try {
    return localStorage.getItem('fragbeats-theme') !== 'light'
  } catch {
    return true
  }
}

export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(savedTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('light-mode', !isDark)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', isDark ? '#0b0e20' : '#f4f6fd')
    try {
      localStorage.setItem('fragbeats-theme', isDark ? 'dark' : 'light')
    } catch {
      // Private mode: the theme lasts until the tab closes.
    }
  }, [isDark])

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme: () => setIsDark((dark) => !dark) }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
