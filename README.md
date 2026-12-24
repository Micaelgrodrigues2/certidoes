# Certidões por CNPJ

Reúne a certidão federal (Receita/PGFN) e o CRF do FGTS (Caixa) de uma empresa, com código, validade e arquivo.

## Como funciona

O usuário digita o CNPJ e as duas certidões aparecem na mesma tela. As consultas são feitas pela API paga da Infosimples, empresa privada sem vínculo com os órgãos, porque a Receita usa hCaptcha e a Caixa bloqueia acessos de servidores.

Configure `INFOSIMPLES_TOKEN` e `CODIGO_ACESSO` (veja `.env.example`). Sem as duas variáveis a busca fica desligada.

## Desenvolvimento

    npm install
    npm run dev
    npm test
    npm run typecheck
