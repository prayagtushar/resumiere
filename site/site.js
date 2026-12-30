// The films play while they are in sight, and stop for anyone who asks for less motion or presses Pause.
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const films = [...document.querySelectorAll('.window')].map((box) => {
  const video = box.querySelector('video')
  const button = document.createElement('button')
  button.className = 'pause'
  button.type = 'button'
  const film = { box, video, button, seen: false, stopped: calm.matches }
  const show = () => {
    button.textContent = film.stopped ? 'Play' : 'Pause'
    box.classList.toggle('stopped', film.stopped)
    if (film.stopped || !film.seen) video.pause()
    else video.play().catch(() => {})
  }
  button.addEventListener('click', () => { film.stopped = !film.stopped; show() })
  box.append(button)
  film.show = show
  show()
  return film
})
const watch = new IntersectionObserver((all) => {
  for (const e of all) {
    const film = films.find((f) => f.video === e.target)
    film.seen = e.isIntersecting
    film.show()
  }
}, { threshold: 0.35 })
films.forEach((f) => watch.observe(f.video))

// The newest version, straight from GitHub. Without an answer the links lead to the page of the latest release.
fetch('https://api.github.com/repos/prayagtushar/resumiere/releases/latest')
  .then((r) => (r.ok ? r.json() : null))
  .then((release) => {
    const image = release?.assets?.find((a) => a.name.endsWith('.dmg'))
    if (!image) return
    const version = release.tag_name.replace(/^v/, '')
    document.querySelectorAll('[data-download]').forEach((a) => (a.href = image.browser_download_url))
    document.querySelectorAll('[data-version]').forEach((e) => (e.textContent = `Version ${version}`))
    document.querySelectorAll('[data-version-short]').forEach((e) => (e.textContent = `Version ${version}, ${Math.round(image.size / 1e6)} MB`))
  })
  .catch(() => {})
