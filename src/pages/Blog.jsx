// src/pages/Blog.jsx
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'

const POSTS = [
  {
    id: 1,
    title: 'FragBeats is live',
    excerpt: 'Gaming clips and beats now have one home. Here is what you can do today.',
    body: [
      'FragBeats is a place for short gaming clips. Upload a video, cut out the best part, choose the game, and pick one of our original beats to play with it.',
      'People can like, comment on, save and share your clip, and follow you for the next one. Your Analytics page shows how each clip is doing.',
      'You can also install FragBeats on your phone: open the browser menu and choose “Add to Home screen”.',
    ],
  },
  {
    id: 2,
    title: 'Why lo-fi and gaming fit together',
    excerpt: 'Steady, wordless music leaves room for the game sound that matters.',
    body: [
      'Lo-fi beats are steady and have no words, so they sit behind a clip without fighting the footsteps, shots and voice chat.',
      'Match the beat to the moment. A slow track suits a patient clutch. Something faster, like Gaming Mode or Synthwave Dreams, suits a quick multi-kill.',
      'On FragBeats the beat plays quieter than your game sound, so the action stays in front.',
    ],
  },
  {
    id: 3,
    title: 'Five ways to make a better clip',
    excerpt: 'Small edits that make people watch to the end.',
    body: [
      '1. Start close to the action. When you upload, move the start past the running and looting before the fight.',
      '2. Keep it short. 15 to 45 seconds is enough for one good moment.',
      '3. Write a title that says what happens: “1v4 with 10 HP” beats “Nice clip”.',
      '4. Export in 720p or 1080p as MP4, so it uploads fast on mobile data. FragBeats makes big videos smaller for you.',
      '5. Share the link in your squad group first. Early likes and comments help others find it.',
    ],
  },
]

function Blog() {
  return (
    <div className="min-h-screen">
      <SEO title="Blog" description="Updates and clip tips from the FragBeats team." url="/blog" />
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl mb-4">Blog</h1>
        <div className="divide-y divide-line">
          {POSTS.map((post) => (
            <article key={post.id} className="py-8">
              <h2 className="text-2xl">{post.title}</h2>
              <p className="text-lg text-muted mt-1.5 mb-4">{post.excerpt}</p>
              <div className="flex flex-col gap-3 leading-relaxed">
                {post.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </div>
            </article>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default Blog
