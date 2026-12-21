# Cave Royal

Garrafeira online: loja em React + Vite, servidor em Node.js (Express) com base de dados SQLite.

```bash
npm install
cp .env.example .env     # defina ADMIN_PASSWORD
npm run dev              # http://localhost:3000 (administração em /admin)
```

Produção: `npm run build && npm start`. A base de dados e os ficheiros enviados ficam em `data/` (ou em `DATA_DIR`), por isso o alojamento precisa de disco permanente.

- `npm test`: testes do servidor.
- `npm run seed`: **substitui todos os vinhos** pelos de `server/catalog.json`. Na primeira execução o catálogo é carregado sozinho.

## Antes de publicar

- [ ] Trocar o catálogo provisório pela lista de vinhos definitiva
- [ ] Trocar o vídeo de entrada pelo vídeo com o vinho verdadeiro (Administração > Definições)
- [ ] Preencher telefone, email, morada e portes (Administração > Definições)
- [ ] Substituir os testemunhos provisórios da página inicial
- [ ] Rever as páginas de envios, devoluções e termos
- [ ] Ligar um sistema de pagamento, se for preciso cobrar online

Fotografias de ambiente: Unsplash.
