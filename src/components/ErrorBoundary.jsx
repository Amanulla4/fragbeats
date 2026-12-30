import { Component } from 'react'
import { TriangleAlert } from 'lucide-react'
import Empty from './Empty'

class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <div className="min-h-screen flex items-center justify-center">
        <Empty icon={TriangleAlert} title="Something broke" text="Reload the page to carry on.">
          <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
            Reload
          </button>
        </Empty>
      </div>
    )
  }
}

export default ErrorBoundary
