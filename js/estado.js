/**
 * estado.js
 * Informações em uso no momento e as funções que as alteram.
 * Toda mudança é gravada na hora e depois a tela é redesenhada.
 */

const estado = {
  vendedores: [],                    // cadastro, em ordem de número
  horarios: { ...HORARIOS_PADRAO },  // horários dos avisos
  dataAberta: hoje(),                // dia que aparece na tela
  dias: {},                          // registros carregados, por data
};

/* ---------- Vendedores e horários ---------- */

function carregarVendedores() {
  estado.vendedores = listarChaves('vendedor/')
    .map(lerRegistro)
    .sort((a, b) => a.numero - b.numero);
}

function carregarHorarios() {
  estado.horarios = { ...HORARIOS_PADRAO, ...lerRegistro('horarios') };
}

function buscarVendedor(numero) {
  return estado.vendedores.find((vendedor) => vendedor.numero === Number(numero));
}

/** Inclui um vendedor ou substitui o que tem o mesmo número. */
function salvarVendedor(vendedor, mensagem) {
  if (!gravarRegistro(`vendedor/${vendedor.numero}`, vendedor)) return false;
  carregarVendedores();
  desenharTudo();
  mostrarMensagem(mensagem);
  return true;
}

/* ---------- Dias ---------- */

/** Devolve o registro de um dia. Só lê do navegador na primeira vez. */
function obterDia(data) {
  if (!estado.dias[data]) {
    estado.dias[data] = lerRegistro(`dia/${data}`) ?? { palms: {} };
  }
  return estado.dias[data];
}

/** Mantém na memória só hoje e o dia aberto, para o programa continuar leve. */
function liberarDiasFechados() {
  for (const data of Object.keys(estado.dias)) {
    if (data !== hoje() && data !== estado.dataAberta) delete estado.dias[data];
  }
}

/** Troca o dia mostrado na tela. */
function abrirDia(data) {
  if (!data) return;
  estado.dataAberta = data;
  liberarDiasFechados();
  desenharTudo();
}

/**
 * Altera um dia, grava e redesenha a tela.
 * A alteração é feita em uma cópia: se a gravação falhar, nada muda na tela.
 * @param {string} data
 * @param {(dia: object) => void} alterar função que recebe o dia e o modifica
 */
function alterarDia(data, alterar) {
  const dia = structuredClone(obterDia(data));
  alterar(dia);
  guardarNomesNoDia(dia, data);
  if (!gravarRegistro(`dia/${data}`, dia)) return false;
  estado.dias[data] = dia;
  desenharTudo();
  return true;
}

/**
 * Copia para o próprio dia os nomes e a lista de obrigatórios. Assim, trocar
 * um vendedor no cadastro não muda os relatórios antigos.
 */
function guardarNomesNoDia(dia, data) {
  if (data === hoje() || !dia.obrigatorios) {
    dia.obrigatorios = estado.vendedores
      .filter((vendedor) => vendedor.enviaTodoDia)
      .map(({ numero, nome, supervisor }) => ({ numero, nome, supervisor }));
  }
  for (const [numero, registro] of Object.entries(dia.palms)) {
    const vendedor = buscarVendedor(numero);
    if (vendedor && !registro.nome) {
      registro.nome = vendedor.nome;
      registro.supervisor = vendedor.supervisor;
    }
  }
}

/* ---------- Palms ---------- */

/** Hora a gravar: agora, se for hoje; em outro dia, fica sem hora. */
function horaDoRegistro(data) {
  return data === hoje() ? horaAtual() : '';
}

/** Registra um novo palm baixado para cada número informado. */
function registrarPalmsBaixados(numeros) {
  const data = estado.dataAberta;
  return alterarDia(data, (dia) => {
    for (const numero of numeros) {
      dia.palms[numero] ??= { envios: [] };
      dia.palms[numero].envios.push({ baixado: horaDoRegistro(data) });
    }
    // Quem acabou de baixar também acabou de conferir o FTP
    if (data === hoje()) dia.ultimaConferencia = horaAtual();
  });
}

/** Altera um palm que já existe. "posicao" começa em zero. */
function alterarPalm(data, numero, posicao, alterar) {
  return alterarDia(data, (dia) => {
    const envio = dia.palms[numero]?.envios[posicao];
    if (envio) alterar(envio);
  });
}

function marcarPreparado(numero, posicao) {
  const data = estado.dataAberta;
  return alterarPalm(data, numero, posicao, (envio) => { envio.preparado = horaDoRegistro(data); });
}

function marcarVazio(numero, posicao) {
  return alterarPalm(estado.dataAberta, numero, posicao, (envio) => { envio.vazio = true; });
}

/** Volta uma etapa: tira o "preparado" ou "vazio" ou, se não houver, apaga o palm. */
function desfazerPalm(numero, posicao) {
  return alterarDia(estado.dataAberta, (dia) => {
    const envios = dia.palms[numero]?.envios;
    const envio = envios?.[posicao];
    if (!envio) return;

    if (palmResolvido(envio)) {
      delete envio.preparado;
      delete envio.vazio;
    } else {
      envios.splice(posicao, 1);
      if (envios.length === 0) delete dia.palms[numero];
    }
  });
}
