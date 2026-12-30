/**
 * app.js
 * Ponto de partida: carrega os registros, liga os botões e desenha a tela.
 */

/** Redesenha tudo o que depende dos registros. Chamada depois de cada mudança. */
function desenharTudo() {
  // Não redesenha enquanto a pessoa corrige uma hora, para não apagar o que ela digita
  const corrigindoHora = document.activeElement?.matches('#lista-vendedores input');
  if (!corrigindoHora) {
    desenharCabecalho();
    desenharTotais();
    desenharLista();
    desenharAusencias();
    desenharCobranca();
    desenharCadastro();
    desenharHorarios();
  }
  verificarAlertas();
}

/** Lê tudo de novo do navegador. */
function recarregarTudo() {
  estado.dias = {};
  carregarVendedores();
  carregarHorarios();
  desenharTudo();
}

function iniciar() {
  if (!armazenamentoDisponivel()) {
    elemento('aviso-principal').textContent =
      'Este navegador não deixou guardar os dados. Abra no Chrome ou Edge, fora da janela anônima.';
    return;
  }

  iniciarAlertas();
  iniciarLista();
  iniciarAusencias();
  iniciarCobranca();
  iniciarCadastro();
  iniciarRelatorio();
  iniciarCopiaDeSeguranca();
  recarregarTudo();

  // Se o programa estiver aberto em duas abas, uma acompanha a outra
  window.addEventListener('storage', recarregarTudo);
}

iniciar();
