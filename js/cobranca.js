/**
 * cobranca.js
 * Agrupa os obrigatórios pendentes por supervisor e monta a mensagem de cobrança.
 */

/** Devolve [[supervisor, [vendedores]], ...] com os pendentes do dia aberto. */
function pendentesPorSupervisor() {
  const data = estado.dataAberta;
  const dia = obterDia(data);
  const grupos = new Map();
  for (const vendedor of estado.vendedores) {
    if (!obrigatorioPendente(vendedor, dia, data)) continue;
    const supervisor = vendedor.supervisor || SEM_SUPERVISOR;
    grupos.set(supervisor, [...(grupos.get(supervisor) ?? []), vendedor]);
  }
  return [...grupos];
}

function desenharCobranca() {
  const dia = obterDia(estado.dataAberta);
  elemento('lista-cobranca').innerHTML = pendentesPorSupervisor().map(([supervisor, vendedores]) => {
    const nomes = vendedores.map((vendedor) =>
      `${vendedor.numero} ${vendedor.nome}${soEnviouVazio(dia, vendedor.numero) ? ' (só vazio)' : ''}`);
    return `
      <div class="cartao">
        <div>
          <b>${escapar(supervisor)}</b> ${escapar(vendedores[0].telefone)}
          <div class="discreto">${escapar(nomes.join(', '))}</div>
        </div>
        <button type="button" data-supervisor="${escapar(supervisor)}">Copiar mensagem</button>
      </div>`;
  }).join('') || '<p>Nenhum obrigatório para cobrar.</p>';
}

/** Separa quem não enviou de quem só enviou palm vazio. */
function montarMensagem(supervisor, vendedores) {
  const dia = obterDia(estado.dataAberta);
  const diaEMes = dataBrasileira(estado.dataAberta).slice(0, 5);
  const juntarNomes = (lista) => lista.map((vendedor) => `${vendedor.numero} ${vendedor.nome}`).join(', ');
  const semPalm = vendedores.filter((vendedor) => !enviouAlgumPalm(dia, vendedor.numero));
  const soVazio = vendedores.filter((vendedor) => enviouAlgumPalm(dia, vendedor.numero));

  const frases = [supervisor === SEM_SUPERVISOR ? 'Oi!' : `Oi, ${supervisor.split(' ')[0]}!`];
  if (semPalm.length > 0) frases.push(`Ainda não recebi os palms de ${diaEMes} de: ${juntarNomes(semPalm)}.`);
  if (soVazio.length > 0) frases.push(`Só recebi palm vazio de ${diaEMes} de: ${juntarNomes(soVazio)}.`);
  frases.push('Pode verificar com eles, por favor?');
  return frases.join(' ');
}

async function aoCopiarMensagem(evento) {
  const botao = evento.target.closest('[data-supervisor]');
  if (!botao) return;
  const { supervisor } = botao.dataset;
  const [, vendedores] = pendentesPorSupervisor().find(([nome]) => nome === supervisor);
  const mensagem = montarMensagem(supervisor, vendedores);
  try {
    await navigator.clipboard.writeText(mensagem);
    mostrarMensagem('Mensagem copiada.');
  } catch {
    mostrarMensagem(mensagem); // sem permissão para copiar: mostra o texto na tela
  }
}

function iniciarCobranca() {
  elemento('lista-cobranca').onclick = aoCopiarMensagem;
}
