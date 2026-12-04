// Paint a full 3D sphere. The reference's moving contour is carried by
// the thin surface membrane so a strong pulse cannot flatten its outline.
export const floatingOrbVertex = /* glsl */ `
varying vec3 vNormal, vEye;
void main() {
  vec4 eye = modelViewMatrix * vec4(position, 1.);
  vNormal = normalMatrix * normal;
  vEye = -eye.xyz;
  gl_Position = projectionMatrix * eye;
}
`

export const floatingOrbFragment = /* glsl */ `
varying vec3 vNormal, vEye;
uniform float uTime, uSpin, uAudio, uThinking, uListening, uSpeaking, uWork;
uniform float uTool, uWake, uSuccess, uFailure, uGlow, uTexture, uMotion;
uniform vec4 uBands;

float line(float d, float width) {
  float aa = max(fwidth(d), .001);
  return 1. - smoothstep(width, width + aa, abs(d));
}
float band(float angle) {
  vec4 weights = .5 + .5 * cos(angle - vec4(0., 1.570796, 3.141593, 4.712389));
  return dot(uBands, weights * weights) * .5;
}
float contour(float a, float phase, float bend) {
  return bend * (.72 + .28 * cos(2. * a + .81 * phase)) *
    (.54 * sin(5. * a - 1.5 * phase) + .30 * sin(9. * a + phase + .6 * sin(3. * a + phase)) +
     .13 * sin(15. * a - 1.6 * phase));
}

void main() {
  vec3 n = normalize(vNormal), view = normalize(vEye);
  float facing = clamp(dot(n, view), 0., 1.);
  float r = sqrt(max(0., 1. - facing * facing));
  float a = atan(n.y, n.x + .00001);
  float t = uTime * .78 + uSpin * .15;
  float idle = (1. - max(max(uThinking, uSpeaking), max(uListening, uWork))) * uMotion;
  float breath = .5 + .5 * sin(uTime * 1.55);
  float angularAudio = band(a);
  float voice = uSpeaking * (.10 + .90 * uAudio);
  float shade = max(0., dot(n, normalize(vec3(-.43, .57, .76))));
  float volume = pow(facing, .67);
  vec3 deep = vec3(.006, .024, .034);
  vec3 lit = vec3(.045, .205, .239);
  vec3 body = mix(deep, lit, pow(shade, 2.) * volume * (.88 + idle * .22 * breath));
  // A cool, broad reflection and a darker falloff keep the solid volume readable.
  float reflection = pow(max(0., dot(n, normalize(vec3(-.44, .49, .91)))), 14.);
  body += vec3(.075, .22, .24) * reflection * volume;
  body += vec3(.006, .027, .035) * pow(shade, 2.) * uListening;

  float bend = .024 + .025 * uThinking + .025 * uWork + .07 * voice + .025 * uWake;
  float fold = .895 + contour(a, t, bend);
  float fineFold = .942 + contour(a + .19, t + 1.12, bend * .67);
  float lightAngle = .40 + .60 * pow(.5 + .5 * cos(a - 2.06), 1.3);
  float membrane = smoothstep(.83, .965, r) * (1. - smoothstep(.977, 1., r));
  float fibers = .54 + .46 * sin(43. * a + 92. * r + 3. * sin(7. * a + t));
  float rim = lightAngle * (.12 * line(r - fold, .003) + .15 * line(r - fineFold, .003) +
    .16 * membrane * (.65 + .35 * fibers * uTexture) + .08 * exp(-abs(r - .981) * 120.));
  rim *= (.85 + .30 * breath * idle);

  // Thinking moves a few concentrated light currents around the inner shell.
  float scan = pow(.5 + .5 * cos(3. * a - uSpin * 1.95 + .7 * sin(4. * r)), 12.);
  float thinking = uThinking * (.16 + .84 * uMotion) * scan *
    (exp(-abs(r - (.84 + contour(a, t, .06))) * 44.) + .45 * exp(-abs(r - .93) * 75.));
  // Playback launches curved pulses across the face; the microphone doesn't
  // trigger this pattern. Frequency bands affect direction, not the shape.
  float wave = pow(.5 + .5 * cos(35. * r - uTime * 9. + 1.7 * sin(4. * a + t)), 8.);
  float speaking = voice * (wave * smoothstep(.20, .60, r) * (1. - smoothstep(.91, 1., r)) *
    (.36 + angularAudio * 1.25) + .30 * membrane);
  float working = uWork * membrane * (.14 + .22 * pow(.5 + .5 * cos(6. * a - uSpin * 2.6), 9.));
  float eventLight = (uTool * .26 + uWake * .23 + uSuccess * .35) * membrane;
  vec3 teal = mix(vec3(.12, .64, .69), vec3(.42, .48, .56), uFailure * .6);
  vec3 light = body + uGlow * (teal * (rim + .72 * thinking + working + eventLight) +
    vec3(.32, .80, .90) * speaking * .62);
  gl_FragColor = vec4(min(light, vec3(1.)), .97);
}
`
