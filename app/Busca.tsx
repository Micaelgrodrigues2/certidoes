"use client";

import { useRef, useState, type FormEvent } from "react";
import type { Fonte } from "@/lib/certidao";
import { cnpjValido, formatarCnpj, limparCnpj } from "@/lib/cnpj";
import type { Resultado } from "@/lib/infosimples";
import { lerTexto } from "@/lib/lerCertidao";
import { textoDoPdf } from "@/lib/pdf";
import Quadro, { type Estado } from "./Quadro";

const FONTES: Fonte[] = ["receita", "fgts"];
const INICIAL: Record<Fonte, Estado> = { receita: { fase: "aguardando" }, fgts: { fase: "aguardando" } };

export default function Busca({ automatico }: { automatico: boolean }) {
  const [campo, setCampo] = useState("");
  const [codigoAcesso, setCodigoAcesso] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [cnpj, setCnpj] = useState<string | null>(null);
  const [estados, setEstados] = useState(INICIAL);
  const busca = useRef(0); // descarta respostas de uma busca anterior

  const mudar = (id: number, fonte: Fonte, estado: Estado) => {
    if (id === busca.current) setEstados((e) => ({ ...e, [fonte]: estado }));
  };

  async function consultar(id: number, fonte: Fonte, alvo: string) {
    mudar(id, fonte, { fase: "buscando" });
    try {
      const r = await fetch("/api/certidoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cnpj: alvo, fonte, codigoAcesso }),
      });
      const corpo = await r.json();
      if (!r.ok) return mudar(id, fonte, { fase: "aguardando", erro: corpo.erro });
      const { certidao, arquivo, mensagem } = corpo as Resultado;
      const blob = arquivo && new Blob([Uint8Array.from(atob(arquivo.dados), (c) => c.charCodeAt(0))], { type: arquivo.tipo });
      mudar(id, fonte, {
        fase: "pronta",
        certidao,
        aviso: mensagem,
        arquivo: arquivo && blob ? { nome: arquivo.nome, blob } : null,
      });
    } catch {
      mudar(id, fonte, { fase: "aguardando", erro: "Não consegui falar com o servidor. Tente de novo." });
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!cnpjValido(campo)) return setErro("Confira o CNPJ: os dígitos não batem.");
    if (automatico && !codigoAcesso) return setErro("Digite o código de acesso.");
    const alvo = limparCnpj(campo);
    const id = ++busca.current;
    setErro(null);
    setCnpj(alvo);
    setEstados(INICIAL);
    if (automatico) FONTES.forEach((f) => void consultar(id, f, alvo));
  }

  async function receberArquivo(fonte: Fonte, arquivo: File) {
    if (!cnpj) return;
    const id = busca.current;
    mudar(id, fonte, { fase: "lendo" });
    try {
      const leitura = lerTexto(await textoDoPdf(arquivo), fonte, cnpj);
      if (!leitura.ok) return mudar(id, fonte, { fase: "aguardando", erro: leitura.erro });
      const nome = `${fonte === "receita" ? "certidao-federal" : "crf-fgts"}-${cnpj}.pdf`;
      mudar(id, fonte, { fase: "pronta", certidao: leitura.certidao, aviso: leitura.aviso, arquivo: { nome, blob: arquivo } });
    } catch {
      mudar(id, fonte, { fase: "aguardando", erro: "Não consegui abrir este arquivo. Ele precisa ser um PDF." });
    }
  }

  return (
    <main className="pagina">
      <header>
        <h1>Certidões por CNPJ</h1>
        <p>Certidão federal e certificado do FGTS, com código, validade e arquivo no mesmo lugar.</p>
      </header>

      <form className="cartao busca" onSubmit={enviar} noValidate>
        <label className="campo">
          <span>CNPJ</span>
          <input
            value={campo}
            onChange={(e) => setCampo(formatarCnpj(e.target.value))}
            placeholder="00.000.000/0000-00"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro ? "erro-busca" : undefined}
          />
        </label>
        {automatico && (
          <label className="campo acesso">
            <span>Código de acesso</span>
            <input type="password" value={codigoAcesso} onChange={(e) => setCodigoAcesso(e.target.value)} />
          </label>
        )}
        <button className="botao primario">Buscar certidões</button>
        {erro && (
          <p className="erro" id="erro-busca" role="alert">
            {erro}
          </p>
        )}
      </form>

      {cnpj && (
        <section aria-label={`Certidões do CNPJ ${formatarCnpj(cnpj)}`}>
          <h2 className="alvo">{formatarCnpj(cnpj)}</h2>
          <div className="quadros">
            {FONTES.map((f) => (
              <Quadro
                key={`${cnpj}-${f}`}
                fonte={f}
                cnpj={cnpj}
                estado={estados[f]}
                aoReceber={(a) => void receberArquivo(f, a)}
                aoRepetir={automatico ? () => void consultar(busca.current, f, cnpj) : undefined}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
