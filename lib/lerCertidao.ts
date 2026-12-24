import { lerData, type Certidao, type Fonte } from "./certidao";
import { limparCnpj } from "./cnpj";

const CNPJ = /[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d{2}/i;

export type Leitura =
  | { ok: true; certidao: Certidao; aviso: string | null }
  | { ok: false; erro: string };

/** Extrai código e validade do texto de uma certidão baixada no site oficial. */
export function lerTexto(textoBruto: string, fonte: Fonte, cnpj: string): Leitura {
  const texto = textoBruto.normalize("NFC").replace(/\s+/g, " ");
  if (!texto.trim()) {
    return { ok: false, erro: "Este PDF não tem texto para ler. Use o arquivo original, não uma foto ou digitalização." };
  }

  const pareceReceita = /d[ií]vida ativa da uni[ãa]o|tribut[aá]rios federais/i.test(texto);
  const pareceFgts = /regularidade do fgts/i.test(texto);
  if (fonte === "receita" ? !pareceReceita : !pareceFgts) {
    return { ok: false, erro: "Este arquivo não parece ser a certidão deste quadro. Confira se não trocou os arquivos." };
  }

  const noDocumento = texto.match(CNPJ)?.[0];
  if (noDocumento) {
    // A certidão federal sai no CNPJ da matriz e vale para as filiais: basta a mesma raiz.
    const tamanho = fonte === "receita" ? 8 : 14;
    if (limparCnpj(noDocumento).slice(0, tamanho) !== limparCnpj(cnpj).slice(0, tamanho)) {
      return { ok: false, erro: `Esta certidão é do CNPJ ${noDocumento}, diferente do que você buscou.` };
    }
  }

  const codigo =
    fonte === "receita"
      ? texto.match(/controle da certid[ãa]o\s*:?\s*([0-9A-F]{4}(?:\s?\.\s?[0-9A-F]{4}){3})/i)?.[1]
      : texto.match(/certifica[çc][ãa]o n[úu]mero\s*:?\s*(\d{10,})/i)?.[1];
  const validade =
    fonte === "receita"
      ? texto.match(/v[áa]lida at[ée]\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1]
      : texto.match(/validade\s*:?\s*\d{2}\/\d{2}\/\d{4}\s*a\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1];

  if (!codigo && !validade) {
    return { ok: false, erro: "Não encontrei o código nem a validade neste arquivo." };
  }

  let situacao: string | null = null;
  if (fonte === "receita") {
    if (/positiva com efeitos? de negativa/i.test(texto)) situacao = "Positiva com efeitos de negativa";
    else if (/certid[ãa]o negativa/i.test(texto)) situacao = "Negativa";
  } else if (/situa[çc][ãa]o regular/i.test(texto)) situacao = "Regular";

  return {
    ok: true,
    certidao: {
      fonte,
      codigo: codigo?.replace(/\s/g, "").toUpperCase() ?? null,
      validade: lerData(validade),
      situacao,
      razaoSocial: null,
    },
    aviso: noDocumento ? null : "Não consegui confirmar o CNPJ dentro do arquivo. Confira antes de usar.",
  };
}
