import { BufferGeometry, Float32BufferAttribute, SphereGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Cross sections run from the back of the casting toward the glass.
type Section = readonly [width: number, height: number, z: number, ears?: number, centerY?: number]
const shell: Section[] = [
  [0, 0, -.495], [.19, .17, -.486], [.37, .33, -.454, .06],
  [.53, .47, -.397, .22], [.635, .56, -.311, .49], [.699, .626, -.204, .78],
  [.738, .658, -.083, .96], [.749, .673, .023, 1], [.744, .672, .127, .90],
  [.730, .655, .224, .64], [.708, .626, .302, .31], [.680, .585, .368, .09, .008],
  [.652, .535, .411, .012, .021], [.627, .496, .429, 0, .032],
  [.613, .479, .431, 0, .036], [.603, .469, .419, 0, .036],
]
const rim: Section[] = [
  [.614, .480, .428, 0, .036], [.610, .476, .436, 0, .036],
  [.603, .469, .439, 0, .036], [.597, .463, .433, 0, .036],
]
const glass: Section[] = [
  [.600, .467, .434], [.596, .464, .448], [.587, .457, .464],
  [.570, .444, .482], [.543, .422, .498], [.499, .389, .515],
  [.437, .341, .530], [.354, .276, .543], [.251, .196, .553], [.132, .103, .558], [0, 0, .560],
]

function loft(sections: readonly Section[], count: number, housing = false, glassFace = false) {
  const vertices: number[] = [], uvs: number[] = [], indices: number[] = []
  let previous = 0, previousCount = 0
  for (let row = 0; row < sections.length; row++) {
    const [width, height, z, ear = 0, centerY = 0] = sections[row]
    const start = vertices.length / 3
    const n = width === 0 ? 1 : count
    // The glass is a squircle. The rear shell has softer, more oval corners.
    const exponent = housing ? 2.65 + .75 * Math.max(0, (z - .20) / .231) : 3.40
    for (let i = 0; i < n; i++) {
      const angle = i / count * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle)
      const radius = (Math.abs(c) ** exponent + Math.abs(s) ** exponent) ** (-1 / exponent)
      const nx = c * radius, ny = s * radius
      const x = width * nx * (1 - .037 * ny)
      const earHeight = ny > 0 ? .038 * ear * Math.exp(-(((Math.abs(nx) - .584) / .21) ** 2)) * ny ** 2 : 0
      const crown = housing && ny > 0 ? .030 * ear * ny ** 5 * Math.exp(-((nx / .41) ** 2)) : 0
      const y = height * ny + centerY + earHeight + crown
      vertices.push(x, y + (glassFace ? .036 : 0), z)
      // The display shader draws in planar object coordinates over curved glass.
      uvs.push(x, y)
    }
    if (row > 0) for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      if (previousCount === 1) indices.push(previous, start + j, start + i)
      else if (n === 1) indices.push(previous + i, previous + j, start)
      else indices.push(previous + i, previous + j, start + j, previous + i, start + j, start + i)
    }
    previous = start
    previousCount = n
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

function ear(side: number, compact: boolean) {
  // The hood overlaps the roots in front. This gives each rounded tip its own
  // highlight and a short occlusion line as the companion turns.
  const profile: Section[] = [
    [.23,.214,.431], [.230,.209,.49], [.210,.184,.55], [.181,.156,.614],
    [.147,.129,.679], [.116,.107,.728], [.092,.088,.762], [.068,.067,.785],
    [.044,.046,.800], [.023,.024,.808], [0,0,.811],
  ]
  const shape = loft(profile, compact ? 24 : 40)
  const pos = shape.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getZ(i), height = (y - .431) / .38
    pos.setXYZ(i, pos.getX(i) + side * (.360 + .071 * height), y, -.018 - pos.getY(i) - .044 * height)
  }
  shape.computeVertexNormals()
  return shape
}

export function makeRobotGeometry(compact: boolean) {
  const segments = compact ? 88 : 144
  const hand = new SphereGeometry(1, compact ? 20 : 32, compact ? 14 : 22)
  const position = hand.attributes.position
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    const taper = 1 - y * .105
    position.setXYZ(i, position.getX(i) * .119 * taper, y * .279, position.getZ(i) * .137 * taper)
  }
  hand.computeVertexNormals()
  hand.computeBoundingSphere()
  const casting = [loft(shell, segments, true), ear(-1, compact), ear(1, compact)]
  const housing = mergeGeometries(casting)!
  for (const part of casting) part.dispose()
  return { shell: housing, rim: loft(rim, segments), glass: loft(glass, segments, false, true), hand }
}
