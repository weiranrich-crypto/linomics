/* 01 Silicon. A wafer of 96 dies, one for each $1bn of NVIDIA's quarterly revenue.
   89 diffract light (Data Center); 7 do not. Colour is not painted on: it comes from
   the grating equation, so it moves exactly as the light and the eye move. */
Materials.mount("silicon", async (gl, view) => {
  "use strict";
  const { program, texture, photo, COVER, NOISE, clamp } = Materials;
  const die = texture(gl, 0, { source: await photo("die"), mip: true, internal: gl.SRGB8_ALPHA8 });
  const p = program(gl, COVER, `
    in vec2 uv; out vec4 color;
    uniform vec2 size; uniform vec3 disc, turn, lamp; uniform float time, lit; uniform sampler2D die;
    ${NOISE}
    const vec2 CELL = vec2(.134, .134 * 1.33);
    vec3 spectrum(float w){
      vec3 c = exp(-pow((vec3(w) - vec3(612., 546., 456.)) / vec3(46., 40., 32.), vec3(2.)));
      c.r += .22 * exp(-pow((w - 432.) / 22., 2.));
      return c;
    }
    // Orders one to four of a line grating of pitch d (nm). across = sin(in) + sin(out).
    vec3 grating(float d, float across){
      vec3 c = vec3(0.); float path = d * abs(across);
      for (float n = 1.; n < 4.5; n++) c += spectrum(path / n) / (n * .7 + .3);
      return c;
    }
    vec3 room(vec3 r){
      float up = r.y * .5 + .5;
      vec3 c = mix(vec3(.20, .22, .26), vec3(.80, .81, .80), smoothstep(.1, .95, up));
      c += vec3(1., .98, .94) * 1.5 * smoothstep(.13, .0, abs(r.x * .8 + r.y * .55 - .34 + .05 * sin(time * .17))) * smoothstep(-.3, .3, r.z);
      c += vec3(.74, .84, 1.) * .9 * smoothstep(.05, .0, abs(r.x * .9 - r.y * .4 + .5));
      return c;
    }
    void main(){
      vec2 q = (uv * size - disc.xy) / disc.z; q.y = -q.y;
      float cx = cos(turn.x), sx = sin(turn.x), cy = cos(turn.y), sy = sin(turn.y), cz = cos(turn.z), sz = sin(turn.z);
      vec3 N = vec3(sy * cx, -sx, cy * cx);
      vec3 X = normalize(vec3(cy, 0., -sy)), Y = cross(N, X);
      vec3 T = X * cz + Y * sz, B = Y * cz - X * sz;
      vec3 eye = vec3(0., 0., 4.6), ray = normalize(vec3(q, 0.) - eye);
      vec3 hit = eye + ray * (dot(-eye, N) / dot(ray, N));
      vec2 w = vec2(dot(hit, T), dot(hit, B));
      float r = length(w), aa = 1.6 / disc.z;
      // the notch every wafer carries at its foot
      float shape = max(r - 1., .026 - length(w - vec2(0., -1.006)));
      float inside = smoothstep(aa, -aa, shape);

      // soft shadow on the page, thrown away from the lamp
      vec2 away = -lamp.xy * .035 + vec2(.0, -.075);
      float far = length((q - away) / vec2(cy, cx));
      float shadow = .26 * smoothstep(1.10, .90, far) + .22 * smoothstep(1.34, .78, far);
      if (inside <= 0.) { color = vec4(vec3(.05, .07, .11) * shadow, shadow); return; }

      vec3 V = -ray, L = lamp - hit; float reach = length(L); L /= reach;
      vec3 R = reflect(ray, N);
      vec2 cell = floor(w / CELL), at = fract(w / CELL);
      vec2 edge = max(abs(cell), abs(cell + 1.)) * CELL;
      bool whole = length(edge) <= .9552;
      bool dull = cell == vec2(2, 1) || cell == vec2(-4, 2) || cell == vec2(0, -3) || cell == vec2(5, -1) || cell == vec2(-3, -4) || cell == vec2(-6, -1) || cell == vec2(1, 4);

      vec2 px = CELL * disc.z;
      vec2 street = min(at, 1. - at) * px;
      float chip = whole ? smoothstep(.6, 1.9, min(street.x, street.y)) : 0.;
      vec2 on = vec2(at.x, 1. - at.y);
      vec3 art = texture(die, on).rgb, block = textureLod(die, on, 4.5).rgb;
      float ink = dot(art, vec3(.3, .5, .2)), mass = dot(block, vec3(.3, .5, .2));

      float a = dot(L, T) + dot(V, T), b = dot(L, B) + dot(V, B);
      // Blocks of a die are ruled at different pitches, so each answers with its own colour.
      float pitch = 1500. + 560. * (mass - .3) + 70. * (hash(floor(on * vec2(5., 7.)) + 3.) - .5);
      // A trace of roughness in the ruling keeps the bands from being razor clean.
      a += (ink - .3) * .035; b += (mass - .3) * .05;
      vec3 fire = grating(pitch, a) * exp(-b * b * 5.5) + grating(pitch * .82, b) * exp(-a * a * 5.5)
                + .5 * grating(pitch * .7, (a + b) * .7071) + .32 * grating(pitch * .7, (a - b) * .7071);
      float mirror = pow(max(dot(R, L), 0.), 900.) * 3. + pow(max(dot(R, L), 0.), 60.) * .28;
      float falloff = 2.7 / (1. + reach * reach * .55);
      float rim = pow(1. - max(dot(N, V), 0.), 5.);

      vec3 sky = room(R);
      vec3 bare = sky * vec3(.30, .325, .37) + mirror + fire * falloff * .022;
      vec3 c = bare * (whole ? .62 : .8);
      if (whole) {
        float shine = dull ? 0. : lit;
        vec3 body = sky * mix(vec3(.05, .062, .085), vec3(.20, .23, .27), smoothstep(.02, .3, ink));
        vec3 flame = fire * falloff * (.05 + 2.0 * ink + .42 * mass); flame = mix(vec3(dot(flame, vec3(.3, .55, .15))), flame, .86);
        c = mix(c, body + shine * flame + mirror * .7, chip);
        if (dull) c = mix(c, vec3(.045, .05, .06) + sky * .035 + art * .05, chip);
      }
      // bevelled rim
      c = mix(c, sky * 1.15, smoothstep(.985, .995, r)); c *= 1. - .55 * smoothstep(.996, 1., r);
      c += rim * .2;
      c = 1. - exp(-c * 1.42);
      c = pow(c, vec3(1. / 2.2));
      c += (hash(gl_FragCoord.xy) - .5) / 220.;
      float alpha = inside + shadow * (1. - inside);
      color = vec4(c * inside + vec3(.05, .07, .11) * shadow * (1. - inside), alpha);
    }`);
  const lamp = [-.5, .7], turn = [.34, -.3];
  let words = 0; // where the title ends, so the wafer never touches it
  return {
    resize({ stage }) { const t = stage.querySelector(".work-text"); words = t.offsetLeft + t.offsetWidth; },
    draw({ width, height, time, pointer, enter, progress, reduce, narrow }, dt) {
      const radius = narrow ? Math.min(width * .455, height * .3) : Math.min(height * .455, width * .315);
      const cx = narrow ? width * .5 : Math.max(width * .665, Math.min(words + 36 + radius, width * .985 - radius)), cy = narrow ? radius + height * .06 : height * .5;
      const idle = !pointer.inside || pointer.idle > 5;
      const to = idle ? [Math.sin(time * .43) * 1.15, .35 + Math.cos(time * .31) * .8] : [(pointer.x - cx) / radius, -(pointer.y - cy) / radius];
      const ease = 1 - Math.exp(-dt * (idle ? 1.6 : 7));
      lamp[0] += (clamp(to[0], -2.4, 2.4) - lamp[0]) * ease; lamp[1] += (clamp(to[1], -1.8, 1.8) - lamp[1]) * ease;
      turn[0] += (.2 - lamp[1] * .17 - turn[0]) * ease * .6; turn[1] += (lamp[0] * .22 - turn[1]) * ease * .6;
      const u = p.use();
      gl.uniform2f(u.size, width, height); gl.uniform3f(u.disc, cx, cy, radius);
      gl.uniform3f(u.turn, turn[0], turn[1], reduce ? .12 : .12 + time * .075 + (progress - .5) * .9);
      gl.uniform3f(u.lamp, lamp[0], lamp[1], 1.05); gl.uniform1f(u.time, time);
      gl.uniform1f(u.lit, reduce ? 1 : Materials.smooth(.35, .8, enter));
      gl.uniform1i(u.die, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, die);
      gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}, { most: 5e6 });
