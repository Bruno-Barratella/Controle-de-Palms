/**
 * planilha.js
 * Monta o arquivo do Excel (.xlsx) do relatório, com:
 *   - uma aba por dia, no estilo da folha de papel e pronta para imprimir em A4;
 *   - a aba "Lista com filtro", com todos os palms do período.
 */

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const FORMATOS = 'http://schemas.openxmlformats.org';
const XML_PLANILHA = `${FORMATOS}/spreadsheetml/2006/main`;
const XML_RELACOES = `${FORMATOS}/officeDocument/2006/relationships`;
const XML_PACOTE = `${FORMATOS}/package/2006`;
const TIPO_PLANILHA = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

const NOME_ABA_LISTA = 'Lista com filtro';

/* ---------- Estilos ---------- */

/** Borda preta fina, centralizado. Usado em todas as células da folha. */
function estiloDaFolha(fonte, cinza = false) {
  return `<xf xfId="0" numFmtId="0" fontId="${fonte}" fillId="${cinza ? 3 : 0}" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`;
}

/** Fontes: a posição na lista é o número usado em estiloDaFolha(). */
const FONTES = [
  { tamanho: 11 },                                   // 0 normal
  { tamanho: 11, marcas: '<b/>', cor: 'FFFFFFFF' },  // 1 cabeçalho da lista
  { tamanho: 16, marcas: '<b/>' },                   // 2 título da folha
  { tamanho: 11, marcas: '<b/>' },                   // 3 negrito
  { tamanho: 11, marcas: '<b/><i/><u/>' },           // 4 obrigatório: itálico e sublinhado
  { tamanho: 14 },                                   // 5 bolinhas
];

/** Cada estilo tem um nome; o número que o Excel usa é a posição dele aqui. */
const ESTILOS = {
  normal: '<xf xfId="0" numFmtId="0" fontId="0" fillId="0" borderId="0"/>',
  cabecalho: '<xf xfId="0" numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/>',
  data: '<xf xfId="0" numFmtId="164" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"/>',
  hora: '<xf xfId="0" numFmtId="165" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"/>',
  folhaTitulo: estiloDaFolha(2),
  folhaTexto: estiloDaFolha(3),
  folhaTextoCinza: estiloDaFolha(3, true),
  folhaObrigatorio: estiloDaFolha(4),
  folhaObrigatorioCinza: estiloDaFolha(4, true),
  folhaBolinha: estiloDaFolha(5),
  folhaBolinhaCinza: estiloDaFolha(5, true),
};

function numeroDoEstilo(nome) {
  return Object.keys(ESTILOS).indexOf(nome);
}

function xmlEstilos() {
  const fontes = FONTES.map(({ tamanho, marcas = '', cor = 'FF000000' }) =>
    `<font>${marcas}<sz val="${tamanho}"/><color rgb="${cor}"/><name val="Calibri"/></font>`).join('');
  const preenchimento = (cor) => `<fill><patternFill patternType="solid"><fgColor rgb="${cor}"/></patternFill></fill>`;
  const lados = ['left', 'right', 'top', 'bottom'];
  const bordaPreta = lados.map((lado) => `<${lado} style="thin"><color rgb="FF000000"/></${lado}>`).join('');
  const semBorda = lados.map((lado) => `<${lado}/>`).join('');
  const estilos = Object.values(ESTILOS);

  return `${XML}<styleSheet xmlns="${XML_PLANILHA}">`
    + '<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="hh:mm"/></numFmts>'
    + `<fonts count="${FONTES.length}">${fontes}</fonts>`
    + '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
    + `${preenchimento('FF141210')}${preenchimento('FFA6A6A6')}</fills>`
    + `<borders count="2"><border>${semBorda}<diagonal/></border><border>${bordaPreta}<diagonal/></border></borders>`
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + `<cellXfs count="${estilos.length}">${estilos.join('')}</cellXfs>`
    + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}

/* ---------- Células ---------- */

/** Cria uma célula de número ou de texto, conforme o valor. */
function celula(valor, estilo = 'normal') {
  const numero = numeroDoEstilo(estilo);
  if (typeof valor === 'number') return `<c s="${numero}"><v>${valor}</v></c>`;
  const texto = escapar(String(valor ?? '').replace(/[\x00-\x1f]/g, ' '));
  return `<c t="inlineStr" s="${numero}"><is><t xml:space="preserve">${texto}</t></is></c>`;
}

/** O Excel guarda datas como a quantidade de dias desde 30/12/1899. */
function celulaDeData(data) {
  const [ano, mes, dia] = data.split('-').map(Number);
  return celula(Date.UTC(ano, mes - 1, dia) / 86400000 + 25569, 'data');
}

/** O Excel guarda horas como fração do dia: 12:00 é 0,5. */
function celulaDeHora(hora) {
  const minutos = horaParaMinutos(hora);
  return minutos === null ? celula(textoHora(hora)) : celula(minutos / 1440, 'hora');
}

function xmlLinha(celulas, altura) {
  const tamanho = altura ? ` ht="${altura}" customHeight="1"` : '';
  return `<row${tamanho}>${celulas.join('')}</row>`;
}

function xmlColunas(larguras) {
  const colunas = larguras.map((largura, indice) =>
    `<col min="${indice + 1}" max="${indice + 1}" width="${largura}" customWidth="1"/>`);
  return `<cols>${colunas.join('')}</cols>`;
}

/* ---------- Aba "Lista com filtro" ---------- */

function montarAbaLista(relatorio) {
  const titulos = ['Data', 'Número', 'Vendedor', 'Supervisor', 'Obrigatório', 'Palm do dia', 'Baixado às', 'Preparado às', 'Situação'];
  const linhas = relatorio.flatMap(({ data, linhas: linhasDoDia }) => linhasDoDia.map((linha) => xmlLinha([
    celulaDeData(data),
    celula(linha.numero),
    celula(linha.nome),
    celula(linha.supervisor),
    celula(linha.obrigatorio ? 'Sim' : 'Não'),
    celula(linha.ordem || ''),
    celulaDeHora(linha.baixado),
    celulaDeHora(linha.preparado),
    celula(textoSituacao(linha)),
  ])));
  const ultimaLinha = linhas.length + 1;

  return {
    nome: NOME_ABA_LISTA,
    ultimaLinha,
    // "pane" deixa o cabeçalho fixo; "autoFilter" liga o filtro das colunas
    xml: '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
      + xmlColunas([13, 11, 24, 30, 14, 14, 13, 15, 20])
      + `<sheetData>${xmlLinha(titulos.map((titulo) => celula(titulo, 'cabecalho')))}${linhas.join('')}</sheetData>`
      + `<autoFilter ref="A1:I${ultimaLinha}"/>`,
  };
}

/* ---------- Aba com a folha de um dia ---------- */

/** As cinco células de um vendedor na folha. */
function celulasDaFolha(item) {
  if (!item) return Array(5).fill(celula('', 'folhaTexto'));
  const cinza = item.cinza ? 'Cinza' : '';
  return [
    celula(item.nome.toUpperCase(), (item.obrigatorio ? 'folhaObrigatorio' : 'folhaTexto') + cinza),
    celula(item.codigo, `folhaTexto${cinza}`),
    celula(bolinha(item.baixado), `folhaBolinha${cinza}`),
    celula(bolinha(item.preparado), `folhaBolinha${cinza}`),
    celula(item.quantidade, `folhaTexto${cinza}`),
  ];
}

function montarAbaFolha({ data, linhas }) {
  const [esquerda, direita] = montarFolha(linhas);
  const cabecalho = (titulos) => xmlLinha([...titulos, ...titulos].map((titulo) => celula(titulo, 'folhaTexto')));
  const titulo = [celula(dataBrasileira(data), 'folhaTitulo'), ...Array(9).fill(celula('', 'folhaTitulo'))];
  const mescladas = ['A1:J1', 'A2:A3', 'B2:B3', 'C2:D2', 'E2:E3', 'F2:F3', 'G2:G3', 'H2:I2', 'J2:J3'];

  return {
    nome: dataBrasileira(data).replaceAll('/', '-'), // o Excel não aceita "/" no nome da aba
    xml: '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
      + '<sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews>'
      + xmlColunas([18, 8, 5, 5, 15, 18, 8, 5, 5, 15])
      + '<sheetData>'
      + xmlLinha(titulo, 26)
      + cabecalho(['VENDEDOR', 'Nº', 'STATUS', '', 'QTDE PALMS'])
      + cabecalho(['', '', 'B', 'R', ''])
      // A metade direita pode ter um vendedor a mais, por isso ela conduz as linhas
      + direita.map((item, indice) => xmlLinha([...celulasDaFolha(esquerda[indice]), ...celulasDaFolha(item)], 20)).join('')
      + xmlLinha([celula(LEGENDA_FOLHA)])
      + '</sheetData>'
      + `<mergeCells count="${mescladas.length}">${mescladas.map((area) => `<mergeCell ref="${area}"/>`).join('')}</mergeCells>`
      // Impressão: A4 (paperSize 9), em pé, tudo em uma página
      + '<printOptions horizontalCentered="1"/>'
      + '<pageMargins left="0.4" right="0.4" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>'
      + '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"/>',
  };
}

/* ---------- Arquivo completo ---------- */

/**
 * @param {{data: string, linhas: object[]}[]} relatorio resultado de montarRelatorio()
 * @returns {Uint8Array} bytes do arquivo .xlsx
 */
function criarPlanilha(relatorio) {
  const lista = montarAbaLista(relatorio);
  const folhas = relatorio.map(montarAbaFolha);
  // Um dia: a folha vem na frente. Vários dias: a lista vem na frente.
  const abas = relatorio.length === 1 ? [...folhas, lista] : [lista, ...folhas];

  const tiposDasAbas = abas.map((_, indice) =>
    `<Override PartName="/xl/worksheets/sheet${indice + 1}.xml" ContentType="${TIPO_PLANILHA}.worksheet+xml"/>`).join('');
  const listaDeAbas = abas.map((aba, indice) =>
    `<sheet name="${aba.nome}" sheetId="${indice + 1}" r:id="rId${indice + 1}"/>`).join('');
  const ligacoesDasAbas = abas.map((_, indice) =>
    `<Relationship Id="rId${indice + 1}" Type="${XML_RELACOES}/worksheet" Target="worksheets/sheet${indice + 1}.xml"/>`).join('');

  return criarZip([
    ['[Content_Types].xml', `${XML}<Types xmlns="${XML_PACOTE}/content-types">`
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + `<Override PartName="/xl/workbook.xml" ContentType="${TIPO_PLANILHA}.sheet.main+xml"/>`
      + `<Override PartName="/xl/styles.xml" ContentType="${TIPO_PLANILHA}.styles+xml"/>`
      + `${tiposDasAbas}</Types>`],
    ['_rels/.rels', `${XML}<Relationships xmlns="${XML_PACOTE}/relationships">`
      + `<Relationship Id="rId1" Type="${XML_RELACOES}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${XML}<workbook xmlns="${XML_PLANILHA}" xmlns:r="${XML_RELACOES}"><sheets>${listaDeAbas}</sheets>`
      + `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="${abas.indexOf(lista)}" hidden="1">`
      + `'${NOME_ABA_LISTA}'!$A$1:$I$${lista.ultimaLinha}</definedName></definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="${XML_PACOTE}/relationships">${ligacoesDasAbas}`
      + `<Relationship Id="rId${abas.length + 1}" Type="${XML_RELACOES}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', xmlEstilos()],
    ...abas.map((aba, indice) => [
      `xl/worksheets/sheet${indice + 1}.xml`,
      `${XML}<worksheet xmlns="${XML_PLANILHA}">${aba.xml}</worksheet>`,
    ]),
  ]);
}
