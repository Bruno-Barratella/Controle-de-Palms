/**
 * configuracao.js
 * Valores fixos do programa, reunidos aqui para facilitar mudanças.
 */

/** Início do nome de tudo o que é gravado no navegador. */
const PREFIXO = 'controle-palms:';

/** Motivos de ausência. "Férias" pede o último dia; os outros valem só para o dia. */
const MOTIVO_FERIAS = 'Férias';
const MOTIVOS_AUSENCIA = ['Falta', 'Folga', MOTIVO_FERIAS, 'Pousou', 'Outro'];

/** Horários usados até a pessoa mudar em "Horários dos avisos". */
const HORARIOS_PADRAO = {
  intervaloFtp: 30,  // minutos entre os lembretes de conferir o FTP
  prazoPreparo: 10,  // minutos até cobrar o preparo de um palm baixado
  inicio: '08:00',   // antes disso, nenhum som toca
  fim: '17:00',      // hora da conferência final
};

/** Por quantos minutos o som ainda toca depois da conferência final. */
const TOLERANCIA_APOS_FIM = 60;

/** De quanto em quanto tempo os avisos são verificados, em milissegundos. */
const INTERVALO_VERIFICACAO = 10 * 1000;

/** Maior período do relatório, em dias (cerca de 3 meses). */
const MAXIMO_DIAS_RELATORIO = 93;

/** Espaço aproximado que o navegador reserva para a página, em caracteres. */
const ESPACO_DO_NAVEGADOR = 5200000;

/** Vendedores com esta letra aparecem com a linha cinza no relatório. */
const LETRA_LINHA_CINZA = 'B';

/** Nome usado quando o vendedor não tem supervisor cadastrado. */
const SEM_SUPERVISOR = 'Sem supervisor';
