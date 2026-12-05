// بيبني نسخة صفحة واحدة (index.html) فيها المحرك كله — تشتغل من غير سيرفر ومن غير imports.
import fs from 'node:fs';

const order = ['core.js', 'kb.js', 'build.js', 'scenes.js', 'qc.js', 'export.js', 'pipeline.js', 'llm.js'];
let js = '';
for (const f of order) {
  let src = fs.readFileSync(f, 'utf8');
  src = src.split('\n').filter((l) => !/^\s*import\s.+from\s+['"].+['"];?\s*$/.test(l)).join('\n');
  src = src.replace(/^\s*export\s+\{[^}]*\};?\s*$/gm, '');
  src = src.replace(/^\s*export\s+(const|let|function|class|async function)/gm, '$1');
  js += `\n// ===== ${f} =====\n${src}\n`;
}

const html = fs.readFileSync('index.html', 'utf8');
const uiStart = html.indexOf('<script type="module">');
const uiEnd = html.indexOf('</script>', uiStart);
let ui = html.slice(uiStart + '<script type="module">'.length, uiEnd);
ui = ui.replace(/^import[^;]+;\s*$/gm, '');

const out = html.slice(0, uiStart) + '<script>\n' + js + '\n// ===== app =====\n' + ui + '\n</script>' + html.slice(uiEnd + '</script>'.length);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', out, 'utf8');
console.log('dist/index.html', out.length, 'bytes');
