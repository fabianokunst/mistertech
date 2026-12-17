// Build de produção que atualiza a dist/ sem mexer no que foi colocado à mão.
//
// A dist/ é o que vai para a Hostinger, e nela podem ficar coisas que não saem
// do site (por exemplo, a pasta do painel de atualização). O `astro build`
// comum apagaria a dist/ inteira antes de gerar o site. Este script:
//   1. gera o site numa pasta temporária (.dist-nova/);
//   2. na dist/, troca só os itens que o site gera. A lista do último build
//      fica em .dist-gerado.json, para apagar também páginas que saíram;
//   3. confere, byte a byte, que todo o resto da dist/ continua igual.
//
// Uso: npm run build   (argumentos extras vão para o astro build)

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(raiz, 'dist');
const nova = path.join(raiz, '.dist-nova');
const registro = path.join(raiz, '.dist-gerado.json');

const itensDe = (pasta) => (fs.existsSync(pasta) ? fs.readdirSync(pasta) : []);
const apagar = (alvo) => fs.rmSync(alvo, { recursive: true, force: true, maxRetries: 5 });

function lerRegistro() {
  try {
    return JSON.parse(fs.readFileSync(registro, 'utf8'));
  } catch {
    return []; // sem registro: nada é apagado além do que o build novo substitui
  }
}

function gravarRegistro(nomes) {
  fs.writeFileSync(registro, JSON.stringify([...nomes].sort(), null, 2) + '\n');
}

// Impressão digital de um arquivo ou pasta: nomes, tamanhos e conteúdo de tudo.
function impressao(alvo) {
  const hash = createHash('sha256');
  const visitar = (p, rel) => {
    if (fs.statSync(p).isDirectory()) {
      hash.update(`pasta:${rel}\n`);
      for (const nome of fs.readdirSync(p).sort()) visitar(path.join(p, nome), `${rel}/${nome}`);
    } else {
      hash.update(`arquivo:${rel}\n`);
      hash.update(fs.readFileSync(p));
    }
  };
  visitar(alvo, '');
  return hash.digest('hex');
}

// 1. Gera o site na pasta temporária
apagar(nova);
const astro = path.join(raiz, 'node_modules', 'astro', 'bin', 'astro.mjs');
const build = spawnSync(process.execPath, [astro, 'build', '--outDir', nova, ...process.argv.slice(2)], {
  cwd: raiz,
  stdio: 'inherit',
});
if (build.status !== 0) {
  apagar(nova);
  console.error('\nO build falhou. A dist/ não foi alterada.');
  process.exit(build.status ?? 1);
}

// 2. Separa o que é do site do que foi colocado à mão na dist/
const geradosAgora = itensDe(nova);
const doSite = new Set([...lerRegistro(), ...geradosAgora]);
fs.mkdirSync(dist, { recursive: true });
const preservados = itensDe(dist).filter((nome) => !doSite.has(nome));
const digitais = new Map(preservados.map((nome) => [nome, impressao(path.join(dist, nome))]));

// Se parar no meio, o próximo build ainda sabe tudo o que era do site.
gravarRegistro(doSite);

// 3. Troca na dist/ só os itens do site
try {
  for (const nome of doSite) apagar(path.join(dist, nome));
  for (const nome of geradosAgora) {
    const de = path.join(nova, nome);
    const para = path.join(dist, nome);
    try {
      fs.renameSync(de, para);
    } catch {
      fs.cpSync(de, para, { recursive: true }); // ex.: antivírus segurando o arquivo
    }
  }
} catch (erro) {
  console.error(`\nNão consegui atualizar a dist/ (${erro.code ?? erro.message}).`);
  console.error('Feche arquivos ou janelas abertos dentro dela e rode `npm run build` de novo.');
  process.exit(1);
}
apagar(nova);
gravarRegistro(geradosAgora);

// 4. Confere que o resto da dist/ ficou idêntico
let intacto = true;
for (const [nome, digital] of digitais) {
  const alvo = path.join(dist, nome);
  if (!fs.existsSync(alvo) || impressao(alvo) !== digital) {
    intacto = false;
    console.error(`ERRO: "${nome}" foi alterado na dist/.`);
  }
}
if (!intacto) process.exit(1);
if (preservados.length) {
  console.log(`\nMantido na dist/ exatamente como estava: ${preservados.join(', ')}`);
}
console.log('dist/ pronta para enviar à Hostinger.');
