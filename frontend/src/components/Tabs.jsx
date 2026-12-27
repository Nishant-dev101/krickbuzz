const Tabs = ({ tabs, activeTab, onChange }) => {
  const handleKeyDown = (event, index) => {
    let nextIndex

    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length
    if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length
    }
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = tabs.length - 1
    if (nextIndex === undefined) return

    event.preventDefault()
    onChange(tabs[nextIndex].id)
    const nextTab =
      event.currentTarget.parentElement?.querySelectorAll('[role="tab"]')[
        nextIndex
      ]
    nextTab?.focus()
  }

  return (
    <div
      className="grid grid-cols-5 border-b border-line bg-white"
      role="tablist"
      aria-label="Match sections"
    >
      {tabs.map(({ id, label }, index) => (
        <button
          aria-controls={`panel-${id}`}
          aria-selected={activeTab === id}
          className={`min-w-0 px-1 py-3 text-[11px] font-semibold sm:text-sm ${
            activeTab === id
              ? 'border-b-2 border-boundary text-boundary'
              : 'text-muted hover:text-ink'
          }`}
          id={`tab-${id}`}
          key={id}
          onClick={() => onChange(id)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          role="tab"
          tabIndex={activeTab === id ? 0 : -1}
          type="button"
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export default Tabs
