/**
 * lista.js
 * Parte principal da tela: totais, marcação em lote, busca e a lista de
 * vendedores separada por situação.
 */

/* ---------- Desenho ---------- */

/** Grupos da lista, na ordem em que aparecem. */
const GRUPOS = [
  {
    titulo: 'Baixados, falta preparar',
    pertence: (vendedor, dia) => temPalmParaPreparar(dia, vendedor.numero),
  },
  {
    titulo: 'Só enviaram palm vazio, cobrar novo envio',
    pertence: (vendedor, dia, data) => precisaReenviar(vendedor, dia, data),
  },
  {
    titulo: 'Aguardando, envio obrigatório',
    pertence: (vendedor, dia, data) =>
      obrigatorioPendente(vendedor, dia, data) && !enviouAlgumPalm(dia, vendedor.numero),
  },
  {
    titulo: 'Ausentes no dia',
    pertence: (vendedor, dia, data) => Boolean(ausenciaNaData(vendedor, data))
      && (!enviouAlgumPalm(dia, vendedor.numero) || soEnviouVazio(dia, vendedor.numero)),
  },
  {
    titulo: 'Prontos',
    pertence: (vendedor, dia) => vendedorPronto(dia, vendedor.numero),
  },
  {
    titulo: 'Outros vendedores, sem palm',
    pertence: (vendedor, dia, data) => !vendedor.enviaTodoDia
      && !ausenciaNaData(vendedor, data)
      && !enviouAlgumPalm(dia, vendedor.numero),
  },
];

function desenharCabecalho() {
  elemento('dia-escolhido').value = estado.dataAberta;
  elemento('data-por-extenso').textContent = textoParaData(estado.dataAberta).toLocaleDateString('pt-BR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

function desenharTotais() {
  const data = estado.dataAberta;
  const dia = obterDia(data);
  const envios = estado.vendedores.flatMap((vendedor) => enviosDoVendedor(dia, vendedor.numero));

  elemento('total-preparar').textContent = envios.filter((envio) => !palmResolvido(envio)).length;
  elemento('total-pendentes').textContent =
    estado.vendedores.filter((vendedor) => obrigatorioPendente(vendedor, dia, data)).length;
  elemento('total-preparados').textContent = envios.filter((envio) => envio.preparado !== undefined).length;
}

/** Busca por número exato ou por parte do nome. */
function combinaComBusca(vendedor) {
  const busca = elemento('busca').value.trim().toLowerCase();
  if (!busca) return true;
  if (/^\d+$/.test(busca)) return vendedor.numero === Number(busca);
  return vendedor.nome.toLowerCase().includes(busca);
}

function desenharLista() {
  const data = estado.dataAberta;
  const dia = obterDia(data);
  const lista = elemento('lista-vendedores');

  if (estado.vendedores.length === 0) {
    lista.innerHTML = '<p class="espaco-abaixo">Nenhum vendedor cadastrado. Abra o Cadastro de vendedores, no fim da página, para incluir o primeiro.</p>';
    return;
  }

  lista.innerHTML = GRUPOS.map(({ titulo, pertence }) => {
    const vendedores = estado.vendedores
      .filter((vendedor) => pertence(vendedor, dia, data))
      .filter(combinaComBusca);
    if (vendedores.length === 0) return '';
    return `
      <section class="grupo">
        <h2>${titulo} (${vendedores.length})</h2>
        ${vendedores.map((vendedor) => htmlVendedor(vendedor, dia, data)).join('')}
      </section>`;
  }).join('') || '<p class="espaco-abaixo">Nenhum vendedor encontrado.</p>';
}

/** Linha de um vendedor. Os atributos data-* dizem o que cada botão faz. */
function htmlVendedor(vendedor, dia, data) {
  const { numero } = vendedor;
  const envios = enviosDoVendedor(dia, numero);
  const temPalm = envios.length > 0;
  const atrasado = envios.some((envio) => preparoAtrasado(envio, data, estado.horarios.prazoPreparo));

  const semPalmValido = !temPalm || soEnviouVazio(dia, numero);
  const ausencia = semPalmValido ? ausenciaNaData(vendedor, data) : undefined;

  let acoes;
  if (temPalm) {
    acoes = envios.map((envio, posicao) => htmlPalm(vendedor, envio, posicao, envios.length)).join('')
      + `<button type="button" data-acao="baixei" data-numero="${numero}">+ Outro palm</button>`
      + (semPalmValido ? htmlControleAusencia(vendedor, ausencia) : '');
  } else {
    acoes = `<button type="button" class="principal" data-acao="baixei" data-numero="${numero}">Baixei</button>`
      + (vendedor.enviaTodoDia ? htmlControleAusencia(vendedor, ausencia) : '');
  }

  return `
    <div class="vendedor ${temPalm ? 'com-palm' : ''} ${atrasado ? 'atrasado' : ''}">
      <b>${numero} ${escapar(vendedor.letra)}</b>
      <div>
        <div class="vendedor-nome">${escapar(vendedor.nome)}</div>
        ${vendedor.supervisor ? `<div class="discreto">Sup.: ${escapar(vendedor.supervisor)}</div>` : ''}
        ${ausencia ? `<div class="discreto">${escapar(textoAusencia(ausencia))}</div>` : ''}
      </div>
      <div class="vendedor-acoes">${acoes}</div>
    </div>`;
}

/** Um palm do vendedor: hora em que foi baixado, situação e botões. */
function htmlPalm(vendedor, envio, posicao, quantidade) {
  const alvo = `data-numero="${vendedor.numero}" data-posicao="${posicao}"`;

  let situacao;
  if (envio.vazio) {
    situacao = '<span class="discreto">Vazio</span>';
  } else if (envio.preparado !== undefined) {
    situacao = `<span class="discreto">Preparado ${escapar(envio.preparado)}</span>`;
  } else {
    situacao = `
      <button type="button" class="principal" data-acao="preparei" ${alvo}>Preparei</button>
      <button type="button" data-acao="vazio" ${alvo}>Vazio</button>`;
  }

  return `
    <div class="palm">
      ${quantidade > 1 ? `<span class="palm-ordem">${posicao + 1}º palm</span>` : ''}
      <input type="time" value="${escapar(envio.baixado)}" ${alvo}
        aria-label="Hora em que baixou ${escapar(vendedor.nome)}, palm ${posicao + 1}">
      ${situacao}
      <button type="button" class="texto" data-acao="desfazer" ${alvo}>Desfazer</button>
    </div>`;
}

/** Lista de motivos ou, se já está ausente, o botão "Voltou". */
function htmlControleAusencia(vendedor, ausencia) {
  if (ausencia) {
    return `<button type="button" data-acao="voltou" data-numero="${vendedor.numero}">Voltou</button>`;
  }
  return `
    <select data-numero="${vendedor.numero}" aria-label="Marcar ausência de ${escapar(vendedor.nome)}">
      <option value="">Ausente…</option>
      ${MOTIVOS_AUSENCIA.map((motivo) => `<option>${motivo}</option>`).join('')}
    </select>`;
}

/* ---------- Ações da pessoa ---------- */

/** Um só tratador para todos os botões da lista, identificados por data-acao. */
function aoClicarNaLista(evento) {
  const botao = evento.target.closest('[data-acao]');
  if (!botao) return;
  const numero = Number(botao.dataset.numero);
  const posicao = Number(botao.dataset.posicao);

  switch (botao.dataset.acao) {
    case 'baixei': registrarPalmsBaixados([numero]); break;
    case 'preparei': marcarPreparado(numero, posicao); break;
    case 'vazio': marcarVazio(numero, posicao); break;
    case 'desfazer': desfazerPalm(numero, posicao); break;
    case 'voltou': registrarVolta(buscarVendedor(numero), estado.dataAberta); break;
  }
}

function aoEscolherAusencia(evento) {
  const campo = evento.target;
  if (campo.tagName !== 'SELECT' || !campo.value) return;
  const vendedor = buscarVendedor(campo.dataset.numero);
  const motivo = campo.value;

  if (motivo === MOTIVO_FERIAS) {
    campo.value = '';
    abrirFormularioDeFerias(vendedor);
  } else {
    registrarAusencia(vendedor, estado.dataAberta, estado.dataAberta, motivo);
  }
}

/**
 * Grava a hora corrigida quando a pessoa sai do campo. Espera um instante para
 * um clique em outro botão ser tratado antes de a lista ser redesenhada.
 */
function aoSairDaHora(evento) {
  const campo = evento.target;
  if (campo.type !== 'time') return;
  const { value: hora, defaultValue: horaAnterior } = campo;
  const { numero, posicao } = campo.dataset;
  const data = estado.dataAberta;

  setTimeout(() => {
    if (hora !== horaAnterior) {
      alterarPalm(data, numero, posicao, (envio) => { envio.baixado = hora; });
    } else {
      desenharTudo();
    }
  });
}

/** Marca vários números de uma vez: "1, 4, 29". */
function aoEnviarLote(evento) {
  evento.preventDefault();
  const campo = elemento('numeros-lote');
  const digitados = [...new Set((campo.value.match(/\d+/g) ?? []).map(Number))];
  if (digitados.length === 0) {
    mostrarMensagem('Digite pelo menos um número.');
    return;
  }

  const dia = obterDia(estado.dataAberta);
  const cadastrados = digitados.filter(buscarVendedor);
  const desconhecidos = digitados.filter((numero) => !buscarVendedor(numero));
  const repetidos = cadastrados.filter((numero) => enviouAlgumPalm(dia, numero));

  if (cadastrados.length > 0 && !registrarPalmsBaixados(cadastrados)) return;
  campo.value = '';

  const partes = [cadastrados.length > 0 ? `Marcados: ${cadastrados.join(', ')}` : 'Nenhum marcado'];
  if (repetidos.length > 0) partes.push(`com mais de um palm no dia: ${repetidos.join(', ')}`);
  if (desconhecidos.length > 0) partes.push(`não cadastrados: ${desconhecidos.join(', ')}`);
  mostrarMensagem(`${partes.join('; ')}.`);
}

function iniciarLista() {
  elemento('dia-anterior').onclick = () => abrirDia(somarDias(estado.dataAberta, -1));
  elemento('dia-seguinte').onclick = () => abrirDia(somarDias(estado.dataAberta, 1));
  elemento('dia-escolhido').onchange = (evento) => abrirDia(evento.target.value);
  elemento('busca').oninput = desenharLista;
  elemento('form-lote').onsubmit = aoEnviarLote;

  const lista = elemento('lista-vendedores');
  lista.addEventListener('click', aoClicarNaLista);
  lista.addEventListener('change', aoEscolherAusencia);
  lista.addEventListener('focusout', aoSairDaHora);
}
