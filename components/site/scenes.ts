// One fragment shader, four scenes. "u_t" is how far the image has been
// denoised: at 0 it is pure noise, at 1 a finished frame.
export const VERTEX = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
export const FRAGMENT = `
precision highp float;
uniform vec2 u_res; uniform float u_time, u_t; uniform int u_scene;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*noise(p); p = p*2.03 + 17.; a *= .5; } return s; }

vec3 dunes(vec2 p){
  vec3 c = mix(vec3(.42,.30,.72), vec3(.03,.035,.10), smoothstep(-.05,.62,p.y));
  c = mix(c, vec3(.86,.55,.66), .55*exp(-9.*abs(p.y-.02)));
  float star = step(.9965, hash(floor(p*210.))); c += star*smoothstep(.12,.5,p.y)*.8*hash(floor(p*210.)+3.);
  vec2 m = p - vec2(-min(.62, .22*u_res.x/u_res.y),.27); float d = length(m);
  c += vec3(.75,.72,1.)*.05/(d*d*9.+.05);
  c = mix(c, vec3(.96,.93,.99)*(.82+.18*fbm(m*22.)), smoothstep(.092,.088,d));
  for(int i=0;i<5;i++){
    float f = float(i); float x = p.x*(1.5-f*.17) + f*3.7 + u_time*(.006+.008*f);
    float h = .05 - f*.105 + (.10+.03*f)*(noise(vec2(x*1.25,f))-.35) + .05*sin(x*1.6+f*2.);
    float slope = noise(vec2((x+.03)*1.25,f)) - noise(vec2((x-.03)*1.25,f)) + .5*cos(x*1.6+f*2.)*.16;
    float lit = smoothstep(.06,-.10,slope);
    vec3 dk = mix(vec3(.24,.17,.42), vec3(.035,.03,.075), f/4.);
    vec3 lt = mix(vec3(.62,.42,.74), vec3(.22,.17,.42), f/4.);
    float ripple = .9 + .1*sin((p.y*260. + fbm(vec2(x*5.,p.y*9.))*26.)*(1.-f*.1));
    vec3 s = mix(dk, lt, lit*smoothstep(.34,.0,h-p.y))*ripple;
    c = mix(c, s, smoothstep(.0,.004,h-p.y));
  }
  return c;
}

vec3 street(vec2 p){
  vec3 c = mix(vec3(.24,.12,.42), vec3(.02,.025,.06), smoothstep(-.1,.55,p.y));
  c += vec3(.16,.24,.65)*exp(-6.*abs(p.x+.05))*exp(-3.*max(p.y,0.));
  for(int i=0;i<4;i++){
    float f = float(i); float w = .10+.055*f; float x = p.x + f*.37 + u_time*.0015*f;
    float id = floor(x/w), lx = fract(x/w); float cx = (id+.5)*w - f*.37;
    float h = .06 + (.10+.40*hash(vec2(id,f)))*smoothstep(.0,.7,abs(cx)+.16*f*.4) + .03*f;
    float in_ = step(p.y,h)*step(.03,lx)*step(lx,.97);
    vec3 wall = mix(vec3(.13,.08,.26), vec3(.02,.02,.05), f/3.);
    vec2 g = vec2(lx*floor(4.+f*2.), p.y*(62.-f*9.)); vec2 gi = floor(g), gf = fract(g);
    float on = step(.62, hash(gi+vec2(id*7.,f*13.))); float win = step(.22,gf.x)*step(gf.x,.78)*step(.3,gf.y)*step(gf.y,.75);
    float k = hash(gi+id); vec3 lc = k<.45 ? vec3(1.,.74,.46) : k<.75 ? vec3(.45,.65,1.) : vec3(.76,.5,1.);
    c = mix(c, wall + on*win*lc*(.35+.5*hash(gi+2.+id)), in_);
    float sign = step(.8,hash(vec2(id,f+9.)))*step(.40,lx)*step(lx,.60)*step(h*.35,p.y)*step(p.y,h*.85);
    c = mix(c, (k<.5?vec3(.62,.36,1.):vec3(.32,.62,1.))*1.15, sign*in_*.85);
  }
  return c;
}
vec3 city(vec2 p){
  float road = -.13; vec3 c;
  if(p.y > road) c = street(p - vec2(0.,road));
  else {
    float d = road - p.y; float wob = (fbm(vec2(p.x*9., p.y*46. - u_time*.35))-.5)*.10*(.25+d*3.);
    vec3 r = street(vec2(p.x+wob, d*1.25+wob*.6)); r += street(vec2(p.x-wob*1.4, d*1.05));
    c = r*.42*(1.-d*.7) + vec3(.012,.012,.03);
    c *= .72+.5*fbm(vec2(p.x*5., p.y*24.));
  }
  c += vec3(.35,.28,.62)*.22*exp(-26.*abs(p.y-road));
  vec2 q = vec2(p.x*95.+p.y*9., p.y*3.4+u_time*2.6); float r = hash(vec2(floor(q.x), floor(q.y+hash(vec2(floor(q.x),1.))*9.)));
  c += step(.93,r)*smoothstep(.42,.5,fract(q.x))*smoothstep(.58,.5,fract(q.x))*vec3(.32,.36,.55);
  return c;
}

vec3 deep(vec2 p){
  vec3 c = mix(vec3(.012,.02,.065), vec3(.10,.28,.62), smoothstep(-.55,.62,p.y));
  vec2 s = vec2(.22,.85); vec2 d = p - s; float a = atan(d.x,-d.y);
  float rays = .55*noise(vec2(a*9.+u_time*.10,1.)) + .45*noise(vec2(a*23.-u_time*.14,4.));
  c += vec3(.42,.62,1.)*pow(rays,2.4)*1.25*exp(-1.5*length(d));
  c += vec3(.5,.42,.95)*.10*exp(-3.*length(p-vec2(-.5,.0)));
  for(int i=0;i<4;i++){
    float f = float(i); float x = p.x*(1.6-f*.2)+f*5.1+u_time*.004*f;
    float h = -.20-f*.075 + (.34-.05*f)*pow(fbm(vec2(x*1.7,f*3.)),2.) - .06;
    float weed = .06*f*pow(noise(vec2(x*46.+sin(p.y*16.+u_time*.8+x)*.8,f)),3.)*step(1.5,f);
    c = mix(c, mix(vec3(.07,.13,.34), vec3(.008,.012,.035), f/3.), smoothstep(0.,.008,h+weed-p.y));
  }
  for(int i=0;i<3;i++){
    float f = float(i); vec2 g = p*(9.+f*7.) + vec2(u_time*.05*(f+1.), -u_time*.09); vec2 id = floor(g);
    vec2 o = vec2(hash(id+f), hash(id+f+7.))-.5; float r = length(fract(g)-.5-o*.7);
    c += vec3(.6,.8,1.)*smoothstep(.10-.02*f,.0,r)*.42*step(.5,hash(id+3.+f));
  }
  return c;
}

float box(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec3 flacon(vec2 p, vec3 back){
  float sweep = .5+.5*sin(u_time*.55); vec3 c = back; float px = .003;
  float body = box(p-vec2(0.,-.02), vec2(.105,.135), .026), neck = box(p-vec2(0.,.127), vec2(.032,.016), .004), cap = box(p-vec2(0.,.182), vec2(.052,.042), .008);
  float x = p.x/.105, y = (p.y+.155)/.27;
  vec3 glass = mix(vec3(.30,.13,.62), vec3(.70,.42,.95), smoothstep(0.,1.,y));
  glass = mix(glass, vec3(.98,.70,.78), .55*smoothstep(.75,.0,length(vec2(x-.15,(y-.45)*1.3))));
  glass *= .55+.45*sqrt(max(0.,1.-x*x*.9));
  glass += vec3(.9,.85,1.)*.8*smoothstep(.07,.0,abs(x+.70))*smoothstep(0.,.2,y)*smoothstep(1.,.75,y);
  glass += vec3(.55,.70,1.)*.55*smoothstep(.05,.0,abs(x-.82));
  glass += vec3(1.)*.30*smoothstep(.10,.0,abs(x+y*.5-1.6+sweep*2.2));
  float inner = box(p-vec2(0.,-.03), vec2(.088,.110), .016); glass *= mix(.62,1.,smoothstep(.006,-.004,inner));
  float level = smoothstep(.004,-.004,p.y-.062-.002*sin(p.x*60.+u_time)); glass *= mix(1.25,.92,level);
  c = mix(c, vec3(.62,.60,.72)*(.5+.5*smoothstep(1.,-.6,abs(p.x/.032-.2))), smoothstep(px,-px,neck));
  float cx = p.x/.052; vec3 metal = mix(vec3(.05,.045,.09), vec3(.80,.78,.92), smoothstep(.35,.0,abs(cx+.45))+.55*smoothstep(.22,.0,abs(cx-.6)));
  c = mix(c, metal, smoothstep(px,-px,cap)); c = mix(c, glass, smoothstep(px,-px,body)*.97);
  return c;
}
vec3 product(vec2 p){
  float ground = -.155; vec2 l = p-vec2(.02,.06);
  vec3 back = mix(vec3(.055,.035,.13), vec3(.46,.24,.78), exp(-7.*dot(l,l)));
  back += vec3(.95,.45,.62)*.30*exp(-16.*dot(l-vec2(.10,-.10),l-vec2(.10,-.10)));
  back += .10*(fbm(p*3.+vec2(u_time*.05,-u_time*.03))-.4)*vec3(.7,.6,1.);
  float beam = p.x-.28*sin(u_time*.35)+(p.y-.5)*.5; back += vec3(.50,.46,.95)*.13*smoothstep(.16,.0,abs(beam));
  vec3 c;
  if(p.y > ground) c = flacon(p, back);
  else { float d = ground-p.y; float w = (fbm(vec2(p.x*16.,p.y*60.))-.5)*.035*(1.+d*4.);
    vec3 r = flacon(vec2(p.x+w, ground+d*1.05), back); float stone = fbm(p*vec2(9.,34.));
    c = r*(.52-.7*d)*(.65+.6*stone) + vec3(.018,.014,.04); c += vec3(.8,.7,1.)*.35*smoothstep(.72,.86,noise(p*vec2(70.,190.)))*exp(-9.*d)*exp(-9.*p.x*p.x); }
  c *= 1.-.55*exp(-1100.*pow(p.y-ground,2.))*smoothstep(.13,.09,abs(p.x));
  for(int i=0;i<2;i++){ float f=float(i); vec2 g=p*(13.+f*9.)+vec2(u_time*.04,-u_time*.12*(f+1.)); vec2 id=floor(g); float r=length(fract(g)-.5-(vec2(hash(id+f),hash(id+9.))-.5)*.7);
    c += vec3(.95,.80,1.)*.35*smoothstep(.07,.0,r)*step(.72,hash(id+4.)); }
  return c;
}

vec3 scene(vec2 uv){ vec2 p = (uv-.5)*vec2(u_res.x/u_res.y,1.);
  if(u_res.x < u_res.y*1.4) p *= .95;
  return u_scene==0 ? dunes(p) : u_scene==1 ? city(p) : u_scene==2 ? deep(p) : product(p*.82); }

void main(){
  vec2 uv = gl_FragCoord.xy/u_res; float t = clamp(u_t,0.,1.);
  if(t > .995){ vec3 c = scene(uv); c *= 1.-.32*pow(length(uv-.5)*1.25,2.5); gl_FragColor = vec4(pow(c,vec3(.92)),1.); return; }
  // Coarse structure first, detail last, as in a real diffusion model.
  float cells = mix(7., 260., pow(t,1.7)); vec2 grid = vec2(cells*u_res.x/u_res.y, cells);
  vec2 q = (floor(uv*grid)+.5)/grid; vec2 f = fract(uv*grid);
  vec3 blur = (scene(q)+scene(q+vec2(1.,0.)/grid)*f.x+scene(q+vec2(0.,1.)/grid)*f.y)/(1.+f.x+f.y);
  float seed = floor(u_time*12.); vec2 n = floor(gl_FragCoord.xy/2.);
  vec3 grain = vec3(hash(n+seed*1.7), hash(n+seed*2.3+31.), hash(n+seed*3.1+67.));
  vec2 b = floor(uv*vec2(u_res.x/u_res.y,1.)*26.);
  vec3 blob = vec3(hash(b+1.), hash(b+9.), hash(b+21.));
  vec3 z = mix(grain, blob, .28)*vec3(.62,.54,.95);
  float keep = smoothstep(.02,.95,t);
  vec3 c = mix(z, blur, keep) + (grain-.5)*.55*(1.-t)*keep;
  c *= 1.-.32*pow(length(uv-.5)*1.25,2.5);
  gl_FragColor = vec4(pow(max(c,0.),vec3(.92)),1.);
}`;
