# Certidões por CNPJ

Reúne a certidão federal (Receita/PGFN) e o CRF do FGTS (Caixa) de uma empresa, com código, validade e arquivo.

## Como funciona

A Receita protege a emissão com hCaptcha e a Caixa bloqueia acessos feitos por servidores. O app não contorna isso. Ele tem dois modos:

- **Assistido (padrão, sem custo):** o app abre o site oficial, o usuário emite a certidão e traz o PDF. O código e a validade são lidos no navegador; o arquivo não é enviado.
- **Automático (opcional, pago):** as consultas são feitas pela API da Infosimples, empresa privada sem vínculo com os órgãos. Exige `INFOSIMPLES_TOKEN` e `CODIGO_ACESSO` (veja `.env.example`). Sem as duas variáveis, a rota fica desligada.

## Desenvolvimento

    npm install
    npm run dev
    npm test
    npm run typecheck
