"use client";

import { useRef, useState, type FormEvent } from "react";
import type { Fonte } from "@/lib/certidao";
import { cnpjValido, formatarCnpj, limparCnpj } from "@/lib/cnpj";
import type { Resultado } from "@/lib/infosimples";
import Quadro, { type Estado } from "./Quadro";

const FONTES: Fonte[] = ["receita", "fgts"];
const INICIAL: Record<Fonte, Estado> = { receita: { fase: "buscando" }, fgts: { fase: "buscando" } };

export default function Busca({ configurado }: { configurado: boolean }) {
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
      if (!r.ok) return mudar(id, fonte, { fase: "falhou", erro: corpo.erro });
      const { certidao, arquivo, mensagem } = corpo as Resultado;
      const blob = arquivo && new Blob([Uint8Array.from(atob(arquivo.dados), (c) => c.charCodeAt(0))], { type: arquivo.tipo });
      mudar(id, fonte, {
        fase: "pronta",
        certidao,
        aviso: mensagem,
        arquivo: arquivo && blob ? { nome: arquivo.nome, blob } : null,
      });
    } catch {
      mudar(id, fonte, { fase: "falhou", erro: "Não consegui falar com o servidor. Tente de novo." });
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!cnpjValido(campo)) return setErro("Confira o CNPJ: os dígitos não batem.");
    if (!codigoAcesso) return setErro("Digite o código de acesso.");
    const alvo = limparCnpj(campo);
    const id = ++busca.current;
    setErro(null);
    setCnpj(alvo);
    setEstados(INICIAL);
    FONTES.forEach((f) => void consultar(id, f, alvo));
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
        <label className="campo acesso">
          <span>Código de acesso</span>
          <input type="password" value={codigoAcesso} onChange={(e) => setCodigoAcesso(e.target.value)} />
        </label>
        <button className="botao primario" disabled={!configurado}>Buscar certidões</button>
        {erro && (
          <p className="erro" id="erro-busca" role="alert">
            {erro}
          </p>
        )}
        {!configurado && <p className="aviso">A busca ainda não foi ligada: falta cadastrar a chave da API.</p>}
      </form>

      {cnpj && (
        <section aria-label={`Certidões do CNPJ ${formatarCnpj(cnpj)}`}>
          <h2 className="alvo">{formatarCnpj(cnpj)}</h2>
          <div className="quadros">
            {FONTES.map((f) => (
              <Quadro
                key={`${cnpj}-${f}`}
                fonte={f}
                estado={estados[f]}
                aoRepetir={() => void consultar(busca.current, f, cnpj)}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
