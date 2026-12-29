// A small context-mixing packer (the idea of lpaq and Roadroller). Every bit of the text is
// predicted from what followed the same last few characters before, the predictions are mixed
// by a small online-trained network, and an arithmetic coder stores only the surprise.
// Only + − × ÷ √ are used, which every browser rounds alike, so all of them unpack the same text.
import { readFileSync, writeFileSync } from 'node:fs';
const SET = new URL('pack.json', import.meta.url);
const BITS = 22, M = 2 ** 28 - 1;

// The model, shared by packing and unpacking: walks through n bytes, asking code(p) for each bit.
function model(n, ctx, { rate, lim, lr, w0, soft }, code) {
  const N = ctx.length, P = new Float32Array(N << BITS).fill(.5), K = new Uint8Array(N << BITS), w = Array(N).fill(w0), out = [];
  for (let i = 0; i < n; i++) {
    const h = ctx.map((c) => { let a = 0; for (let j = 0; j < 8; j++) if (c >> j & 1) a = Math.imul(a + (out[i - 1 - j] | 0) + 1, 0x2F0B4C47) ^ a >>> 15; return a; });
    let b = 1;
    while (b < 256) {
      let x = 0;
      const at = h.map((a, j) => (Math.imul(a + b, 0x9E3779B1) >>> 32 - BITS) + (j << BITS));
      const s = at.map((a, j) => { const q = 2 * P[a] - 1, v = q / Math.sqrt(soft - q * q); x += v * w[j]; return v; });
      const p = (x / Math.sqrt(1 + x * x)) * .4998 + .5, bit = code(p), e = (bit - p) * lr;
      at.forEach((a, j) => { w[j] += e * s[j]; P[a] += (bit - P[a]) / (K[a] + rate); if (K[a] < lim) K[a]++; });
      b += b + bit;
    }
    out.push(b & 255);
  }
  return out;
}

const cost = (bytes, ctx, o) => { let i = 0, c = 0; model(bytes.length, ctx, o, (p) => { const b = bytes[i >> 3] >> 7 - (i & 7) & 1; i++; c -= Math.log2(b ? p : 1 - p); return b; }); return c / 7 | 0; };

export function pack(text, tune) {
  const bytes = Buffer.from(text), n = bytes.length;
  let { ctx, ...o } = JSON.parse(readFileSync(SET, 'utf8'));
  if (tune) { // which contexts, and how fast to learn: tried one at a time on the text itself
    let best = cost(bytes, ctx, o);
    for (let round = 0; round < 2; round++) {
      for (const [k, vs] of [['lr', [0, .0005, .001, .0015, .002, .003, .005]], ['w0', [.12, .15, .18, .21, .25, .3]], ['soft', [1.001, 1.005, 1.01, 1.02, 1.04]], ['rate', [1.1, 1.2, 1.3, 1.5]], ['lim', [4, 5, 6, 8, 12]]]) for (const v of vs) { const q = { ...o, [k]: v }, c = cost(bytes, ctx, q); if (c < best) { best = c; o = q; } }
      if (!round) for (const c of [31, 14, 12, 4, 63, 30, 9, 15, 23, 29, 62, 28, 13, 11, 5]) if (!ctx.includes(c)) { const t = [...ctx, c], q = cost(bytes, t, o); if (q < best - 8) { best = q; ctx = t; } }
    }
    for (const c of [...ctx]) { const t = ctx.filter((x) => x != c), q = cost(bytes, t, o); if (q < best + 4) { best = q; ctx = t; } }
    writeFileSync(SET, JSON.stringify({ ctx, ...o }) + '\n'); console.log(`packer settings: ${ctx} ${JSON.stringify(o)}, about ${best} characters`);
  }

  // arithmetic coder, 7 bits to a character
  let lo = 0, hi = M, i = 0; const digits = [];
  model(n, ctx, o, (p) => {
    const b = bytes[i >> 3] >> 7 - (i & 7) & 1, m = lo + Math.floor((hi - lo) * p); i++;
    if (b) hi = m; else lo = m + 1;
    while ((lo ^ hi) >> 21 == 0) { digits.push(hi >> 21); lo = lo << 7 & M; hi = hi << 7 & M | 127; }
    return b;
  });
  for (let k = 0; k < 4; k++) digits.push(lo >> 21 - 7 * k & 127);
  while (!digits.at(-1)) digits.pop();
  const s = digits.map((d) => String.fromCharCode(d)).join('');
  // what HTML or a template literal would change is escaped
  const data = s.replace(/[\\`\r\0]|\$(?={)|<(?=[\/!s])/g, (c) => c == '\0' ? '\\x00' : c == '\r' ? '\\r' : '\\' + c);

  const N = ctx.length;
  const js = `D=\`${data}\`;for(M=2**28-1,l=k=x=0,h=M;k<4;)x=x*128+D.charCodeAt(k++);` +
    `A=[];P=new Float32Array(${N}<<${BITS}).fill(.5);K=new Uint8Array(${N}<<${BITS});w=[${ctx}].map(_=>${o.w0});o=[];I=Math.imul;Q=Math.sqrt;` +
    `for(i=0;i<${n};o[i++]=b){H=[${ctx}].map(c=>{for(a=j=0;j<8;j++)c>>j&1&&(a=I(a+(255&o[i-1-j])+1,0x2F0B4C47)^a>>>15);return a});` +
    `for(b=1;b<256;b+=b+B){X=0;S=H.map((a,j)=>(q=2*P[a=A[j]=(I(a+b,0x9E3779B1)>>>${32 - BITS})+(j<<${BITS})]-1,X+=(q/=Q(${o.soft}-q*q))*w[j],q));` +
    `m=l+Math.floor((h-l)*(p=X/Q(1+X*X)*.4998+.5));(B=+(x<=m))?h=m:l=m+1;` +
    `for(S.map((q,j)=>{w[j]+=(B-p)*${o.lr}*q;P[a=A[j]]+=(B-P[a])/(K[a]+${o.rate});K[a]<${o.lim}&&K[a]++});!((l^h)>>21);x=x<<7&M|D.charCodeAt(k++))l=l<<7&M,h=h<<7&M|127}}` +
    `document.write(new TextDecoder().decode(new Uint8Array(o)))`;
  return js;
}
