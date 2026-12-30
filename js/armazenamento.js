/**
 * armazenamento.js
 * Única parte do programa que lê e grava no navegador (localStorage).
 * Nada é enviado para a internet.
 *
 * O que é gravado, sempre com o PREFIXO na frente:
 *
 *   vendedor/4      { numero, nome, letra, supervisor, telefone, enviaTodoDia,
 *                     ausencias: [{ de, ate, motivo }] }
 *
 *   dia/2030-01-31  { palms: { 4: { nome, supervisor, envios: [envio, ...] } },
 *                     obrigatorios: [{ numero, nome, supervisor }],
 *                     ultimaConferencia: "14:05" }
 *
 *   horarios        { intervaloFtp, prazoPreparo, inicio, fim }
 *
 *   ultima-copia    "2030-01-31"
 *
 * Cada envio é um palm:
 *   { baixado: "14:05", preparado: "14:10" }   baixado e preparado
 *   { baixado: "14:05" }                       falta preparar
 *   { baixado: "14:05", vazio: true }          veio sem pedido
 * Hora "" quer dizer "aconteceu, mas a hora não foi anotada".
 */

/** Lê um registro. Devolve null se ele não existe. */
function lerRegistro(chave) {
  const texto = localStorage.getItem(PREFIXO + chave);
  return texto === null ? null : JSON.parse(texto);
}

/** Grava um registro. Devolve false se o navegador recusar (ex.: sem espaço). */
function gravarRegistro(chave, valor) {
  try {
    localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
    return true;
  } catch {
    mostrarMensagem('Não salvou. O navegador recusou ou está sem espaço.');
    return false;
  }
}

function apagarRegistro(chave) {
  localStorage.removeItem(PREFIXO + chave);
}

/** Lista as chaves que começam com o texto informado, já sem o PREFIXO. */
function listarChaves(inicio = '') {
  return Object.keys(localStorage)
    .filter((chave) => chave.startsWith(PREFIXO + inicio))
    .map((chave) => chave.slice(PREFIXO.length));
}

/** Verifica se o navegador permite gravar (janela anônima pode bloquear). */
function armazenamentoDisponivel() {
  try {
    localStorage.setItem(`${PREFIXO}teste`, '1');
    localStorage.removeItem(`${PREFIXO}teste`);
    return true;
  } catch {
    return false;
  }
}

/** Parte do espaço do navegador já usada: 0 é vazio e 1 é cheio. */
function espacoUsado() {
  const caracteres = Object.keys(localStorage)
    .reduce((total, chave) => total + chave.length + localStorage.getItem(chave).length, 0);
  return caracteres / ESPACO_DO_NAVEGADOR;
}
