import type { MetadataRoute } from "next";

export const dynamic = "force-static";

// Robôs que copiam páginas para treinar inteligência artificial: não entram em nada.
// As buscas (Google, Bing) e as buscas das IAs que levam a pessoa ao site (OAI-SearchBot, ChatGPT-User, Claude-SearchBot,
// Claude-User, PerplexityBot, Perplexity-User) continuam com acesso, pela regra geral do fim.
// O robots.txt só vale para quem respeita; os que não respeitam ficam com o "Block AI bots" e o "Bot Fight Mode" da Cloudflare.
const TREINO_DE_IA = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "Bytespider",
  "meta-externalagent",
  "FacebookBot",
  "Amazonbot",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "AI2Bot",
  "Ai2Bot-Dolma",
  "ImagesiftBot",
  "Omgilibot",
  "Omgili",
  "Timpibot",
  "img2dataset",
  "PanguBot",
  "Kangaroo Bot",
  "DeepSeekBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: TREINO_DE_IA, disallow: "/" },
      { userAgent: "*", allow: "/", disallow: "/api/" },
    ],
    sitemap: "https://deolhoemoz.com.br/sitemap.xml",
  };
}
