/**
 * ausencias.js
 * Faltas, folgas, férias e pousos. As ausências ficam gravadas no cadastro do
 * vendedor, com primeiro e último dia (iguais quando é um dia só).
 */

/** Ex.: "Férias até 10/01/2030" ou só "Falta". */
function textoAusencia({ motivo, de, ate }) {
  return de < ate ? `${motivo} até ${dataBrasileira(ate)}` : motivo;
}

function registrarAusencia(vendedor, de, ate, motivo) {
  const periodo = de === ate
    ? `em ${dataBrasileira(de)}`
    : `de ${dataBrasileira(de)} a ${dataBrasileira(ate)}`;
  const ausencias = [...retirarPeriodo(vendedor.ausencias, de, ate), { de, ate, motivo }];
  return salvarVendedor({ ...vendedor, ausencias }, `${vendedor.nome}: ${motivo} ${periodo}.`);
}

/** O vendedor voltou: encerra a ausência a partir da data e mantém os dias anteriores. */
function registrarVolta(vendedor, data) {
  const ausencia = ausenciaNaData(vendedor, data);
  if (!ausencia) return;
  const ausencias = retirarPeriodo(vendedor.ausencias, data, ausencia.ate);
  salvarVendedor({ ...vendedor, ausencias }, `${vendedor.nome} voltou.`);
}

/** Abre o formulário já preenchido; falta só o último dia. */
function abrirFormularioDeFerias(vendedor) {
  elemento('secao-ausencias').open = true;
  elemento('ausencia-vendedor').value = vendedor.numero;
  elemento('ausencia-motivo').value = MOTIVO_FERIAS;
  elemento('ausencia-de').value = estado.dataAberta;
  elemento('ausencia-ate').value = '';
  elemento('ausencia-ate').focus();
  mostrarMensagem('Informe o último dia das férias e salve.');
}

/* ---------- Desenho ---------- */

function desenharAusencias() {
  desenharOpcoesDeVendedor();

  const lancadas = estado.vendedores
    .flatMap((vendedor) => (vendedor.ausencias ?? []).map((ausencia) => ({ vendedor, ausencia })))
    .filter(({ ausencia }) => ausencia.ate >= hoje())
    .sort((a, b) => a.ausencia.de.localeCompare(b.ausencia.de));

  elemento('lista-ausencias').innerHTML = lancadas.map(({ vendedor, ausencia }) => {
    const ultimoDia = ausencia.de < ausencia.ate ? ` a ${dataBrasileira(ausencia.ate)}` : '';
    return `
      <div class="cartao">
        <div>
          <b>${vendedor.numero} ${escapar(vendedor.nome)}</b>
          <div class="discreto">${escapar(ausencia.motivo)}, ${dataBrasileira(ausencia.de)}${ultimoDia}</div>
        </div>
        <button type="button" data-numero="${vendedor.numero}" data-de="${ausencia.de}">Remover</button>
      </div>`;
  }).join('') || '<p class="discreto">Nenhuma ausência de hoje em diante.</p>';
}

/** Preenche a lista de vendedores do formulário sem perder a escolha atual. */
function desenharOpcoesDeVendedor() {
  const campo = elemento('ausencia-vendedor');
  if (campo === document.activeElement) return;
  const escolhido = campo.value;
  campo.innerHTML = '<option value="">Escolha</option>' + estado.vendedores
    .filter((vendedor) => vendedor.enviaTodoDia)
    .map((vendedor) => `<option value="${vendedor.numero}">${vendedor.numero} ${escapar(vendedor.nome)}</option>`)
    .join('');
  campo.value = escolhido;
}

/* ---------- Ações da pessoa ---------- */

function aoSalvarAusencia(evento) {
  evento.preventDefault();
  const vendedor = buscarVendedor(elemento('ausencia-vendedor').value);
  const de = elemento('ausencia-de').value;
  const ate = elemento('ausencia-ate').value;
  if (!vendedor || !de || !ate || de > ate) {
    mostrarMensagem('Confira o vendedor e as datas.');
    return;
  }
  if (registrarAusencia(vendedor, de, ate, elemento('ausencia-motivo').value)) evento.target.reset();
}

function aoRemoverAusencia(evento) {
  const botao = evento.target.closest('[data-de]');
  if (!botao) return;
  const vendedor = buscarVendedor(botao.dataset.numero);
  const ausencias = vendedor.ausencias.filter((ausencia) => ausencia.de !== botao.dataset.de);
  salvarVendedor({ ...vendedor, ausencias }, 'Ausência removida.');
}

function iniciarAusencias() {
  // "Férias" vem primeiro, porque é o motivo mais usado neste formulário
  const motivos = [MOTIVO_FERIAS, ...MOTIVOS_AUSENCIA.filter((motivo) => motivo !== MOTIVO_FERIAS)];
  elemento('ausencia-motivo').innerHTML = motivos.map((motivo) => `<option>${motivo}</option>`).join('');
  elemento('form-ausencia').onsubmit = aoSalvarAusencia;
  elemento('lista-ausencias').onclick = aoRemoverAusencia;
}
