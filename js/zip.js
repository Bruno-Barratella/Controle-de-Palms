/**
 * zip.js
 * Cria um arquivo .zip sem compressão. É necessário porque um .xlsx é, por
 * dentro, um .zip com arquivos XML. Feito aqui para o programa não depender de
 * bibliotecas nem de internet. Não é preciso mexer neste arquivo para mudar a
 * planilha: use planilha.js.
 */

/** Tabela usada no cálculo do CRC-32, o código que confirma se o arquivo está íntegro. */
const TABELA_CRC = Array.from({ length: 256 }, (_, indice) => {
  let valor = indice;
  for (let bit = 0; bit < 8; bit++) {
    valor = valor & 1 ? 0xEDB88320 ^ (valor >>> 1) : valor >>> 1;
  }
  return valor >>> 0;
});

function calcularCrc(bytes) {
  let crc = 0xFFFFFFFF;
  for (const byte of bytes) crc = TABELA_CRC[(crc ^ byte) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

/** Converte uma lista de [tamanho em bytes, valor] em bytes. */
function montarBytes(campos) {
  const total = campos.reduce((soma, [tamanho]) => soma + tamanho, 0);
  const visao = new DataView(new ArrayBuffer(total));
  let posicao = 0;
  for (const [tamanho, valor] of campos) {
    if (tamanho === 2) visao.setUint16(posicao, valor, true);
    else visao.setUint32(posicao, valor, true);
    posicao += tamanho;
  }
  return new Uint8Array(visao.buffer);
}

function juntarBytes(partes) {
  const resultado = new Uint8Array(partes.reduce((soma, parte) => soma + parte.length, 0));
  let posicao = 0;
  for (const parte of partes) {
    resultado.set(parte, posicao);
    posicao += parte.length;
  }
  return resultado;
}

/**
 * @param {[string, string][]} arquivos lista de [caminho dentro do zip, conteúdo em texto]
 * @returns {Uint8Array} bytes do arquivo .zip
 */
function criarZip(arquivos) {
  const codificador = new TextEncoder();
  const conteudos = [];
  const indice = [];
  let posicao = 0;

  for (const [caminho, texto] of arquivos) {
    const nome = codificador.encode(caminho);
    const dados = codificador.encode(texto);
    const cabecalho = [
      [2, 20],                    // versão do formato
      [2, 0x0800],                // nomes em UTF-8
      [2, 0],                     // sem compressão
      [2, 0], [2, 33],            // hora e data fixas (01/01/1980)
      [4, calcularCrc(dados)],
      [4, dados.length],          // tamanho comprimido
      [4, dados.length],          // tamanho original
      [2, nome.length],
      [2, 0],                     // sem campo extra
    ];

    conteudos.push(montarBytes([[4, 0x04034b50], ...cabecalho]), nome, dados);
    indice.push(montarBytes([
      [4, 0x02014b50],
      [2, 20],
      ...cabecalho,
      [2, 0], [2, 0], [2, 0], [4, 0], // comentário, disco e atributos
      [4, posicao],                   // onde o arquivo começa
    ]), nome);
    posicao += 30 + nome.length + dados.length;
  }

  const bytesDoIndice = juntarBytes(indice);
  const encerramento = montarBytes([
    [4, 0x06054b50],
    [2, 0], [2, 0],
    [2, arquivos.length], [2, arquivos.length],
    [4, bytesDoIndice.length],
    [4, posicao],
    [2, 0],
  ]);
  return juntarBytes([...conteudos, bytesDoIndice, encerramento]);
}
