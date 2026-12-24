# Brasil Realidade RP

Protótipo de simulador de vida em mundo aberto 3D, com gráficos leves para dispositivos móveis.

## Executar localmente
Requer Node.js 20+.
```bash
npm install
npm start
``
Abra http://localhost:3000.

## O que está implementado
- Cidade procedural fictícia em 3D (ainda não é o mapa geográfico de São Paulo).
- Câmera em terceira pessoa e controles de teclado/toque.
- Dia/noite, fome, sede e energia.
- Mercado de teste e primeiro trabalho de entregador.
- Carteira e salvamento local no navegador.
- Chat e sincronização básica de jogadores via Socket.IO.

## Limitações
Ainda não é um simulador completo: não há contas, banco de dados, salvamento em nuvem, veículos dirigíveis, interiores, NPCs avançados ou mapa real de São Paulo. O salvamento atual fica apenas no navegador/dispositivo.