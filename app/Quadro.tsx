"use client";

import { useState, type DragEvent } from "react";
import { diasRestantes, FONTES, formatarData, type Certidao, type Fonte } from "@/lib/certidao";
import { formatarCnpj } from "@/lib/cnpj";

export type Estado =
  | { fase: "aguardando"; erro?: string }
  | { fase: "buscando" | "lendo" }
  | { fase: "pronta"; certidao: Certidao; aviso: string | null; arquivo: { nome: string; blob: Blob } | null };

interface Props {
  fonte: Fonte;
  cnpj: string;
  estado: Estado;
  aoReceber: (arquivo: File) => void;
  aoRepetir?: () => void;
}

function Validade({ data }: { data: string | null }) {
  if (!data) return <>Não informada</>;
  const dias = diasRestantes(data);
  const [classe, texto] =
    dias < 0 ? ["vencida", "Vencida"]
    : dias === 0 ? ["perto", "Vence hoje"]
    : dias <= 15 ? ["perto", dias === 1 ? "Vence amanhã" : `Vence em ${dias} dias`]
    : ["valida", "Válida"];
  return (
    <>
      {formatarData(data)} <span className={`selo ${classe}`}>{texto}</span>
    </>
  );
}

function baixar({ nome, blob }: { nome: string; blob: Blob }) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function Quadro({ fonte, cnpj, estado, aoReceber, aoRepetir }: Props) {
  const info = FONTES[fonte];
  const [copiado, setCopiado] = useState<"cnpj" | "codigo" | null>(null);
  const [sobre, setSobre] = useState(false);

  async function copiar(texto: string, qual: "cnpj" | "codigo") {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(qual);
      setTimeout(() => setCopiado(null), 2000);
    } catch {
      setCopiado(null);
    }
  }

  function soltar(e: DragEvent) {
    e.preventDefault();
    setSobre(false);
    const arquivo = e.dataTransfer.files[0];
    if (arquivo) aoReceber(arquivo);
  }

  return (
    <article className="cartao quadro" aria-busy={estado.fase === "buscando" || estado.fase === "lendo"}>
      <h3>{info.titulo}</h3>
      <p className="orgao">{info.orgao}</p>

      {(estado.fase === "buscando" || estado.fase === "lendo") && (
        <p className="andamento" role="status">
          {estado.fase === "lendo" ? "Lendo o arquivo…" : "Consultando o órgão. Pode levar até dois minutos."}
        </p>
      )}

      {estado.fase === "pronta" && (
        <>
          <dl>
            <div>
              <dt>{info.rotuloCodigo}</dt>
              <dd className="codigo">{estado.certidao.codigo ?? "Não informado"}</dd>
            </div>
            <div>
              <dt>Validade</dt>
              <dd>
                <Validade data={estado.certidao.validade} />
              </dd>
            </div>
            {estado.certidao.situacao && (
              <div>
                <dt>Situação</dt>
                <dd>{estado.certidao.situacao}</dd>
              </div>
            )}
            {estado.certidao.razaoSocial && (
              <div>
                <dt>Empresa</dt>
                <dd>{estado.certidao.razaoSocial}</dd>
              </div>
            )}
          </dl>
          {estado.aviso && <p className="aviso">{estado.aviso}</p>}
          <div className="acoes">
            {estado.arquivo ? (
              <button className="botao primario" onClick={() => baixar(estado.arquivo!)}>
                Baixar certidão
              </button>
            ) : (
              <a className="botao primario" href={info.url} target="_blank" rel="noreferrer">
                Baixar no site oficial
              </a>
            )}
            {estado.certidao.codigo && (
              <button className="botao" onClick={() => void copiar(estado.certidao.codigo!, "codigo")}>
                {copiado === "codigo" ? "Copiado" : "Copiar código"}
              </button>
            )}
          </div>
        </>
      )}

      {estado.fase === "aguardando" && (
        <>
          {estado.erro && (
            <p className="erro" role="alert">
              {estado.erro}
            </p>
          )}
          {aoRepetir && estado.erro && (
            <button className="botao" onClick={aoRepetir}>
              Tentar de novo
            </button>
          )}
          <ol>
            <li>
              Abra o site oficial e cole o CNPJ.
              <div className="acoes">
                <a className="botao" href={info.url} target="_blank" rel="noreferrer">
                  Abrir site oficial
                </a>
                <button className="botao" onClick={() => void copiar(formatarCnpj(cnpj), "cnpj")}>
                  {copiado === "cnpj" ? "Copiado" : "Copiar CNPJ"}
                </button>
              </div>
            </li>
            <li>
              {fonte === "receita"
                ? "Emita a certidão e salve o PDF."
                : "Abra o certificado e use Imprimir para salvar em PDF."}
            </li>
            <li>
              Traga o PDF para cá.
              <label
                className={sobre ? "soltar sobre" : "soltar"}
                onDragOver={(e) => {
                  e.preventDefault();
                  setSobre(true);
                }}
                onDragLeave={() => setSobre(false)}
                onDrop={soltar}
              >
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => {
                    const arquivo = e.target.files?.[0];
                    e.target.value = "";
                    if (arquivo) aoReceber(arquivo);
                  }}
                />
                <strong>Escolher PDF</strong> ou arrastar até aqui
              </label>
              <small>O arquivo é lido no seu navegador e não é enviado.</small>
            </li>
          </ol>
        </>
      )}
    </article>
  );
}
