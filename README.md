# Cave Royal

Garrafeira online: loja em React + Vite, servidor em Node.js (Express) com base de dados Postgres.

```bash
npm install
cp .env.example .env     # defina ADMIN_PASSWORD
npm run dev              # http://localhost:3000 (administração em /admin)
```

Sem `DATABASE_URL`, usa uma base de dados embutida em `data/pg`: não é preciso instalar nada. Com `DATABASE_URL`, usa esse servidor Postgres.

## Alojamento

- **Vercel** (`vercel.json`): a CDN serve o site e `api/index.js` responde a `/api` e `/uploads`. Variáveis obrigatórias: `DATABASE_URL` (Postgres, por exemplo Neon) e `ADMIN_PASSWORD`. As tabelas e o catálogo inicial são criados no primeiro acesso.
- **Servidor próprio**: `npm run build && npm start`.

As fotografias e vídeos enviados na administração ficam na base de dados (máximo de 4 MB por ficheiro).

- `npm test`: testes do servidor.
- `npm run seed`: **substitui todos os vinhos** pelos de `server/catalog.json`. Na primeira execução o catálogo é carregado sozinho.

## Animações

`src/motion.js` e `src/motion.css`. Quem tem "reduzir movimento" ligado no aparelho vê o vídeo de entrada e aparecimentos suaves, sem deslocações. Muda-se no rodapé, ou com `?animacoes=1` (tudo ligado) e `?animacoes=0` no endereço.

## Antes de publicar

- [ ] Trocar o catálogo provisório pela lista de vinhos definitiva
- [ ] Trocar o vídeo de entrada pelo vídeo com o vinho verdadeiro (Administração > Definições)
- [ ] Preencher telefone, email, morada e portes (Administração > Definições)
- [ ] Substituir os testemunhos provisórios da página inicial
- [ ] Rever as páginas de envios, devoluções e termos
- [ ] Retirar o cabeçalho `X-Robots-Tag: noindex` de `vercel.json`, para o Google poder encontrar o site
- [ ] Ligar um sistema de pagamento, se for preciso cobrar online

Fotografias de ambiente: Unsplash.
