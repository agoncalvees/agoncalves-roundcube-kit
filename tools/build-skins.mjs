#!/usr/bin/env node
/**
 * Compila as folhas LESS das skins TRIADE.
 *
 * As skins importam "../../elastic/styles/...". Como o Elastic não faz parte
 * deste repositório, scripts/build.ps1 extrai uma cópia somente-leitura da
 * imagem oficial do Roundcube para .cache/upstream/skins/elastic. Aqui montamos
 * uma árvore temporária (.cache/stage-<pid>/skins) com elastic + skins TRIADE e
 * compilamos lá, gravando <entry>.css e <entry>.min.css em roundcube/skins/<skin>/styles.
 *
 * Uso: node tools/build-skins.mjs [skin ...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import less from 'less';
import CleanCSS from 'less-plugin-clean-css';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skinsDir = path.join(root, 'roundcube', 'skins');
const upstream = path.join(root, '.cache', 'upstream', 'skins', 'elastic');
// diretório por processo: o modo watch e um build manual podem rodar ao mesmo tempo
const stage = path.join(root, '.cache', `stage-${process.pid}`, 'skins');
const ENTRIES = ['styles', 'embed', 'print'];

if (!fs.existsSync(path.join(upstream, 'styles', 'styles.less'))) {
  console.error(`Elastic upstream não encontrado em ${upstream}.\nExecute scripts/build.ps1 (extrai da imagem oficial).`);
  process.exit(2);
}

const requested = process.argv.slice(2);
const skins = fs.readdirSync(skinsDir)
  .filter((s) => fs.existsSync(path.join(skinsDir, s, 'styles', 'styles.less')))
  .filter((s) => requested.length === 0 || requested.includes(s));

fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });
fs.cpSync(upstream, path.join(stage, 'elastic'), { recursive: true });
for (const s of fs.readdirSync(skinsDir)) {
  fs.cpSync(path.join(skinsDir, s), path.join(stage, s), {
    recursive: true,
    filter: (src) => !src.endsWith('.css'),
  });
}

let failures = 0;
for (const skin of skins) {
  for (const entry of ENTRIES) {
    const file = path.join(stage, skin, 'styles', `${entry}.less`);
    if (!fs.existsSync(file)) continue;
    const started = Date.now();
    try {
      const source = fs.readFileSync(file, 'utf8');
      const opts = { filename: file, rewriteUrls: 'all' };
      const full = await less.render(source, opts);
      const min = await less.render(source, { ...opts, plugins: [new CleanCSS({ advanced: true })] });
      const banner = `/*! ${skin} ${entry} - derivado do Elastic (c) The Roundcube Dev Team, CC BY-SA 3.0. Gerado por tools/build-skins.mjs - não editar. */\n`;
      const outDir = path.join(skinsDir, skin, 'styles');
      // triade/templates/includes/layout.html referencia skins/<skin>/styles/<entry>.css;
      // o Roundcube troca por <entry>.min.css quando existe. Geramos os dois.
      fs.writeFileSync(path.join(outDir, `${entry}.css`), banner + full.css);
      fs.writeFileSync(path.join(outDir, `${entry}.min.css`), banner + min.css);
      console.log(`ok  ${skin}/styles/${entry}.css + .min.css  ${(min.css.length / 1024).toFixed(1)} KiB  ${Date.now() - started} ms`);
    } catch (err) {
      failures++;
      console.error(`ERRO ${skin}/${entry}.less: ${err.message} (${err.filename}:${err.line})`);
    }
  }
}
fs.rmSync(path.dirname(stage), { recursive: true, force: true });
process.exit(failures ? 1 : 0);
