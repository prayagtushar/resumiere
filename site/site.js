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

// A visitor on Windows is offered the Windows installer, and the Mac's as the other one.
const onWindows = /Windows/.test(navigator.userAgent)
if (onWindows) {
  document.querySelectorAll('[data-os]').forEach((e) => (e.hidden = e.dataset.os !== 'win'))
  document.querySelectorAll('[data-download]').forEach((a) => (a.textContent = a.textContent.replace('for Mac', 'for Windows')))
  document.querySelectorAll('[data-other]').forEach((a) => (a.textContent = 'Also for Mac'))
}

// The newest version, straight from GitHub. Without an answer the links lead to the page of the latest release.
fetch('https://api.github.com/repos/prayagtushar/resumiere/releases/latest')
  .then((r) => (r.ok ? r.json() : null))
  .then((release) => {
    const mac = release?.assets?.find((a) => a.name.endsWith('.dmg'))
    const win = release?.assets?.find((a) => a.name.endsWith('-setup.exe'))
    const [mine, other] = onWindows ? [win, mac] : [mac, win]
    if (other) document.querySelectorAll('[data-other]').forEach((a) => (a.href = other.browser_download_url))
    if (!mine) return
    const version = release.tag_name.replace(/^v/, '')
    document.querySelectorAll('[data-download]').forEach((a) => (a.href = mine.browser_download_url))
    document.querySelectorAll('[data-version]').forEach((e) => (e.textContent = `Version ${version}`))
    document.querySelectorAll('[data-version-short]').forEach((e) => (e.textContent = `Version ${version}, ${Math.round(mine.size / 1e6)} MB`))
  })
  .catch(() => {})

// ——— Motion ———
const still = calm.matches
const root = document.documentElement

// The headline's last words are typed
const typed = document.querySelector('[data-typed]')
if (typed && !still) {
  const words = typed.dataset.typed
  typed.textContent = ''
  let n = 0
  const next = () => {
    typed.textContent = words.slice(0, ++n)
    if (n < words.length) setTimeout(next, 55 + Math.random() * 70)
  }
  setTimeout(next, 750)
}

// The first film tips up as the page moves, and the bar at the top learns where it is
const lead = document.querySelector('.film.lead')
const hero = document.querySelector('.hero')
let waiting = false
const place = () => {
  waiting = false
  if (lead && !still) {
    const r = lead.getBoundingClientRect()
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.62)))
    lead.style.setProperty('--p', p.toFixed(3))
  }
  document.body.classList.toggle('scrolled', scrollY > 8)
  document.body.classList.toggle('past-hero', hero ? hero.getBoundingClientRect().bottom < 120 : false)
}
addEventListener('scroll', () => { if (!waiting) { waiting = true; requestAnimationFrame(place) } }, { passive: true })
addEventListener('resize', place)
place()

// Sections arrive as they are reached
const arriving = [...document.querySelectorAll('.rule, .say, .film:not(.lead), .cell, .steps li, .apart .kicker, .apart h2, .tile, .finale h2, .finale .actions')]
arriving.forEach((e, i) => {
  if (!e.matches('.rule, .film')) e.classList.add('reveal')
  if (e.matches('.tile, .cell, .steps li')) e.style.setProperty('--d', `${([...e.parentNode.children].indexOf(e) % 4) * 0.08}s`)
})
const arrive = new IntersectionObserver((all) => {
  for (const e of all) if (e.isIntersecting) { e.target.classList.add('in'); arrive.unobserve(e.target) }
}, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' })
arriving.forEach((e) => arrive.observe(e))

// The four claims play while they are looked at, and their figures count up
const count = (el) => {
  const to = Number(el.dataset.count), from = Number(el.dataset.from ?? 0), places = Number(el.dataset.decimals ?? 0)
  if (still) return void (el.textContent = to.toFixed(places))
  const t0 = performance.now(), ms = el.dataset.from ? 900 : 1100, wait = el.dataset.from ? 2300 : 0
  el.textContent = from.toFixed(places)
  const step = (now) => {
    const u = Math.min(1, Math.max(0, (now - t0 - wait) / ms)), e = 1 - Math.pow(1 - u, 3)
    el.textContent = (from + (to - from) * e).toFixed(places)
    if (u < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
const playing = new IntersectionObserver((all) => {
  for (const e of all) {
    e.target.classList.toggle('on', e.isIntersecting)
    if (e.isIntersecting && !e.target.dataset.counted) { e.target.dataset.counted = '1'; e.target.querySelectorAll('[data-count]').forEach(count) }
  }
}, { threshold: 0.4 })
document.querySelectorAll('.tile').forEach((t) => {
  playing.observe(t)
  t.addEventListener('pointermove', (e) => { const r = t.getBoundingClientRect(); t.style.setProperty('--mx', `${e.clientX - r.left}px`); t.style.setProperty('--my', `${e.clientY - r.top}px`) })
})

// The eleven pages pass by
const pages = document.querySelector('.pages')
if (pages && !still) {
  const belt = document.createElement('div')
  belt.className = 'belt'
  const own = [...pages.children]
  belt.append(...own, ...own.map((f) => { const c = f.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.removeAttribute('role'); return c }))
  pages.append(belt)
  pages.classList.add('moving')
  pages.removeAttribute('tabindex')
}
