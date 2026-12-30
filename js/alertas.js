/**
 * alertas.js
 * Faixa de avisos no topo e o som. A cada 10 segundos verificarAlertas()
 * confere as pendências de HOJE, mesmo que outro dia esteja aberto na tela.
 */

const alertas = {
  audio: null,       // saída de som, criada quando a pessoa clica em "Ligar som"
  ultimoToque: 0,    // momento do último som, em milissegundos
  anteriores: [],    // avisos da verificação passada, para perceber os novos
  diaVerificado: hoje(),
};

/* ---------- Som ---------- */

/** O navegador só permite som depois de um clique, por isso existe o botão. */
async function ligarSom() {
  try {
    alertas.audio ??= new AudioContext();
    await alertas.audio.resume();
    elemento('botao-som').textContent = 'Som ligado, testar';
    tocarSom();
  } catch {
    mostrarMensagem('O navegador bloqueou o som.');
  }
}

/** Toca três notas curtas. */
function tocarSom() {
  const { audio } = alertas;
  if (audio?.state !== 'running') return;

  [660, 880, 660].forEach((frequencia, ordem) => {
    const inicio = audio.currentTime + ordem * 0.25;
    const nota = audio.createOscillator();
    const volume = audio.createGain();
    nota.frequency.value = frequencia;
    volume.gain.setValueAtTime(0.25, inicio);
    volume.gain.exponentialRampToValueAtTime(0.001, inicio + 0.22);
    nota.connect(volume).connect(audio.destination);
    nota.start(inicio);
    nota.stop(inicio + 0.23);
  });
}

/* ---------- Quais avisos existem agora ---------- */

/** Junta até 5 nomes: "1 Fulano, 2 Beltrano e mais 3". */
function resumirNomes(itens) {
  const nomes = itens.slice(0, 5).map((item) => `${item.numero} ${item.nome}`).join(', ');
  return itens.length > 5 ? `${nomes} e mais ${itens.length - 5}` : nomes;
}

/** Palms de hoje que passaram do prazo de preparo. */
function listarPreparosAtrasados(dia) {
  return estado.vendedores.flatMap((vendedor) =>
    enviosDoVendedor(dia, vendedor.numero)
      .map((envio, posicao) => ({ envio, posicao }))
      .filter(({ envio }) => preparoAtrasado(envio, hoje(), estado.horarios.prazoPreparo))
      .map(({ posicao }) => ({
        numero: vendedor.numero,
        nome: vendedor.nome + (posicao > 0 ? ` (${posicao + 1}º palm)` : ''),
        posicao,
      })));
}

/**
 * Monta a lista de avisos, do mais para o menos urgente.
 * O "id" muda quando aparece uma pendência nova, e é isso que faz o som tocar.
 */
function montarAvisos() {
  const data = hoje();
  const dia = obterDia(data);
  const { prazoPreparo, intervaloFtp } = estado.horarios;
  const agora = horaParaMinutos(horaAtual());
  const inicio = horaParaMinutos(estado.horarios.inicio);
  const fim = horaParaMinutos(estado.horarios.fim);
  const avisos = [];

  // 1. Palm baixado e não preparado dentro do prazo
  const atrasados = listarPreparosAtrasados(dia);
  if (atrasados.length > 0) {
    avisos.push({
      id: `preparar:${atrasados.map((item) => `${item.numero}.${item.posicao}`)}`,
      texto: `Prepare: ${resumirNomes(atrasados)}`,
    });
  }

  // 2. Vendedor que só mandou palm vazio
  const vazios = estado.vendedores.filter((vendedor) =>
    precisaReenviar(vendedor, dia, data)
    && passouDoPrazo(enviosDoVendedor(dia, vendedor.numero).at(-1).baixado, prazoPreparo));
  if (vazios.length > 0) {
    avisos.push({
      id: `vazio:${vazios.map((vendedor) => vendedor.numero)}`,
      texto: `Só palm vazio, cobre novo envio: ${resumirNomes(vazios)}`,
    });
  }

  // 3. Hora de olhar o FTP de novo
  const conferencia = horaParaMinutos(dia.ultimaConferencia);
  const horaDeConferir = conferencia === null || agora - conferencia >= intervaloFtp;
  if (agora >= inicio && agora < fim && horaDeConferir) {
    avisos.push({ id: 'ftp', texto: 'Hora de conferir o FTP' });
  }

  // 4. Conferência final: obrigatórios que não enviaram
  const pendentes = estado.vendedores.filter((vendedor) => obrigatorioPendente(vendedor, dia, data)).length;
  if (agora >= fim && pendentes > 0) {
    const plural = pendentes > 1 ? 's' : '';
    avisos.push({ id: 'final', texto: `Conferência final: ${pendentes} obrigatório${plural} pendente${plural}` });
  }

  return avisos;
}

/* ---------- Mostrar e tocar ---------- */

/** Texto mostrado quando não há mais de um aviso: próximo lembrete do FTP. */
function textoProximoLembrete() {
  const { ultimaConferencia } = obterDia(hoje());
  const conferencia = horaParaMinutos(ultimaConferencia);
  const fim = horaParaMinutos(estado.horarios.fim);
  if (conferencia === null || horaParaMinutos(horaAtual()) >= fim) return '';

  const proximo = Math.min(conferencia + estado.horarios.intervaloFtp, 23 * 60 + 59);
  return `Última conferência do FTP às ${ultimaConferencia}. Próximo lembrete às ${minutosParaHora(proximo)}.`;
}

/** Só troca o texto se ele mudou, para o leitor de tela não repetir à toa. */
function trocarTexto(id, texto) {
  if (elemento(id).textContent !== texto) elemento(id).textContent = texto;
}

function verificarAlertas() {
  if (virouODia()) return;

  const avisos = montarAvisos();
  const [principal, ...outros] = avisos;
  elemento('faixa-avisos').classList.toggle('pendente', avisos.length > 0);
  trocarTexto('aviso-principal', principal?.texto ?? 'Nada pendente agora');
  trocarTexto('aviso-detalhe', outros.length > 0
    ? `${outros.map((aviso) => aviso.texto).join('. ')}.`
    : textoProximoLembrete());

  tocarSePreciso(avisos);
}

/** Toca quando surge um aviso novo e repete no mesmo intervalo do prazo de preparo. */
function tocarSePreciso(avisos) {
  const agora = horaParaMinutos(horaAtual());
  const noHorario = agora >= horaParaMinutos(estado.horarios.inicio)
    && agora <= horaParaMinutos(estado.horarios.fim) + TOLERANCIA_APOS_FIM;
  const temNovo = avisos.some((aviso) => !alertas.anteriores.includes(aviso.id));
  const horaDeRepetir = Date.now() - alertas.ultimoToque >= estado.horarios.prazoPreparo * 60 * 1000;

  if (avisos.length > 0 && noHorario && (temNovo || horaDeRepetir)) {
    tocarSom();
    alertas.ultimoToque = Date.now();
  }
  alertas.anteriores = avisos.map((aviso) => aviso.id);
}

/** Se passou da meia-noite com a página aberta em "hoje", abre o novo dia. */
function virouODia() {
  const data = hoje();
  if (data === alertas.diaVerificado) return false;

  const estavaEmHoje = estado.dataAberta === alertas.diaVerificado;
  alertas.diaVerificado = data;
  if (!estavaEmHoje) return false;
  abrirDia(data);
  return true;
}

function iniciarAlertas() {
  elemento('botao-som').onclick = ligarSom;
  elemento('botao-conferi-ftp').onclick = () => {
    alterarDia(hoje(), (dia) => { dia.ultimaConferencia = horaAtual(); });
  };
  setInterval(verificarAlertas, INTERVALO_VERIFICACAO);
}
