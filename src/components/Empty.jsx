// What a list shows when there is nothing in it, or when loading failed.
function Empty({ icon: Icon, title, text, children }) {
  return (
    <div className="flex flex-col items-center text-center py-16 px-4">
      {Icon && <Icon className="w-9 h-9 text-muted mb-4" strokeWidth={1.5} aria-hidden="true" />}
      <h2 className="text-xl">{title}</h2>
      {text && <p className="text-muted mt-2 max-w-sm">{text}</p>}
      {children && <div className="flex flex-wrap justify-center gap-3 mt-6">{children}</div>}
    </div>
  )
}

export default Empty
