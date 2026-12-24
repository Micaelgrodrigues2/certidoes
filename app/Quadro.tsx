"use client";

import { useState } from "react";
import { diasRestantes, FONTES, formatarData, type Certidao, type Fonte } from "@/lib/certidao";

export type Estado =
  | { fase: "buscando" }
  | { fase: "falhou"; erro: string }
  | { fase: "pronta"; certidao: Certidao; aviso: string | null; arquivo: { nome: string; blob: Blob } | null };

interface Props {
  fonte: Fonte;
  estado: Estado;
  aoRepetir: () => void;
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

export default function Quadro({ fonte, estado, aoRepetir }: Props) {
  const info = FONTES[fonte];
  const [copiado, setCopiado] = useState(false);

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <article className="cartao quadro" aria-busy={estado.fase === "buscando"}>
      <h3>{info.titulo}</h3>
      <p className="orgao">{info.orgao}</p>

      {estado.fase === "buscando" && (
        <p className="andamento" role="status">
          Consultando o órgão. Pode levar até dois minutos.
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
              <button className="botao" onClick={() => void copiar(estado.certidao.codigo!)}>
                {copiado ? "Copiado" : "Copiar código"}
              </button>
            )}
          </div>
        </>
      )}

      {estado.fase === "falhou" && (
        <>
          <p className="erro" role="alert">
            {estado.erro}
          </p>
          <button className="botao" onClick={aoRepetir}>
            Tentar de novo
          </button>
        </>
      )}
    </article>
  );
}
