import { Link } from 'react-router-dom'
import { MapPinOff } from 'lucide-react'
import Empty from '../components/Empty'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'

function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <SEO title="Page not found" url="/404" />
      <Navbar />
      <Empty icon={MapPinOff} title="This page does not exist" text="The link may be old or mistyped.">
        <Link to="/explore" className="btn btn-primary">Explore clips</Link>
        <Link to="/" className="btn">Go home</Link>
      </Empty>
    </div>
  )
}

export default NotFound
