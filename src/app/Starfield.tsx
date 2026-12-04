import { useEffect, useRef } from 'react'

interface Star {
  x: number
  y: number
  radius: number
  opacity: number
  phase: number
  drift: number
}

function range(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function fallingStar(start: number, width: number, height: number, shooting: boolean) {
  const direction = Math.random() < .75 ? 1 : -1
  return {
    start,
    x: width * range(.08, .88),
    y: height * range(.02, shooting ? .54 : .83),
    dx: direction * (shooting ? range(160, 265) : range(32, 83)),
    dy: shooting ? range(90, 185) : range(57, 127),
    duration: shooting ? range(1.25, 2.15) : range(.75, 1.48),
    trail: shooting ? range(.3, .48) : range(.24, .42),
    opacity: shooting ? .74 : range(.33, .55),
    lineWidth: shooting ? 1.25 : range(.65, .95),
  }
}

interface FallingStarLane {
  shooting: boolean
  next: number
  star?: ReturnType<typeof fallingStar>
}

export function Starfield({ reducedMotion, economy }: { reducedMotion: boolean; economy: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = canvas.current
    const context = element?.getContext('2d')
    if (!element || !context) return

    const preferReduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const interval = 1000 / (economy ? 20 : 30)
    let width = 0, height = 0
    let timer = 0, frame = 0, last = 0, elapsed = 0
    let stars: Star[] = []
    const lanes: FallingStarLane[] = Array.from({ length: economy ? 1 : 2 }, (_, index) => ({
      shooting: false,
      next: index * .85 + range(.45, 1.05),
    }))
    lanes.push({ shooting: true, next: range(1.9, 3.6) })

    function draw(still: boolean) {
      if (!context || !width || !height) return
      context.clearRect(0, 0, width, height)
      for (const star of stars) {
        const y = (star.y * height + elapsed * star.drift) % height
        const x = (star.x * width + elapsed * star.drift * .45) % width
        const twinkle = still ? 1 : .78 + .22 * Math.sin(star.phase + elapsed * (.48 + star.drift * .15))
        context.globalAlpha = star.opacity * twinkle
        context.fillStyle = star.drift > 3 ? '#ffffff' : '#c1c1c1'
        context.beginPath()
        context.arc(x, y, star.radius, 0, Math.PI * 2)
        context.fill()
      }
      context.globalAlpha = 1
      if (still) return
      for (const lane of lanes) {
        if (!lane.star && elapsed >= lane.next) lane.star = fallingStar(elapsed, width, height, lane.shooting)
        const star = lane.star
        if (!star) continue

        const progress = (elapsed - star.start) / star.duration
        if (progress >= 1) {
          lane.star = undefined
          lane.next = elapsed + (lane.shooting ? range(3.8, 8.5) : range(.55, 2.4))
          continue
        }
        if (progress <= 0) continue
        const x = star.x + progress * star.dx
        const y = star.y + progress * star.dy
        const tail = Math.min(progress, star.trail)
        const tailX = x - tail * star.dx
        const tailY = y - tail * star.dy
        const trail = context.createLinearGradient(tailX, tailY, x, y)
        trail.addColorStop(0, '#e7e7e700')
        trail.addColorStop(.72, '#e7e7e76b')
        trail.addColorStop(1, '#ffffffe0')
        context.globalAlpha = star.opacity * Math.sin(Math.PI * progress)
        context.strokeStyle = trail
        context.lineWidth = star.lineWidth
        context.beginPath()
        context.moveTo(tailX, tailY)
        context.lineTo(x, y)
        context.stroke()
      }
      context.globalAlpha = 1
    }

    const still = () => reducedMotion || preferReduced.matches
    const schedule = () => { timer = window.setTimeout(() => { frame = requestAnimationFrame(tick) }, interval - 9) }
    function tick(now: number) {
      if (document.hidden || still()) return
      if (last) elapsed += Math.min((now - last) / 1000, .1)
      last = now
      draw(false)
      schedule()
    }
    const stop = () => { window.clearTimeout(timer); cancelAnimationFrame(frame); last = 0 }
    const sync = () => {
      stop()
      if (document.hidden) return
      draw(still())
      if (!still()) schedule()
    }
    const resize = () => {
      const bounds = element.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return
      width = bounds.width
      height = bounds.height
      const density = Math.min(340, Math.max(62, Math.round(width * height / (economy ? 6800 : 4550))))
      const scale = Math.min(window.devicePixelRatio || 1, 1.35, 1800 / width, 1200 / height)
      element.width = Math.max(1, Math.round(width * scale))
      element.height = Math.max(1, Math.round(height * scale))
      context.setTransform(element.width / width, 0, 0, element.height / height, 0, 0)
      stars = Array.from({ length: density }, () => {
        const depth = Math.random() ** 2
        return { x: Math.random(), y: Math.random(), radius: .48 + depth * .9, opacity: .21 + depth * .50, drift: .5 + depth * 4, phase: range(0, 2 * Math.PI) }
      })
      for (const lane of lanes) lane.star = undefined
      sync()
    }
    resize()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('resize', resize)
    preferReduced.addEventListener('change', sync)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('resize', resize)
      preferReduced.removeEventListener('change', sync)
      element.width = element.height = 1
    }
  }, [reducedMotion, economy])

  return <canvas className="app-starfield" ref={canvas} aria-hidden="true" />
}
