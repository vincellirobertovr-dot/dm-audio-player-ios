/* Build asset shared with Android Auto; derives queries from the existing web catalogue. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = { window: {}, document: { documentElement: { dataset: {} } },
  localStorage: { getItem: () => null }, URL, URLSearchParams, console };
vm.runInNewContext(fs.readFileSync(path.join(root, 'online-catalog.js'), 'utf8'), context, { timeout: 2000 });
const categories = context.window.DMOnlineCatalog.autoCategories();
fs.writeFileSync(process.argv[2], JSON.stringify(categories));
console.log('Catalogo Android Auto: ' + categories.length + ' generi');
