/**
 * copia-seguranca.js
 * Baixa todos os registros em um arquivo .json e restaura a partir dele.
 * ATENÇÃO: a cópia contém nomes e telefones. Não a envie para o GitHub.
 */

const TIPO_DA_COPIA = 'controle-de-palms';
const VERSAO_DA_COPIA = 1;
const TEMPO_PARA_CONFIRMAR = 8000; // milissegundos

let restauracaoPedidaEm = 0;

function montarCopia() {
  const registros = Object.fromEntries(
    listarChaves().filter((chave) => chave !== 'ultima-copia').map((chave) => [chave, lerRegistro(chave)]),
  );
  return JSON.stringify({ tipo: TIPO_DA_COPIA, versao: VERSAO_DA_COPIA, registros });
}

/** Confere a cópia inteira antes de apagar qualquer coisa. Lança erro se não servir. */
function lerCopia(texto) {
  const copia = JSON.parse(texto);
  const registros = copia.palms === 1 ? converterCopiaAntiga(copia.d) : copia.registros;
  const conhecida = copia.palms === 1
    || (copia.tipo === TIPO_DA_COPIA && copia.versao === VERSAO_DA_COPIA);
  const chaveValida = /^(vendedor\/\d+|dia\/\d{4}-\d\d-\d\d|horarios)$/;
  const entradas = Object.entries(registros ?? {});
  const registrosValidos = entradas.every(([chave, valor]) =>
    chaveValida.test(chave) && valor !== null && typeof valor === 'object'
    && (!chave.startsWith('vendedor/') || Number.isInteger(valor.numero))
    && (!chave.startsWith('dia/') || typeof valor.palms === 'object'));

  if (!conhecida || entradas.length === 0 || !registrosValidos) throw new Error('Cópia inválida');
  return entradas;
}

/**
 * As primeiras versões do programa, em um arquivo só, usavam nomes curtos
 * (b = baixado, p = preparado, r = vazio). Converte para o formato atual.
 */
function converterCopiaAntiga(antigos) {
  const registros = {};
  for (const [chave, valor] of Object.entries(antigos)) {
    const [tipo, id] = chave.split('/');
    if (tipo === 'vendedores') registros[`vendedor/${id}`] = converterVendedorAntigo(valor);
    if (tipo === 'dias') registros[`dia/${id}`] = converterDiaAntigo(valor);
    if (tipo === 'config') {
      registros.horarios = {
        intervaloFtp: valor.ftp, prazoPreparo: valor.prep, inicio: valor.ini, fim: valor.fim,
      };
    }
  }
  return registros;
}

function converterVendedorAntigo(antigo) {
  return {
    numero: antigo.n,
    nome: antigo.nome,
    letra: antigo.g ?? '',
    supervisor: antigo.sup ?? '',
    telefone: antigo.tel ?? '',
    enviaTodoDia: Boolean(antigo.d),
    ausencias: (antigo.aus ?? []).map(({ de, ate, m }) => ({ de, ate, motivo: m })),
  };
}

function converterDiaAntigo(antigo) {
  const palms = {};
  for (const [numero, registro] of Object.entries(antigo.m ?? {})) {
    const envios = registro.l ?? [{ b: registro.b, p: registro.p }];
    palms[numero] = {
      nome: registro.nome,
      supervisor: registro.sup,
      // Valores undefined somem ao gravar em JSON, como se a etapa não existisse
      envios: envios.map(({ b, p, r }) => ({ baixado: b ?? '', preparado: p, vazio: r })),
    };
  }
  return {
    palms,
    obrigatorios: antigo.ob?.map(({ n, nome, sup }) => ({ numero: n, nome, supervisor: sup })),
    ultimaConferencia: antigo.chk,
  };
}

/* ---------- Desenho ---------- */

function desenharSituacaoDaCopia() {
  const ultima = lerRegistro('ultima-copia');
  const porcentagem = espacoUsado() * 100;
  const usado = porcentagem < 1 ? 'menos de 1' : Math.round(porcentagem);
  elemento('situacao-copia').textContent =
    `${ultima ? `Última cópia: ${dataBrasileira(ultima)}.` : 'Nenhuma cópia feita ainda.'} `
    + `Espaço usado neste navegador: ${usado}%.`;
  if (porcentagem > 80) {
    mostrarMensagem('O espaço deste navegador está acabando. Baixe uma cópia de segurança.');
  }
}

/* ---------- Ações da pessoa ---------- */

function aoBaixarCopia() {
  baixarArquivo(`copia-palms-${hoje()}.json`, montarCopia());
  gravarRegistro('ultima-copia', hoje());
  desenharSituacaoDaCopia();
}

/** Pede um segundo toque, porque restaurar substitui os registros atuais. */
function aoPedirRestauracao() {
  if (Date.now() - restauracaoPedidaEm > TEMPO_PARA_CONFIRMAR) {
    restauracaoPedidaEm = Date.now();
    mostrarMensagem('Isso substitui os registros atuais. Toque de novo para escolher o arquivo.');
    return;
  }
  restauracaoPedidaEm = 0;
  elemento('arquivo-copia').click();
}

async function aoEscolherCopia(evento) {
  const [arquivo] = evento.target.files;
  if (!arquivo) return;
  let registros;
  try {
    registros = lerCopia(await arquivo.text());
  } catch {
    mostrarMensagem('Este arquivo não é uma cópia válida.');
    return;
  } finally {
    evento.target.value = ''; // permite escolher o mesmo arquivo de novo
  }

  listarChaves().filter((chave) => chave !== 'ultima-copia').forEach(apagarRegistro);
  const salvouTudo = registros.every(([chave, valor]) => gravarRegistro(chave, valor));
  recarregarTudo();
  if (salvouTudo) mostrarMensagem('Cópia restaurada.');
}

function iniciarCopiaDeSeguranca() {
  elemento('botao-baixar-copia').onclick = aoBaixarCopia;
  elemento('botao-restaurar-copia').onclick = aoPedirRestauracao;
  elemento('arquivo-copia').onchange = aoEscolherCopia;
  desenharSituacaoDaCopia();
}
