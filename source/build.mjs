// The finished game:  node build.mjs [--tune]   → ../index.html, packed, then unpacked again as a check
import { transformSync } from 'esbuild'; import { writeFileSync, readFileSync } from 'node:fs'; import { bundle, page, here, HEAD, TITLE } from './bundle.mjs'; import { pack } from './pack.mjs';
const size = (s) => Buffer.byteLength(s);
// GLSL: no comments, no needless spaces, a line of its own only for # directives
const glsl = (s) => { if (/[-+] +[-+](?=[\d.(])|- +-|\+ +\+/.test(s.replace(/\/\/[^\n]*/g, ''))) throw Error('a sign after a sign in a shader: ' + s.match(/.{20}[-+] +[-+].{20}/)?.[0]); return s.replace(/\/\/[^\n]*/g, '').replace(/^[ \t]*(#.*)$/gm, '\x01$1\x02').replace(/\s+/g, ' ').replace(/ ?([{}()\[\];,:=+\-*\/<>&|!?%]) ?/g, '$1').replace(/(\.\d*[1-9])0+\b/g, '$1').replace(/ ?\x01/g, '\n').replace(/\x02 ?/g, '\n').replace(/\n+/g, '\n').replace(/^\n(?=#version)/, ''); };
// WebGL's constants as the numbers they are
const GL = { VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632, ACTIVE_UNIFORMS: 35718, FLOAT: 5126, FLOAT_VEC2: 35664, FLOAT_VEC3: 35665, RGBA: 6408, COLOR: 6144, FLOAT_VEC4: 35666, FLOAT_MAT3: 35675, TEXTURE0: 33984, TEXTURE_2D: 3553, TEXTURE_WRAP_S: 10242, TEXTURE_WRAP_T: 10243, CLAMP_TO_EDGE: 33071, TEXTURE_MIN_FILTER: 10241, TEXTURE_MAG_FILTER: 10240, NEAREST: 9728, LINEAR: 9729, LINEAR_MIPMAP_LINEAR: 9987, FRAMEBUFFER: 36160, RGBA16F: 34842, RGBA32F: 34836, COLOR_ATTACHMENT0: 36064, DEPTH_TEST: 2929, BLEND: 3042, TRIANGLES: 4 };
let js = bundle().replace(/`((?:#version|\s*(?:layout|in|out|uniform|const|precision) |\n)[^`]*)`/g, (_, s) => '`' + glsl(s.replace(/\$\{/g, '\x03')).replace(/\x03/g, '${') + '`');
js = js.replace(/\bgl\.([A-Z][A-Z0-9_]+)\b/g, (_, k) => { if (!(k in GL)) throw Error('add gl.' + k + ' to build.mjs'); return GL[k]; });
js = transformSync(js, { minify: true, target: 'es2022', charset: 'utf8' }).code.trim(); if (/<\/script/i.test(js)) throw Error('the script would end the page');
const html = page() + '<script>' + js + '</script>', packed = `${HEAD}<title>${TITLE}</title><body><script>${pack(html, process.argv.includes('--tune'))}</script>`, file = here + '../index.html'; writeFileSync(file, packed);
const s = readFileSync(file, 'utf8').replace(/\r\n?/g, '\n'), code = s.slice(s.indexOf('<script>') + 8, s.lastIndexOf('</script>')); let out; new Function('document', code)({ write: (x) => { out = x; } });
if (out !== html || /<\/script|<!--/i.test(code)) throw Error('it does not unpack to the same text');
console.log(`index.html  ${size(packed)} B, from ${size(html)} B; unpacks whole`);
