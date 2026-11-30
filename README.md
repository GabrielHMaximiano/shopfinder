# 🛍️ shopfinder

Ferramenta de prospecção local para quem vende serviços a pequenos negócios (sites, marketing etc.).
Busque empresas por região e segmento no Google Maps, filtre as que **não têm site** e abra o
WhatsApp com uma mensagem pronta e personalizada para cada uma.

> **Status:** V1 em desenvolvimento.

## O que a V1 faz
- Busca empresas por palavra-chave + região (Google Places API, via backend).
- Mostra nome, endereço, telefone, nota, site e link do Maps.
- Filtros: só sem site, só celular, ocultar já contatados.
- Mensagem editável com variáveis `{nome}`, `{categoria}`, `{meu_nome}`, `{servico}`.
- Botão que abre `wa.me` com a mensagem pronta e marca a empresa como contatada.
- Proteção de custo: cache de buscas, limite diário e pedido só dos campos necessários.

## Como rodar
Requer Node.js 20 ou superior.

```bash
npm install
cp .env.example .env      # depois edite o .env
npm run dev               # http://localhost:3000
```

Sem chave do Google, use `MOCK_MODE=true` no `.env` para testar a interface com dados fictícios.

## Configurar a API do Google
1. Crie um projeto no [Google Cloud Console](https://console.cloud.google.com/) e ative o faturamento.
2. Ative a **Places API (New)**.
3. Crie uma **chave de API** e restrinja-a à Places API (New).
4. Crie um **alerta de orçamento** em Faturamento → Orçamentos e alertas.
5. Coloque a chave em `GOOGLE_MAPS_API_KEY` no `.env` e use `MOCK_MODE=false`.

Os preços e cotas gratuitas mudam: confira a [página oficial de preços](https://developers.google.com/maps/billing-and-pricing/pricing).
Telefone e site estão em faixas mais caras da API; ajuste `DAILY_REQUEST_LIMIT` para controlar o gasto.

## Scripts
| Comando | O que faz |
|---|---|
| `npm run dev` | Compila o front e roda o servidor com recarga automática |
| `npm run build` | Compila servidor e front para produção |
| `npm start` | Roda a versão compilada (`dist/`) |
| `npm run typecheck` | Verifica os tipos sem gerar arquivos |

## Estrutura
```
src/
  server.ts     rotas /api/search e /api/status
  places.ts     cliente do Google Places (Text Search)
  mock.ts       dados fictícios para testes
  phone.ts      normaliza telefone e detecta celular
  cache.ts      cache em memória
  usage.ts      limite diário de chamadas
  client/app.ts tela (compilada para public/js)
public/index.html
```

## Observações
- O envio no WhatsApp é manual (você aperta "enviar"), o que protege seu número de bloqueios.
- Use os dados dentro dos termos de uso do Google Maps Platform.
- Siga a LGPD ao abordar empresas: seja claro, ofereça uma forma de não receber novas mensagens.

## Ideias para a V2
- Salvar leads em banco (SQLite) com status e anotações.
- Exportar para CSV.
- Buscar por bairro para cobrir cidades grandes.
- Vários modelos de mensagem por segmento.
