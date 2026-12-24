/* Liquid Light: analytic glass, studio reflections and projected caustics.
   Every moving coordinate follows a closed orbit; phase 0 and 2π agree. */
window.LiNomicsShaders = window.LiNomicsShaders || {};
window.LiNomicsShaders.light = String.raw`
float ll_sat(float x) { return clamp(x, 0.0, 1.0); }
float ll_bell(float x, float width) {
  float q = x / max(width, 0.0001);
  return exp(-q * q);
}
vec2 ll_rimPair(float field, float width) {
  float silver = ll_bell(field, width) + 0.22 * ll_bell(field + width * 1.8, width * 3.4);
  float slate = ll_bell(field - width * 3.2, width * 4.6);
  return vec2(silver, slate);
}
mat2 ll_rotation(float angle) {
  float s = sin(angle), c = cos(angle);
  return mat2(c, -s, s, c);
}

// Height, slope and Hessian remain analytic, avoiding noisy finite differences.
void ll_wave(vec2 p, vec2 k, float amplitude, float shift,
             inout float h, inout vec2 slope, inout vec3 curvature) {
  float a = dot(k, p) + shift;
  float s = sin(a), c = cos(a);
  h += amplitude * c;
  slope -= amplitude * s * k;
  curvature -= amplitude * c * vec3(k.x * k.x, k.x * k.y, k.y * k.y);
}

vec3 ll_studio(vec3 direction, float phase) {
  // A broad softbox and two narrower pearl cards reflected in curved glass.
  vec2 r = direction.xy / (0.62 + abs(direction.z));
  float key = ll_bell(r.x + 0.42 * r.y - 0.24 - 0.055 * sin(phase), 0.15);
  key *= 0.36 + 0.64 * ll_bell(r.y + 0.02, 0.98);
  float pearl = ll_bell(r.x - 0.56 * r.y + 0.42 + 0.07 * cos(phase), 0.045);
  float fill = ll_bell(r.x + 0.74, 0.38) * ll_bell(r.y - 0.48, 0.72);
  float darkCard = ll_bell(r.x + 0.35 * r.y + 0.12, 0.18);
  vec3 silver = vec3(0.60, 0.64, 0.68);
  silver += key * vec3(0.50, 0.49, 0.46);
  silver += pearl * vec3(0.28, 0.29, 0.28);
  silver += fill * vec3(0.11, 0.115, 0.12);
  silver -= darkCard * vec3(0.31, 0.28, 0.23);
  return clamp(silver, 0.25, 1.25);
}

vec3 renderFinish(vec2 uv, vec2 resolution, float phase) {
  vec3 paper = vec3(224.0, 224.0, 219.0) / 255.0;
  float aspect = resolution.x / max(resolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  p *= ll_rotation(-0.29 + 0.11 * sin(phase));
  p += vec2(0.18 * cos(phase), 0.14 * sin(phase));

  float s1 = sin(phase), c1 = cos(phase);
  float s2 = sin(2.0 * phase), c2 = cos(2.0 * phase);
  float h = 0.0;
  vec2 slope = vec2(0.0);
  vec3 curve = vec3(0.0);

  // Two sculptural swells, a counter-swell, and finer optical polish.
  // Their spatial directions are deliberately aligned, never pool-like noise.
  ll_wave(p, vec2(2.65, 0.92), 0.255, 0.74 * s1, h, slope, curve);
  ll_wave(p, vec2(-1.18, 2.28), 0.148, 0.63 * c1 + 1.7, h, slope, curve);
  ll_wave(p, vec2(4.10, -1.62), 0.046, 0.38 * s2 + 0.42, h, slope, curve);
  ll_wave(p, vec2(6.90, 2.15), 0.013, 0.26 * c2 + 2.4, h, slope, curve);
  ll_wave(p, vec2(-3.20, 7.20), 0.007, 0.23 * s1 + 0.8, h, slope, curve);
  ll_wave(p, vec2(10.50, -4.10), 0.0050, 0.21 * c1 + 1.2, h, slope, curve);
  ll_wave(p, vec2(6.40, 12.20), 0.0032, 0.18 * s2 + 2.1, h, slope, curve);

  // A pair of overlapping, open glass volumes rather than separate blobs.
  float edgeA = p.x + 0.28 * sin(2.25 * p.y + 0.34 * c1) - 0.19 * s1;
  float edgeB = 0.72 * p.x - 0.48 * p.y
              + 0.18 * sin(2.4 * p.x - 0.31 * s1) + 0.26;
  float glassA = 1.0 - smoothstep(0.29, 0.82, abs(edgeA));
  float glassB = 1.0 - smoothstep(0.20, 0.66, abs(edgeB));
  float glass = ll_sat(glassA * 0.82 + glassB * 0.48);

  vec3 normal = normalize(vec3(-slope * 0.91, 1.0));
  vec3 view = normalize(vec3((uv - 0.5) * vec2(aspect, 1.0) * 0.20, 1.65));
  vec3 reflected = reflect(-view, normal);
  float facing = clamp(dot(normal, view), 0.0, 1.0);
  float fresnel = 0.048 + 0.952 * pow(1.0 - facing, 5.0);
  vec3 reflectedLight = ll_studio(reflected, phase);

  // The lower surface has a different optical path, giving the highlights depth.
  vec2 lowerSlope = slope + 0.065 * vec2(curve.x + curve.y, curve.y + curve.z);
  vec3 lowerNormal = normalize(vec3(-lowerSlope * 0.76, 1.0));
  vec3 lowerReflection = ll_studio(reflect(-view, lowerNormal), phase + 0.27);
  vec3 reflectedLayers = mix(reflectedLight, lowerReflection, 0.24);

  // Refraction displaces an architectural light field projected onto the paper.
  // The projected bands bend through the volume instead of drifting as a texture.
  vec2 refracted = p + slope * (0.105 + 0.035 * glassB);
  float windowField = refracted.x + 0.49 * refracted.y;
  float transmittedLight = ll_bell(windowField - 0.24 - 0.11 * c1, 0.37);
  float windowShadow = ll_bell(windowField + 0.26 + 0.08 * s1, 0.12);
  float shadowEcho = ll_bell(windowField + 0.45 + 0.06 * c2, 0.055);

  // The refractive Jacobian estimates focusing; the lower bound softens caustics.
  float opticalDepth = 0.29 + 0.055 * sin(phase + 0.6);
  float jxx = 1.0 - opticalDepth * curve.x;
  float jyy = 1.0 - opticalDepth * curve.z;
  float jxy = -opticalDepth * curve.y;
  float jacobian = abs(jxx * jyy - jxy * jxy);
  float focus = 1.0 / (0.29 + jacobian);
  float caustic = smoothstep(0.84, 2.2, focus);
  caustic *= 0.35 + 0.65 * transmittedLight;
  float causticVeil = ll_bell(edgeA - 0.17, 0.085) * (0.48 + 0.52 * caustic);

  // Grazing rim: a narrow silver crest with a much softer, displaced shadow.
  float rim = ll_bell(abs(edgeA) - 0.43, 0.022);
  float rimShadow = ll_bell(abs(edgeA + 0.045) - 0.43, 0.085);
  float innerRim = ll_bell(edgeB + 0.31, 0.033);
  float rimLight = 0.42 + 0.58 * ll_sat(normal.y * 0.5 + 0.5);

  // Polished laminations resolve the main volume into separate optical skins.
  // Each skin carries a sharp silver lip and a displaced, wider slate shadow.
  float polish = 0.010 * sin(7.2 * p.y + 0.31 * c1)
               + 0.006 * sin(10.1 * p.x - 0.22 * s2);
  vec2 laminations = vec2(0.0);
  laminations += ll_rimPair(edgeA + 0.43 + polish, 0.0055);
  laminations += 0.65 * ll_rimPair(edgeA + 0.355 + polish * 0.7, 0.0038);
  laminations += 0.86 * ll_rimPair(edgeA - 0.43 + polish * 0.6, 0.005);
  laminations += 0.48 * ll_rimPair(edgeA - 0.315 - polish, 0.0032);
  laminations += 0.82 * ll_rimPair(edgeB + 0.31 - polish * 0.6, 0.0044);
  laminations += 0.58 * ll_rimPair(edgeB + 0.235 + polish * 0.8, 0.0032);
  laminations += 0.56 * ll_rimPair(edgeB - 0.22 + polish, 0.0041);

  // A crossing lens sits below the open ribbons; its three depth edges are
  // intentionally incomplete, revealing refraction through overlapping glass.
  vec2 lensP = p + vec2(0.34 + 0.085 * c1, -0.53 + 0.075 * s1);
  float lens = length(lensP * vec2(0.86, 1.13)) - 0.68;
  lens += 0.022 * sin(4.7 * p.x + 0.24 * s1);
  float lensWindow = smoothstep(-0.74, -0.19, p.y) * (0.38 + 0.62 * glassA);
  vec2 crossing = ll_rimPair(lens, 0.0052)
                + 0.64 * ll_rimPair(lens + 0.068, 0.0034)
                + 0.43 * ll_rimPair(lens - 0.088, 0.0042);
  laminations += crossing * lensWindow;
  float refractedLip = ll_bell(edgeA - 0.072 * slope.x + 0.10, 0.012);
  refractedLip *= ll_bell(edgeB - 0.055 * slope.y + 0.02, 0.16);

  vec3 color = paper;
  color += vec3(0.034, 0.035, 0.031) * transmittedLight;
  color -= vec3(0.055, 0.050, 0.038) * windowShadow * (0.4 + glass * 0.6);
  color -= vec3(0.023, 0.021, 0.016) * shadowEcho * glass;
  float reflectionWeight = glass * (0.24 + 1.05 * fresnel);
  color = mix(color, reflectedLayers, min(reflectionWeight, 0.43));
  color += vec3(0.085, 0.087, 0.082) * caustic * glass;
  color += vec3(0.053, 0.054, 0.049) * causticVeil;
  color += vec3(0.067, 0.069, 0.067) * (rim * rimLight + 0.48 * innerRim);
  color -= vec3(0.036, 0.031, 0.022) * rimShadow;
  color += vec3(0.118, 0.124, 0.128) * laminations.x * (0.56 + 0.44 * rimLight);
  color -= vec3(0.083, 0.075, 0.059) * laminations.y;
  color += vec3(0.067, 0.071, 0.074) * refractedLip;
  color -= vec3(0.015, 0.012, 0.007) * smoothstep(-0.16, 0.30, h) * glass;

  // Preserve a quiet central reading lane while leaving the margins sculptural.
  float readingLane = 1.0 - smoothstep(0.14, 0.40, abs(uv.x - 0.5));
  color = mix(paper, color, 1.0 - 0.30 * readingLane);
  return clamp(color, vec3(0.68, 0.69, 0.69), vec3(0.987, 0.987, 0.974));
}
`;
