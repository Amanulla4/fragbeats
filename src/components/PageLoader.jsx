import Logo from './Logo'

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center" role="status" aria-label="Loading">
      <Logo className="text-2xl animate-pulse" />
    </div>
  )
}

export default PageLoader
