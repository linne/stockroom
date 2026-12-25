// Make a portable review file using only the explicit client assets.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const hash = s => "'sha256-" + createHash('sha256').update(s).digest('base64') + "'";
function bundle() {
  const scripts = ['model', 'icons', 'app'].map(name => read('src/' + name + '.js').replace(/\r\n/g, '\n'));
  const css = read('src/style.css').replace(/\r\n/g, '\n');
  const icon = 'data:image/svg+xml;base64,' + Buffer.from(read('src/mark.svg')).toString('base64');
  const boot = scripts.map(s => '<script>' + s + '</script>').join('\n');
  return read('index.html')
    .replaceAll('src/mark.svg', icon)
    .replace("style-src 'self'", 'style-src ' + hash(css))
    .replace("script-src 'self'", 'script-src ' + scripts.map(hash).join(' '))
    .replace('<link rel="stylesheet" href="src/style.css">', () => '<style>' + css + '</style>')
    .replace(/ *<script defer src="src\/[a-z]+\.js"><\/script>\r?\n/g, '')
    .replace('</body>', () => boot + '\n</body>')
    .replace('</html>', () => '<!--\n' + read('LICENSE') + '-->\n</html>');
}
if (require.main === module) process.stdout.write(bundle());
module.exports = { bundle };
