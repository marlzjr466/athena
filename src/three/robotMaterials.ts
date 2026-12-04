import { DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, MeshPhysicalMaterial, MeshStandardMaterial, RGBAFormat, Vector4 } from 'three'

// A small linear-radiance studio panorama. It is sampled only by the robot's
// PBR materials, so it never paints the transparent window or lights a VRM.
function studioReflection() {
  const width = 256, height = 128, pixels = new Uint16Array(width * height * 4)
  for (let j = 0; j < height; j++) {
    const latitude = (j + .5) / height * Math.PI - Math.PI / 2
    const y = Math.sin(latitude), horizontal = Math.cos(latitude)
    for (let i = 0; i < width; i++) {
      const longitude = ((i + .5) / width - .5) * Math.PI * 2
      const x = Math.cos(longitude) * horizontal, z = Math.sin(longitude) * horizontal
      const sky = .075 + .26 * Math.max(y, 0)
      const softbox = 3.2 * Math.exp(-((x + .55) ** 2 * 5 + (y - .78) ** 2 * 19 + (z - .25) ** 2 * 4))
      const strip = 3.5 * Math.exp(-((x - .62) ** 2 * 15 + (y - .55) ** 2 * 65 + (z - .55) ** 2 * 13))
      const bounce = 1.55 * Math.exp(-((y + .86) ** 2 * 10 + (z - .15) ** 2 * 1.3))
      const k = (j * width + i) * 4
      pixels[k] = DataUtils.toHalfFloat(sky * .80 + softbox + strip + bounce * .006)
      pixels[k + 1] = DataUtils.toHalfFloat(sky + softbox * 1.05 + strip * 1.08 + bounce * .92)
      pixels[k + 2] = DataUtils.toHalfFloat(sky * 1.28 + softbox * 1.10 + strip * 1.17 + bounce * 1.18)
      pixels[k + 3] = 0x3c00
    }
  }
  const map = new DataTexture(pixels, width, height, RGBAFormat, HalfFloatType)
  map.name = 'Athena studio reflections'
  map.mapping = EquirectangularReflectionMapping
  map.minFilter = map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

const displayShader = /* glsl */ `
  varying vec2 vDisplay;
  varying vec3 vDisplayView;
  uniform vec4 robotEyes;   // left/right opening, width, arch
  uniform vec4 robotGaze;   // gaze x/y and independent eye slopes
  uniform vec4 robotMouth;  // width, height, smile curvature, hollow centre
  uniform vec4 robotLight;  // cheeks, brightness, left/right eye offsets

  float roundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  float eyeDistance(vec2 uv, float side, float opening, float slope, float offset) {
    vec2 p = uv - vec2(side * .224, .111 + offset) - robotGaze.xy;
    float w = .105 * robotEyes.z;
    float h = max(.012, .104 * opening);
    float nx = clamp(p.x / w, -1.0, 1.0);
    p.y -= slope * p.x + robotEyes.w * (.38 - nx * nx);
    return roundedBox(p, vec2(w, h), min(min(w, h) * .96, .038));
  }
  float cheekDistance(vec2 uv) {
    vec2 p = vec2(abs(uv.x), uv.y) - vec2(.376, -.099);
    p.x += p.y * .45;
    p.x = abs(p.x) - .021;
    return roundedBox(p, vec2(.008, .026), .007);
  }
  vec3 screenEmission(vec2 uv) {
    float eyes = min(eyeDistance(uv, -1., robotEyes.x, robotGaze.z, robotLight.z),
                     eyeDistance(uv,  1., robotEyes.y, robotGaze.w, robotLight.w));
    vec2 p = uv - vec2(robotGaze.x * .30, -.146 + robotGaze.y * .18);
    float width = robotMouth.x, height = robotMouth.y;
    float nx = clamp(p.x / width, -1.0, 1.0);
    p.y -= robotMouth.z * (nx * nx - .44);
    vec2 ellipse = p / vec2(width, height);
    float mouth = (length(ellipse) - 1.) * max(length(ellipse), .001) / max(length(ellipse / vec2(width, height)), .001);
    if (robotMouth.w > .001) mouth = max(mouth, (robotMouth.w - length(ellipse)) * min(width, height));
    float distanceToLight = min(eyes, mouth);
    float cheeks = cheekDistance(uv);
    float aa = max(.0008, fwidth(distanceToLight) * .66);
    float ink = 1. - smoothstep(-aa, aa, distanceToLight);
    float cheekInk = (1. - smoothstep(-aa, aa, cheeks)) * robotLight.x;
    // Selective bloom is evaluated on the glass around the emitting pixels.
    // This needs no offscreen framebuffer and cannot spill onto the desktop.
    float mouthHalo = (length(p / (vec2(width, height) + .026)) - 1.) * .078 + .024;
    float glowDistance = max(min(eyes, mouthHalo), 0.);
    float halo = exp(-glowDistance * 63.) + .22 * exp(-glowDistance * 24.);
    halo += .75 * robotLight.x * exp(-max(cheeks, 0.) * 78.);
    float core = max(ink, cheekInk);
    float phosphor = smoothstep(.0, .024, -distanceToLight);
    return robotLight.y * (vec3(.003, .220, .310) * halo + core * mix(vec3(.34,.92,1.), vec3(.57,.99,1.02), phosphor));
  }
  vec3 reflectedCard(vec2 uv) {
    vec2 p = uv - vec2(.301, .310) - vDisplayView.xy * .13;
    vec2 card = vec2(dot(p, vec2(.903, -.430)), dot(p, vec2(.430, .903)));
    card.y += 1.25 * card.x * card.x;
    float edge = length(card / vec2(.204, .050));
    vec2 highlight = (card - vec2(.078, .021)) / vec2(.086, .034);
    float sheen = exp(-dot(highlight, highlight));
    float reflection = (1. - smoothstep(.88, 1.05, edge)) * (.19 + .40 * smoothstep(-.19, .12, card.x) + .75 * sheen);
    return vec3(.105, .165, .211) * reflection;
  }
`

function ceramicLight(material: MeshPhysicalMaterial, housing: boolean) {
  material.onBeforeCompile = shader => {
    const varyings = 'varying vec3 vCeramicNormal;\nvarying vec3 vCeramicPosition;\n'
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\nvCeramicNormal = normal; vCeramicPosition = position;')
    shader.fragmentShader = varyings + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 n = normalize(vCeramicNormal);
      float underside = smoothstep(.35, .96, -n.y);
      float tip = ${housing ? 'smoothstep(.675, .795, vCeramicPosition.y) * smoothstep(.23, .39, abs(vCeramicPosition.x))' : '0.'};
      diffuseColor.rgb *= mix(vec3(1.), vec3(.045,.90,1.), underside * .94);
      diffuseColor.rgb *= mix(vec3(1.), vec3(.44,.99,1.), tip * .82);
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(.002,.45,.65) * (underside + tip * .40);
      totalEmissiveRadiance += vec3(.42,.48,.54) * smoothstep(.22,.94,n.y);
    `).replace('#include <tonemapping_fragment>', `
      #include <tonemapping_fragment>
      // The cyan backlight transmits through the thin lower ceramic edge.
      // Its thickness and falloff follow the casting in object space.
      float lateral = smoothstep(.62, .995, abs(n.x)) * (1. - .55 * max(n.z, 0.));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.13,.255,.32), lateral * ${housing ? '.75' : '.35'});
      float along = -vCeramicPosition.y / ${housing ? '.673' : '.279'};
      float skirt = smoothstep(${housing ? '.66, .87' : '.23, .92'}, along);
      float edge = smoothstep(${housing ? '.865, .995' : '.76, .99'}, along);
      vec3 transmitted = mix(vec3(.065,.49,.62), vec3(.095,1.,1.), edge);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, transmitted, skirt * ${housing ? '.95' : '.82'});
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.39,.99,1.), tip * .76);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.96,.98,1.), smoothstep(.12,.86,n.y) * (1. - tip) * .46);
    `)
  }
  material.customProgramCacheKey = () => housing ? 'pearl-housing' : 'pearl-paddle'
}

export function makeRobotMaterials() {
  const environment = studioReflection()
  const pearl = new MeshPhysicalMaterial({ name: 'Pearl ceramic', color: '#f4f9ff', envMap: environment,
    envMapIntensity: .86, metalness: .16, roughness: .34, clearcoat: .24, clearcoatRoughness: .31 })
  const hand = pearl.clone()
  hand.name = 'Pearl paddles'
  hand.emissive.set('#13cbdc')
  hand.emissiveIntensity = 0
  ceramicLight(pearl, true)
  ceramicLight(hand, false)
  const rim = new MeshStandardMaterial({ name: 'Cyan light seal', color: '#239bae', emissive: '#07e9ff', emissiveIntensity: .86,
    metalness: .38, roughness: .23, envMap: environment, envMapIntensity: .32, toneMapped: false })
  const display = new MeshPhysicalMaterial({ name: 'Smoked display glass', color: '#040d14', envMap: environment,
    envMapIntensity: .42, metalness: .05, roughness: .31, specularIntensity: .25, clearcoat: .14, clearcoatRoughness: .27, toneMapped: false })
  const uniforms = {
    robotEyes: { value: new Vector4(1, 1, 1, 0) },
    robotGaze: { value: new Vector4(0, 0, 0, 0) },
    robotMouth: { value: new Vector4(.114, .036, .046, 0) },
    robotLight: { value: new Vector4(0, 1, 0, 0) },
  }
  display.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDisplay; varying vec3 vDisplayView;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvDisplay = uv;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDisplayView = normalize((vec4(normalize(-mvPosition.xyz), 0.) * modelViewMatrix).xyz);')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + displayShader)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += screenEmission(vDisplay) + reflectedCard(vDisplay);')
  }
  return { pearl, hand, rim, display, uniforms, dispose() {
    pearl.dispose(); hand.dispose(); rim.dispose(); display.dispose(); environment.dispose()
  } }
}
