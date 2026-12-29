import { Component } from 'react'

class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-center px-8" style={{ background: 'var(--bg)' }}>
        <div className="text-5xl mb-4">💥</div>
        <p className="text-white font-black tracking-widest mb-6" style={{ fontFamily: 'monospace' }}>
          SOMETHING BROKE
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="bg-gradient-to-r from-cyan-400 to-purple-500 text-black px-6 py-3 rounded-lg font-black text-sm tracking-widest"
          style={{ fontFamily: 'monospace' }}
        >
          RELOAD
        </button>
      </div>
    )
  }
}

export default ErrorBoundary
