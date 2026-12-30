/**
 * relatorio-tela.js
 * Mostra o relatório na página. Cada dia começa só com o resumo; a folha é
 * montada quando a pessoa toca em "Mostrar mais", para a página ficar leve.
 */

let linhasPorData = {}; // relatório que está na tela: { data: linhas }

/* ---------- Desenho ---------- */

function htmlFolha(linhas) {
  const metades = montarFolha(linhas).map((itens) => `
    <table>
      <thead>
        <tr><th rowspan="2">Vendedor</th><th rowspan="2">Nº</th><th colspan="2">Status</th><th rowspan="2">Qtde palms</th></tr>
        <tr><th>B</th><th>R</th></tr>
      </thead>
      <tbody>
        ${itens.map((item) => `
          <tr class="${item.cinza ? 'linha-cinza' : ''}">
            <td class="${item.obrigatorio ? 'obrigatorio' : ''}">${escapar(item.nome)}</td>
            <td>${escapar(item.codigo)}</td>
            <td class="bolinha">${bolinha(item.baixado)}</td>
            <td class="bolinha">${bolinha(item.preparado)}</td>
            <td>${escapar(item.quantidade)}</td>
          </tr>`).join('')}
      </tbody>
    </table>`);

  return `
    <div class="folha">${metades.join('')}</div>
    <p class="discreto espaco-acima">${LEGENDA_FOLHA}</p>
    ${htmlHorarios(linhas)}`;
}

/** Tabela com os horários de cada palm, recolhida abaixo da folha. */
function htmlHorarios(linhas) {
  const precisaDeAtencao = (linha) => linha.cobrarReenvio
    || linha.situacao === SITUACAO.FALTA_PREPARAR
    || linha.situacao === SITUACAO.SEM_PALM;

  return `
    <details class="horarios">
      <summary>Horários e situação</summary>
      <table>
        <thead><tr><th>Vendedor</th><th>Baixado</th><th>Preparado</th><th>Situação</th></tr></thead>
        <tbody>
          ${linhas.map((linha) => `
            <tr>
              <td>${linha.numero} ${escapar(linha.nome)}${linha.ordem > 1 ? ` (${linha.ordem}º palm)` : ''}</td>
              <td>${escapar(textoHora(linha.baixado))}</td>
              <td>${escapar(textoHora(linha.preparado))}</td>
              <td class="${precisaDeAtencao(linha) ? 'pendente' : ''}">${escapar(textoSituacao(linha))}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </details>`;
}

function mostrarRelatorio() {
  const relatorio = montarRelatorio(elemento('relatorio-de').value, elemento('relatorio-ate').value);
  if (!relatorio) return;

  linhasPorData = Object.fromEntries(relatorio.map(({ data, linhas }) => [data, linhas]));
  elemento('botao-baixar-planilha').hidden = relatorio.length === 0;
  elemento('botao-todos-os-dias').hidden = relatorio.length < 2;
  elemento('relatorio').innerHTML = relatorio.map(({ data, linhas }) => `
    <div class="relatorio-dia">
      <div><h3>${dataBrasileira(data)}</h3><p>${resumirDia(linhas)}</p></div>
      <button type="button" data-data="${data}" aria-controls="folha-${data}"></button>
    </div>
    <div id="folha-${data}"></div>`).join('') || '<p class="espaco-acima">Nenhum registro nesse período.</p>';

  // Com um dia só, ele já aparece aberto
  botoesDosDias().forEach((botao) => abrirOuRecolher(botao, relatorio.length === 1));
  atualizarBotaoTodos();
}

/** Apaga o relatório da tela e da memória. */
function limparRelatorio() {
  linhasPorData = {};
  elemento('relatorio').innerHTML = '';
  elemento('botao-baixar-planilha').hidden = true;
  elemento('botao-todos-os-dias').hidden = true;
}

/* ---------- Abrir e recolher os dias ---------- */

function botoesDosDias() {
  return [...document.querySelectorAll('#relatorio [data-data]')];
}

function estaAberto(botao) {
  return botao.getAttribute('aria-expanded') === 'true';
}

function abrirOuRecolher(botao, abrir) {
  const { data } = botao.dataset;
  const texto = abrir ? 'Mostrar menos' : 'Mostrar mais';
  elemento(`folha-${data}`).innerHTML = abrir ? htmlFolha(linhasPorData[data]) : '';
  botao.textContent = texto;
  botao.setAttribute('aria-expanded', abrir);
  botao.setAttribute('aria-label', `${texto}, ${dataBrasileira(data)}`);
}

function atualizarBotaoTodos() {
  elemento('botao-todos-os-dias').textContent =
    botoesDosDias().some(estaAberto) ? 'Recolher todos os dias' : 'Abrir todos os dias';
}

/* ---------- Ações da pessoa ---------- */

function aoClicarNoRelatorio(evento) {
  const botao = evento.target.closest('[data-data]');
  if (!botao) return;
  abrirOuRecolher(botao, !estaAberto(botao));
  atualizarBotaoTodos();
}

function aoClicarEmTodos() {
  const abrir = !botoesDosDias().some(estaAberto);
  botoesDosDias().forEach((botao) => abrirOuRecolher(botao, abrir));
  atualizarBotaoTodos();
}

/** Botões "Hoje", "Esta semana" (a partir de segunda) e "Este mês". */
function aoEscolherPeriodo(evento) {
  const { periodo } = evento.target.dataset;
  if (!periodo) return;
  const ate = hoje();
  let de = ate;
  if (periodo === 'semana') {
    const diasDesdeSegunda = (textoParaData(ate).getDay() + 6) % 7;
    de = somarDias(ate, -diasDesdeSegunda);
  } else if (periodo === 'mes') {
    de = `${ate.slice(0, 8)}01`;
  }
  elemento('relatorio-de').value = de;
  elemento('relatorio-ate').value = ate;
  mostrarRelatorio();
}

function aoBaixarPlanilha() {
  const de = elemento('relatorio-de').value;
  const ate = elemento('relatorio-ate').value;
  const relatorio = montarRelatorio(de, ate);
  if (relatorio?.length) baixarArquivo(`relatorio-palms-${de}-a-${ate}.xlsx`, criarPlanilha(relatorio));
}

function iniciarRelatorio() {
  elemento('relatorio-de').value = hoje();
  elemento('relatorio-ate').value = hoje();
  elemento('relatorio-de').onchange = limparRelatorio;
  elemento('relatorio-ate').onchange = limparRelatorio;
  elemento('periodos-prontos').onclick = aoEscolherPeriodo;
  elemento('botao-ver-relatorio').onclick = mostrarRelatorio;
  elemento('botao-baixar-planilha').onclick = aoBaixarPlanilha;
  elemento('botao-todos-os-dias').onclick = aoClicarEmTodos;
  elemento('relatorio').onclick = aoClicarNoRelatorio;

  // Fechar a seção libera a memória
  const secao = elemento('secao-relatorio');
  secao.ontoggle = () => { if (!secao.open) limparRelatorio(); };
}
