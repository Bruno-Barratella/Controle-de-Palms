/**
 * regras.js
 * Regras do controle de palms. Estas funções só respondem perguntas:
 * não mexem na tela nem gravam nada. "dia" é sempre o registro de um dia
 * (veja o formato em armazenamento.js).
 */

/* ---------- Situação de um palm ---------- */

/** Um palm está resolvido quando foi preparado ou marcado como vazio. */
function palmResolvido(envio) {
  return envio.preparado !== undefined || Boolean(envio.vazio);
}

/* ---------- Situação de um vendedor no dia ---------- */

/** Todos os palms que o vendedor enviou no dia. */
function enviosDoVendedor(dia, numero) {
  return dia.palms[numero]?.envios ?? [];
}

function enviouAlgumPalm(dia, numero) {
  return enviosDoVendedor(dia, numero).length > 0;
}

function temPalmParaPreparar(dia, numero) {
  return enviosDoVendedor(dia, numero).some((envio) => !palmResolvido(envio));
}

/** Enviou, mas nenhum palm tinha pedido. */
function soEnviouVazio(dia, numero) {
  return enviouAlgumPalm(dia, numero) && enviosDoVendedor(dia, numero).every((envio) => envio.vazio);
}

/** Tudo resolvido e com pelo menos um palm preparado. */
function vendedorPronto(dia, numero) {
  return enviouAlgumPalm(dia, numero)
    && !temPalmParaPreparar(dia, numero)
    && !soEnviouVazio(dia, numero);
}

/* ---------- Ausências ---------- */

/** Ausência que vale para a data, ou undefined se o vendedor está trabalhando. */
function ausenciaNaData(vendedor, data) {
  return vendedor?.ausencias?.find((ausencia) => ausencia.de <= data && data <= ausencia.ate);
}

/**
 * Tira um período das ausências já lançadas. Se o período cair no meio de uma
 * ausência longa, ela é dividida em duas. Evita que duas ausências se sobreponham.
 */
function retirarPeriodo(ausencias, de, ate) {
  return (ausencias ?? []).flatMap((ausencia) => {
    const naoSeCruzam = ausencia.ate < de || ausencia.de > ate;
    if (naoSeCruzam) return [ausencia];

    const partes = [];
    if (ausencia.de < de) partes.push({ ...ausencia, ate: somarDias(de, -1) });
    if (ausencia.ate > ate) partes.push({ ...ausencia, de: somarDias(ate, 1) });
    return partes;
  });
}

/* ---------- Quem precisa ser cobrado ---------- */

/** Só mandou palm vazio e não está ausente: é preciso cobrar um novo envio. */
function precisaReenviar(vendedor, dia, data) {
  return !ausenciaNaData(vendedor, data) && soEnviouVazio(dia, vendedor.numero);
}

/** Obrigatório, presente e ainda sem nenhum palm com pedido. */
function obrigatorioPendente(vendedor, dia, data) {
  return vendedor.enviaTodoDia
    && !ausenciaNaData(vendedor, data)
    && (!enviouAlgumPalm(dia, vendedor.numero) || soEnviouVazio(dia, vendedor.numero));
}

/** Já passou o prazo desde a hora informada? Sem hora anotada, considera que sim. */
function passouDoPrazo(hora, prazoEmMinutos) {
  const minutos = horaParaMinutos(hora);
  return minutos === null || horaParaMinutos(horaAtual()) - minutos >= prazoEmMinutos;
}

/** Palm de hoje baixado há mais tempo que o prazo e ainda não preparado. */
function preparoAtrasado(envio, data, prazoEmMinutos) {
  return data === hoje() && !palmResolvido(envio) && passouDoPrazo(envio.baixado, prazoEmMinutos);
}
