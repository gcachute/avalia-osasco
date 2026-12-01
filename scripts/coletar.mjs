// Baixa as planilhas de "Registros de Presença e Votação" da Câmara de Osasco para data/raw.
// Só baixa o que ainda não existe e espera entre pedidos para não sobrecarregar o servidor.
// Rode com: npm run coletar   (depois: npm run dados)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const SITE = "https://www.osasco.sp.leg.br/";
const PAGINA = SITE + "registros-de-presenca-e-votacao";
const RAW = "data/raw";
const CACHE = "data/links-cache.txt";
const PAUSA_MS = Number(process.env.PAUSA_MS ?? 4000);
const ANO_MINIMO = Number(process.env.ANO_MINIMO ?? 2025);
const headers = { "User-Agent": "avalia-osasco/0.1 (coleta de dados publicos)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Cada planilha vira { nome, url }. Até 13/10/2026 a Câmara punha o arquivo no próprio site; desde a 59ª sessão ordinária
// (15/10/2026) o link leva a uma cópia no Google Drive, e o nome do arquivo é montado com o número, o tipo e a data
// da sessão, no mesmo formato dos arquivos do site (o processar.mjs lê número, tipo e data do nome).
const ENTIDADES = { "&ordf;": "ª", "&ordm;": "º", "&atilde;": "ã", "&aacute;": "á", "&nbsp;": " ", "&amp;": "&" };
const texto = (s) => s.replace(/&[a-z]+;/g, (e) => ENTIDADES[e] ?? " ").replace(/\s+/g, " ").trim();

function planilhasDoDrive(html) {
  const re = /<li>\s*<strong>\s*<a href="https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)[^"]*"[^>]*>([^<]+)<\/a>\s*<\/strong>[^<]*?(\d{2})\/(\d{2})\/(\d{4})/g;
  return [...html.matchAll(re)].map(([, id, rotulo, d, m, a]) => {
    const r = texto(rotulo).match(/^(\d+)\s*[ªº]?\s*Sessão\s+(Ordinária|Extraordinária)/i);
    if (!r) return null;
    const tipo = /^extra/i.test(r[2]) ? "Extraordinária" : "Ordinária";
    const nome = encodeURIComponent(`${r[1]}ª_Sessão_${tipo}_-_${a}${m}${d}.xlsx`);
    return { nome, url: `https://drive.google.com/uc?export=download&id=${id}` };
  }).filter(Boolean);
}

async function listarLinks() {
  try {
    const html = await (await fetch(PAGINA, { headers, signal: AbortSignal.timeout(30000) })).text();
    const doSite = [...new Set([...html.matchAll(/href="(?:\.\.\/)?([^"]+\.xlsx)"/g)].map((m) => m[1].replace(/^\//, "")))].map((l) => ({ nome: l.split("/").pop(), url: SITE + l }));
    const links = [...doSite, ...planilhasDoDrive(html)];
    if (links.length) {
      writeFileSync(CACHE, links.map((l) => `${l.nome}\t${l.url}`).join("\n") + "\n");
      return links;
    }
  } catch (e) {
    console.warn(`Não foi possível ler ${PAGINA} (${e.message}); usando a lista salva em ${CACHE}.`);
  }
  if (!existsSync(CACHE)) return [];
  // A lista salva antiga tinha só o caminho do arquivo no site; a nova tem nome e endereço separados por tabulação.
  return readFileSync(CACHE, "utf8").split(/\r?\n/).filter(Boolean).map((l) => {
    const [nome, url] = l.split("\t");
    return url ? { nome, url } : { nome: l.split("/").pop(), url: SITE + l.replace(/^\//, "") };
  });
}

mkdirSync(RAW, { recursive: true });
const links = (await listarLinks()).filter((l) => {
  const ano = decodeURIComponent(l.nome).match(/(20\d{2})\d{4}/)?.[1];
  return !ano || Number(ano) >= ANO_MINIMO;
});
const faltando = links.filter((l) => !existsSync(`${RAW}/${l.nome}`));
console.log(`${links.length} planilhas listadas, ${faltando.length} para baixar.`);

let falhas = 0;
for (const [i, { nome, url }] of faltando.entries()) {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const corpo = Buffer.from(await res.arrayBuffer());
    // Arquivo .xlsx é um zip (começa com "PK"); o Drive devolve uma página quando o arquivo não está aberto ao público.
    if (corpo.subarray(0, 2).toString() !== "PK") throw new Error("o endereço não devolveu uma planilha");
    writeFileSync(`${RAW}/${nome}`, corpo);
    console.log(`[${i + 1}/${faltando.length}] ${decodeURIComponent(nome)}`);
    falhas = 0;
  } catch (e) {
    console.warn(`[${i + 1}/${faltando.length}] falhou ${decodeURIComponent(nome)}: ${e.message}`);
    if (++falhas >= 5) {
      console.error("5 falhas seguidas: o servidor pode estar bloqueando. Tente de novo mais tarde.");
      process.exit(1);
    }
  }
  await sleep(PAUSA_MS);
}
