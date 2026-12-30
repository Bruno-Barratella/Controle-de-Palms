/**
 * cadastro.js
 * Cadastro de vendedores e horários dos avisos.
 */

let exclusaoPedida = null; // número que espera o segundo toque em "Excluir"

/* ---------- Desenho ---------- */

function desenharCadastro() {
  elemento('vendedores-cadastrados').innerHTML = estado.vendedores
    .map(({ numero, nome }) => `<button type="button" data-numero="${numero}">${numero} ${escapar(nome)}</button>`)
    .join('');

  const supervisores = new Set(estado.vendedores.map((vendedor) => vendedor.supervisor).filter(Boolean));
  elemento('supervisores').innerHTML = [...supervisores]
    .map((supervisor) => `<option value="${escapar(supervisor)}">`)
    .join('');
}

function desenharHorarios() {
  for (const [nome, valor] of Object.entries(estado.horarios)) {
    const campo = elemento(`horario-${nome}`);
    if (campo && campo !== document.activeElement) campo.value = valor;
  }
}

/* ---------- Vendedores ---------- */

/** Coloca o vendedor tocado no formulário para edição. */
function aoEscolherVendedor(evento) {
  const botao = evento.target.closest('[data-numero]');
  if (!botao) return;
  const vendedor = buscarVendedor(botao.dataset.numero);
  elemento('vendedor-numero').value = vendedor.numero;
  elemento('vendedor-nome').value = vendedor.nome;
  elemento('vendedor-letra').value = vendedor.letra;
  elemento('vendedor-supervisor').value = vendedor.supervisor;
  elemento('vendedor-telefone').value = vendedor.telefone;
  elemento('vendedor-obrigatorio').checked = vendedor.enviaTodoDia;
  elemento('vendedor-nome').focus();
}

/** Supervisor já conhecido: preenche o telefone sozinho. */
function aoEscolherSupervisor(evento) {
  const conhecido = estado.vendedores.find((vendedor) => vendedor.supervisor === evento.target.value);
  if (conhecido) elemento('vendedor-telefone').value = conhecido.telefone;
}

/** O número identifica o vendedor: salvar com um número existente substitui os dados dele. */
function aoSalvarVendedor(evento) {
  evento.preventDefault();
  const numero = Number(elemento('vendedor-numero').value);
  const salvou = salvarVendedor({
    numero,
    nome: elemento('vendedor-nome').value.trim(),
    letra: elemento('vendedor-letra').value.trim().toUpperCase(),
    supervisor: elemento('vendedor-supervisor').value.trim(),
    telefone: elemento('vendedor-telefone').value.trim(),
    enviaTodoDia: elemento('vendedor-obrigatorio').checked,
    ausencias: buscarVendedor(numero)?.ausencias ?? [],
  }, 'Vendedor salvo.');
  if (salvou) evento.target.reset();
}

/** Pede um segundo toque antes de excluir. Os relatórios antigos guardam o nome. */
function aoExcluirVendedor() {
  const numero = Number(elemento('vendedor-numero').value);
  if (!buscarVendedor(numero)) {
    mostrarMensagem('Escolha um vendedor primeiro.');
    return;
  }
  if (exclusaoPedida !== numero) {
    exclusaoPedida = numero;
    mostrarMensagem(`Toque de novo para excluir o número ${numero}.`);
    return;
  }
  exclusaoPedida = null;
  apagarRegistro(`vendedor/${numero}`);
  carregarVendedores();
  elemento('form-vendedor').reset();
  desenharTudo();
  mostrarMensagem('Vendedor excluído.');
}

/* ---------- Horários ---------- */

/** Cada campo tem id "horario-" + nome do valor em HORARIOS_PADRAO. */
function aoMudarHorario(nome, campo) {
  if (!campo.checkValidity()) {
    campo.value = estado.horarios[nome];
    mostrarMensagem('Valor inválido.');
    return;
  }
  const valor = campo.type === 'number' ? Number(campo.value) : campo.value;
  const horarios = { ...estado.horarios, [nome]: valor };
  if (!gravarRegistro('horarios', horarios)) return;
  estado.horarios = horarios;
  desenharTudo();
  mostrarMensagem('Horário salvo.');
}

function iniciarCadastro() {
  elemento('vendedores-cadastrados').onclick = aoEscolherVendedor;
  elemento('vendedor-supervisor').onchange = aoEscolherSupervisor;
  elemento('form-vendedor').onsubmit = aoSalvarVendedor;
  elemento('botao-excluir-vendedor').onclick = aoExcluirVendedor;
  for (const nome of Object.keys(HORARIOS_PADRAO)) {
    elemento(`horario-${nome}`).onchange = (evento) => aoMudarHorario(nome, evento.target);
  }
}
