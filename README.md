# Certidões por CNPJ

Aplicação independente para consultar a certidão federal (Receita Federal/PGFN) e o Certificado de Regularidade do FGTS (CRF), a partir de um CNPJ.

## Estratégia híbrida

- **Automático:** quando as credenciais da Infosimples estão configuradas, a aplicação consulta as duas fontes em paralelo e apresenta código, validade, situação e o link de emissão/visualização retornado pelo provedor.
- **Assistido:** sem credenciais, ou quando uma consulta automática falha, a aplicação mantém o CNPJ na tela e oferece o acesso direto ao portal oficial correspondente para concluir a consulta manualmente.

A aplicação não tenta contornar CAPTCHA, filas, bloqueios ou outros controles de acesso. O Camoucat não faz parte do fluxo da Vercel: automação de navegador exige processo e infraestrutura persistentes próprios e só deve ser usada em fluxos autorizados.

## Fontes

- Receita Federal/PGFN: https://servicos.receitafederal.gov.br/servico/certidoes/#/home/cnpj
- Caixa/FGTS: https://consulta-crf.caixa.gov.br/consulta-crf

## Configuração

Crie as variáveis no ambiente local e na Vercel:

- `INFOSIMPLES_TOKEN`: token da conta Infosimples. Cada consulta pode gerar cobrança no provedor.
- `CODIGO_ACESSO`: senha compartilhada que autoriza o uso da consulta automática e protege os créditos da API.

Sem as duas variáveis, o modo assistido continua disponível; nenhuma consulta paga é disparada.

## Desenvolvimento

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build
```

## Implantação na Vercel

Importe o repositório, configure as duas variáveis de ambiente para ativar o modo automático e publique. Se as credenciais ainda não estiverem disponíveis, publique sem elas para validar primeiro o modo assistido.

## Próximos passos

1. Validar os nomes dos campos e os links de recibo retornados pela conta Infosimples para as duas fontes.
2. Testar emissão, renovação e casos de indisponibilidade com CNPJs autorizados.
3. Avaliar integrações oficiais diretas e mecanismos de proteção contra abuso antes de liberar consultas pagas ao público.
