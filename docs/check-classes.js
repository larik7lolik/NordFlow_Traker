const fs = require('fs');
const css = fs.readFileSync('D:/traker/css/styles.css', 'utf8');
const files = ['D:/traker/index.html'].concat(
  fs.readdirSync('D:/traker/js').filter(f => f.endsWith('.js')).map(f => 'D:/traker/js/' + f)
);
const miss = new Set();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const re = /class="([^"]*)"/g;
  let m;
  while ((m = re.exec(src))) {
    const raw = m[1];
    if (/[+$?()]|esc\(/.test(raw)) continue;
    raw.split(/\s+/).filter(Boolean).forEach(c => {
      if (!css.includes('.' + c)) miss.add(c + '  <- ' + f.split(/[\\/]/).pop());
    });
  }
}
console.log([...miss].sort().join('\n') || 'ALL CLASSES FOUND');
