/** Lê o texto de um PDF no próprio navegador; o arquivo não é enviado a nenhum servidor. */
export async function textoDoPdf(arquivo: File): Promise<string> {
  const { getDocument } = await import("pdfjs-dist/webpack.mjs");
  const tarefa = getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) });
  try {
    const pdf = await tarefa.promise;
    const paginas: string[] = [];
    for (let n = 1; n <= Math.min(pdf.numPages, 5); n++) {
      const conteudo = await (await pdf.getPage(n)).getTextContent();
      paginas.push(conteudo.items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join(" "));
    }
    return paginas.join("\n");
  } finally {
    await tarefa.destroy();
  }
}
