/**
 * relatorio-dados.js
 * Junta os dados do relatório, sem desenhar nada. A tela
 * (relatorio-tela.js) e a planilha (planilha.js) usam estes mesmos dados.
 */

const SITUACAO = {
  PRONTO: 'Pronto',
  FALTA_PREPARAR: 'Falta preparar',
  VAZIO: 'Vazio',
  SEM_PALM: 'Sem palm',
  AUSENTE: 'Ausente',
};

const LEGENDA_FOLHA = 'B = baixado, R = preparado. Sublinhado = envia todo dia.';

/** Lista as datas do período, ou null (com mensagem) se ele não for válido. */
function datasDoPeriodo(de, ate) {
  if (!de || !ate || de > ate) {
    mostrarMensagem('Confira as datas do período.');
    return null;
  }
  const datas = [];
  for (let data = de; data <= ate; data = somarDias(data, 1)) {
    datas.push(data);
    if (datas.length > MAXIMO_DIAS_RELATORIO) {
      mostrarMensagem('Escolha no máximo 3 meses por vez.');
      return null;
    }
  }
  return datas;
}

/**
 * Relatório do período: [{ data, linhas }], só com os dias que têm registro.
 * Devolve null se o período for inválido.
 */
function montarRelatorio(de, ate) {
  return datasDoPeriodo(de, ate)
    ?.map((data) => ({ data, linhas: montarLinhasDoDia(data) }))
    .filter(({ linhas }) => linhas !== null) ?? null;
}

function situacaoDoPalm(envio) {
  if (envio.vazio) return SITUACAO.VAZIO;
  return envio.preparado !== undefined ? SITUACAO.PRONTO : SITUACAO.FALTA_PREPARAR;
}

/**
 * Uma linha por palm e uma para cada obrigatório que não enviou.
 * Lê direto do navegador, sem guardar o dia na memória.
 */
function montarLinhasDoDia(data) {
  const dia = estado.dias[data] ?? lerRegistro(`dia/${data}`);
  if (!dia || (Object.keys(dia.palms).length === 0 && !dia.ultimaConferencia)) return null;

  const obrigatorios = dia.obrigatorios ?? estado.vendedores.filter((vendedor) => vendedor.enviaTodoDia);
  const numerosObrigatorios = new Set(obrigatorios.map((vendedor) => vendedor.numero));
  const linhas = [];

  // Palms recebidos
  for (const [chave, registro] of Object.entries(dia.palms)) {
    const numero = Number(chave);
    const vendedor = buscarVendedor(numero);
    const cobrarReenvio = soEnviouVazio(dia, numero) && !ausenciaNaData(vendedor, data);
    registro.envios.forEach((envio, posicao) => linhas.push({
      numero,
      nome: registro.nome ?? vendedor?.nome ?? '',
      supervisor: registro.supervisor ?? vendedor?.supervisor ?? '',
      obrigatorio: numerosObrigatorios.has(numero),
      ordem: posicao + 1,
      baixado: envio.baixado,
      preparado: envio.preparado,
      situacao: situacaoDoPalm(envio),
      motivoAusencia: '',
      cobrarReenvio,
    }));
  }

  // Obrigatórios sem nenhum palm
  for (const { numero, nome, supervisor } of obrigatorios) {
    if (enviouAlgumPalm(dia, numero)) continue;
    const ausencia = ausenciaNaData(buscarVendedor(numero), data);
    linhas.push({
      numero,
      nome,
      supervisor,
      obrigatorio: true,
      ordem: 0,
      situacao: ausencia ? SITUACAO.AUSENTE : SITUACAO.SEM_PALM,
      motivoAusencia: ausencia?.motivo ?? '',
      cobrarReenvio: false,
    });
  }

  return linhas.sort((a, b) => a.numero - b.numero || a.ordem - b.ordem);
}

/** "Ausente: Férias" ou só o nome da situação. */
function textoSituacao(linha) {
  return linha.motivoAusencia ? `${linha.situacao}: ${linha.motivoAusencia}` : linha.situacao;
}

/** Hora para mostrar: vazia se não aconteceu, "sem hora" se não foi anotada. */
function textoHora(hora) {
  return hora === undefined ? '' : hora || 'sem hora';
}

/** Frase com os totais do dia. */
function resumirDia(linhas) {
  const contar = (situacao) => linhas.filter((linha) => linha.situacao === situacao).length;
  const preparados = contar(SITUACAO.PRONTO);
  const vazios = contar(SITUACAO.VAZIO);
  const ausentes = contar(SITUACAO.AUSENTE);
  const baixados = preparados + vazios + contar(SITUACAO.FALTA_PREPARAR);
  const soVazio = new Set(linhas.filter((linha) => linha.cobrarReenvio).map((linha) => linha.numero)).size;

  const partes = [`${baixados} palms baixados`, `${preparados} preparados`];
  if (vazios > 0) partes.push(`${vazios} vazios`);
  partes.push(`${contar(SITUACAO.SEM_PALM)} obrigatórios sem palm`);
  if (soVazio > 0) partes.push(`${soVazio} só com palm vazio`);
  if (ausentes > 0) partes.push(`${ausentes} ausentes`);
  return partes.join(', ');
}

/* ---------- Folha do dia ---------- */

/**
 * Folha com TODOS os vendedores, dividida em duas metades como na folha de papel.
 * Cada item: { nome, codigo, cinza, obrigatorio, baixado, preparado, quantidade }
 */
function montarFolha(linhas) {
  const linhasPorNumero = new Map(estado.vendedores.map((vendedor) => [vendedor.numero, []]));
  for (const linha of linhas) {
    // Quem já saiu do cadastro continua aparecendo nos dias antigos
    if (!linhasPorNumero.has(linha.numero)) linhasPorNumero.set(linha.numero, []);
    linhasPorNumero.get(linha.numero).push(linha);
  }

  const itens = [...linhasPorNumero]
    .sort(([a], [b]) => a - b)
    .map(([numero, linhasDoVendedor]) => montarItemDaFolha(numero, linhasDoVendedor));
  const metade = Math.floor(itens.length / 2);
  return [itens.slice(0, metade), itens.slice(metade)];
}

function montarItemDaFolha(numero, linhas) {
  const vendedor = buscarVendedor(numero);
  const letra = vendedor?.letra ?? '';
  const cinza = letra === LETRA_LINHA_CINZA;
  const palms = linhas.filter((linha) => linha.ordem > 0);
  const contar = (situacao) => palms.filter((palm) => palm.situacao === situacao).length;
  const vazios = contar(SITUACAO.VAZIO);

  let quantidade = linhas[0]?.motivoAusencia ?? '';
  if (palms.length > 0) {
    quantidade = vazios > 0
      ? `${palms.length} (${vazios} vazio${vazios > 1 ? 's' : ''})`
      : palms.length;
  }

  return {
    nome: linhas[0]?.nome ?? vendedor.nome,
    codigo: `${numero}${cinza ? '\u00a0' : ''}${letra}`, // \u00a0 é um espaço que não quebra a linha
    cinza,
    obrigatorio: linhas.some((linha) => linha.obrigatorio),
    baixado: palms.length > 0,
    preparado: contar(SITUACAO.PRONTO) > 0 && contar(SITUACAO.FALTA_PREPARAR) === 0,
    quantidade,
  };
}

/** Bolinha cheia quando a etapa foi concluída, como na folha de papel. */
function bolinha(concluido) {
  return concluido ? '●' : '○';
}
