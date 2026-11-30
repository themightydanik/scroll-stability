import type { Mode, Scenario } from './config'

type Log = (kind: 'gallery-filter' | 'gallery-load', detail: string) => void
type Mount = (root: HTMLElement, mode: Mode, log: Log) => void

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, label?: string) {
  const node = document.createElement(tag)
  node.className = className
  if (label) node.textContent = label
  return node
}

function plain(root: HTMLElement) {
  for (let index = 1; index <= 24; index++) {
    const block = element('section', 'plain-block')
    block.append(
      element('h2', '', `Section ${index}`),
      element('p', '', 'Swipe in one direction for several gestures, then reverse. Keep the gesture inside the page and away from the screen edges.'),
    )
    root.append(block)
  }
}

function stabilizedHeight(root: HTMLElement, mode: Mode, onLayout?: () => void) {
  const orientation = matchMedia('(orientation: portrait)')
  let width = NaN
  let portrait: boolean | undefined
  let pending = 0
  function measure() {
    pending = 0
    const nextWidth = document.documentElement.clientWidth
    if (mode === 'mitigation' && nextWidth === width && portrait === orientation.matches) return
    width = nextWidth
    portrait = orientation.matches
    root.style.setProperty('--scene-height', `${window.innerHeight}px`)
    onLayout?.()
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(measure)
  }
  measure()
  window.addEventListener('resize', schedule, { passive: true })
  orientation.addEventListener('change', schedule)
}

const sticky: Mount = (root, mode) => {
  const panels = Array.from({ length: 6 }, (_, index) => {
    const scene = element('section', 'story-scene')
    const panel = element('div', 'story-panel')
    const copy = element('div', 'story-copy')
    copy.append(element('h2', '', `Chapter ${index + 1}`), element('p', '', 'Watch the panel as the browser toolbar moves.'))
    panel.append(copy)
    scene.append(panel)
    root.append(scene)
    return { scene, copy }
  })
  let bounds: Array<{ top: number; travel: number }> = []
  let pending = 0
  function paint() {
    pending = 0
    for (const [index, { copy }] of panels.entries()) {
      const { top, travel } = bounds[index]
      const progress = Math.min(1, Math.max(0, (window.scrollY - top) / travel))
      copy.style.transform = `translateY(${40 * (progress - 0.5)}px)`
      copy.style.opacity = String(0.65 + 0.35 * progress)
    }
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(paint)
  }
  function measure() {
    if (mode === 'effects-disabled') return
    bounds = panels.map(({ scene }) => ({
      top: scene.getBoundingClientRect().top + window.scrollY,
      travel: Math.max(1, scene.offsetHeight - scene.firstElementChild!.clientHeight),
    }))
    schedule()
  }
  stabilizedHeight(root, mode, measure)
  // The controls are outside the scroll corridor, but can resize when a recording starts.
  new ResizeObserver(measure).observe(document.querySelector('#controls')!)
  if (mode !== 'effects-disabled') window.addEventListener('scroll', schedule, { passive: true })
}

const fixed: Mount = root => {
  document.body.classList.add('has-fixed-header')
  const header = element('div', 'fixed-header', 'Fixed viewport header')
  const marker = element('div', 'fixed-marker')
  marker.setAttribute('aria-hidden', 'true')
  root.append(header, marker)
  plain(root)
}

const parallax: Mount = (root, mode) => {
  const stages = Array.from({ length: 8 }, (_, index) => {
    const stage = element('section', 'parallax-stage')
    const layers = ['far', 'middle', 'near'].map(name => element('div', `layer ${name}`))
    const canvas = element('canvas', 'particles')
    stage.append(...layers, canvas, element('h2', '', `Parallax layers · ${index + 1}`))
    root.append(stage)
    return { stage, layers, canvas, context: mode === 'effects-disabled' ? null : canvas.getContext('2d'), top: 0 }
  })
  let width = 1
  let height = 1
  function position() {
    for (const item of stages) item.top = item.stage.getBoundingClientRect().top + scrollY
  }
  function size() {
    width = stages[0].stage.clientWidth
    height = stages[0].stage.clientHeight
    position()
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1_000_000 / Math.max(1, width * height)))
    for (const { canvas, context } of stages) {
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      context?.setTransform(scale, 0, 0, scale, 0, 0)
    }
  }
  stabilizedHeight(root, mode, mode === 'effects-disabled' ? undefined : size)
  if (mode === 'effects-disabled') return
  new ResizeObserver(position).observe(document.querySelector('#controls')!)
  function paint(time: number) {
    for (const { top, layers, context } of stages) {
      const offset = scrollY - top
      if (offset >= height || offset <= -innerHeight) continue
      layers.forEach((layer, index) => {
        layer.style.transform = `translateY(${offset * (index + 1) * 0.12}px)`
      })
      if (context) {
        context.clearRect(0, 0, width, height)
        context.fillStyle = '#e3f98c'
        for (let index = 0; index < 24; index++) {
          context.fillRect((index * 137 + time / 150) % width, (index * 61 + offset * 0.08) % height, 3, 3)
        }
      }
    }
    requestAnimationFrame(paint)
  }
  requestAnimationFrame(paint)
}

const categories = ['Coast', 'Desert', 'Forest']
const palettes = [
  ['#164950', '#9cc7ce', '#e3f98c'], ['#b75d43', '#f0c38d', '#fcf0aa'], ['#28483b', '#73926f', '#d8e894'],
]

const gallery: Mount = (root, _mode, log) => {
  const filters = element('label', 'gallery-filter', 'Category ')
  const select = element('select', '')
  select.add(new Option('All categories', 'all'))
  categories.forEach(name => select.add(new Option(name, name)))
  filters.append(select)
  const grid = element('div', 'gallery-grid')
  const more = element('button', '', 'Load 12 more')
  let count = 48
  root.append(filters, grid, more)
  function card(index: number) {
    const category = index % categories.length
    const [dark, light, accent] = palettes[category]
    const figure = element('figure', 'gallery-card')
    const image = element('img', '')
    image.width = 480
    image.height = 300
    image.loading = 'lazy'
    image.decoding = 'async'
    image.alt = ''
    const art = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><path fill="${light}" d="M0 0h480v300H0z"/><circle fill="${accent}" cx="${70 + index * 73 % 340}" cy="90" r="44"/><path fill="${dark}" d="M0 300V200L115 110l175 105 90-65 100 57v93Z"/></svg>`
    image.src = 'data:image/svg+xml,' + encodeURIComponent(art)
    figure.append(image, element('figcaption', '', `${categories[category]} · Study ${index + 1}`))
    return figure
  }
  function append(from: number, to: number) {
    const fragment = document.createDocumentFragment()
    for (let index = from; index < to; index++) {
      if (select.value === 'all' || select.value === categories[index % categories.length]) fragment.append(card(index))
    }
    grid.append(fragment)
  }
  select.addEventListener('change', () => {
    log('gallery-filter', select.value)
    grid.replaceChildren()
    append(0, count)
  })
  more.addEventListener('click', () => {
    const previous = count
    count += 12
    log('gallery-load', String(count))
    append(previous, count)
    // Keep keyboard focus on the next newly appended result.
    const first = grid.children[grid.children.length - (select.value === 'all' ? 12 : 4)] as HTMLElement
    first.tabIndex = -1
    first.focus({ preventScroll: true })
  })
  append(0, count)
}

export const mounts: Record<Scenario, Mount> = {
  baseline: plain, 'sticky-story': sticky, 'fixed-overlays': fixed, parallax, 'dynamic-gallery': gallery,
}
