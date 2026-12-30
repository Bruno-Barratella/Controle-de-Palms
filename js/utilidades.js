/**
 * utilidades.js
 * Funções pequenas usadas por todo o programa.
 *
 * Formatos usados internamente:
 *   data: texto "AAAA-MM-DD" (ex.: "2030-01-31"), que pode ser comparada com < e >
 *   hora: texto "HH:MM" (ex.: "14:05")
 */

/* ---------- Página ---------- */

/** Atalho para buscar um elemento pelo id. */
function elemento(id) {
  return document.getElementById(id);
}

/**
 * Troca os caracteres especiais do HTML. Use sempre que um texto digitado
 * pela pessoa for colocado dentro de HTML ou da planilha.
 */
function escapar(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (letra) => `&#${letra.charCodeAt(0)};`);
}

let relogioDaMensagem;

/** Mostra uma mensagem no rodapé por 5 segundos. */
function mostrarMensagem(texto) {
  const caixa = elemento('mensagem');
  caixa.textContent = texto;
  caixa.hidden = false;
  clearTimeout(relogioDaMensagem);
  relogioDaMensagem = setTimeout(() => { caixa.hidden = true; }, 5000);
}

/** Faz o navegador baixar um arquivo criado pela página. */
function baixarArquivo(nome, conteudo) {
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: 'application/octet-stream' }));
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nome;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(endereco), 60 * 1000);
}

/* ---------- Datas ---------- */

function doisDigitos(numero) {
  return String(numero).padStart(2, '0');
}

/** Converte um objeto Date em "AAAA-MM-DD", no fuso do computador. */
function dataParaTexto(data) {
  return [data.getFullYear(), doisDigitos(data.getMonth() + 1), doisDigitos(data.getDate())].join('-');
}

/** Converte "AAAA-MM-DD" em um objeto Date, no fuso do computador. */
function textoParaData(texto) {
  const [ano, mes, dia] = texto.split('-').map(Number);
  return new Date(ano, mes - 1, dia);
}

function hoje() {
  return dataParaTexto(new Date());
}

/** Soma (ou subtrai, com número negativo) dias a uma data. */
function somarDias(texto, dias) {
  const data = textoParaData(texto);
  data.setDate(data.getDate() + dias);
  return dataParaTexto(data);
}

/** "2030-01-31" vira "31/01/2030". */
function dataBrasileira(texto) {
  return texto.split('-').reverse().join('/');
}

/* ---------- Horas ---------- */

function horaAtual() {
  const agora = new Date();
  return `${doisDigitos(agora.getHours())}:${doisDigitos(agora.getMinutes())}`;
}

/** "14:05" vira 845 (minutos desde a meia-noite). Hora vazia ou inválida vira null. */
function horaParaMinutos(hora) {
  if (!/^\d\d:\d\d$/.test(hora || '')) return null;
  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}

/** 845 vira "14:05". */
function minutosParaHora(minutos) {
  return `${doisDigitos(Math.floor(minutos / 60))}:${doisDigitos(minutos % 60)}`;
}
