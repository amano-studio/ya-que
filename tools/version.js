// Prepara una versión: sube "version" en package.json y ejecuta «npm run version-app».
const fs = require('fs'), path = require('path'), crypto = require('crypto');
module.exports = (docs, version) => {
  const rd = f => fs.readFileSync(path.join(docs, f)), wr = (f, s) => fs.writeFileSync(path.join(docs, f), s);
  wr('index.html', String(rd('index.html')).replace(/(<p class="hint" id="ver">Versión )[^<]*/, '$1' + version));
  const files = {};
  for (const f of ['index.html', 'app.css', 'parse.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'fonts/gabarito.woff2', 'fonts/figtree.woff2'])
    files[f === 'index.html' ? './' : f] = crypto.createHash('sha256').update(rd(f)).digest('hex');
  const id = version + '-' + crypto.createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 8);
  wr('sw.js', String(rd('sw.js')).replace(/^const VERSION = .*$/m, `const VERSION = '${id}', FILES = ${JSON.stringify(files)};`));
};
if (require.main === module) module.exports(path.join(__dirname, '../docs'), require('../package.json').version);
