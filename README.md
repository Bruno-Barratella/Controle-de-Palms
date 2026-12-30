# Controle de palms

Painel para o setor de faturamento acompanhar os palms (arquivos de pedidos) que os vendedores transmitem por FTP. Ele mostra quais já foram baixados, quais falta preparar e quem ainda não enviou, e avisa com som quando algo fica para trás.

Funciona direto no navegador: sem instalação, sem conta, sem servidor e sem bibliotecas.

![Tela do painel com vendedores fictícios](docs/tela.png)

*Os nomes da imagem são fictícios.*

## Como usar

1. Baixe o projeto (**Code > Download ZIP**) e extraia em uma pasta fixa.
2. Abra o `index.html` com dois cliques, no Chrome ou no Edge.
3. Em **Cadastro de vendedores**, inclua cada vendedor. Marque **Envia todo dia** para os obrigatórios.
4. Ajuste os **Horários dos avisos** e clique em **Ligar som dos avisos**.

O programa não se conecta ao FTP. A pessoa baixa os palms no sistema da empresa e marca no painel.

## Funcionalidades

| Funcionalidade | O que faz | Arquivo |
|---|---|---|
| Lista do dia | Separa os vendedores por situação e registra os palms, um a um ou em lote (`1, 4, 29`) | `js/lista.js` |
| Mais de um palm | Cada vendedor pode ter vários palms no dia, cada um com sua situação | `js/estado.js` |
| Palm vazio | Marca o palm que veio sem pedido e continua cobrando um novo envio | `js/regras.js` |
| Avisos | Lembra de conferir o FTP, de preparar e de fazer a conferência final | `js/alertas.js` |
| Ausências | Falta, folga, férias e pouso: o vendedor não é cobrado nesses dias | `js/ausencias.js` |
| Cobrança | Agrupa os pendentes por supervisor e copia uma mensagem pronta | `js/cobranca.js` |
| Relatório | Mostra uma folha por dia, com até 3 meses por consulta | `js/relatorio-tela.js` |
| Planilha | Gera um `.xlsx` com uma aba por dia e uma lista com filtro | `js/planilha.js` |
| Cadastro | Vendedores e horários dos avisos | `js/cadastro.js` |
| Cópia de segurança | Baixa e restaura todos os registros | `js/copia-seguranca.js` |

## Regras principais

- **Obrigatório pendente:** vendedor marcado como "Envia todo dia", que não está ausente e ainda não enviou nenhum palm com pedido.
- **Palm resolvido:** foi preparado ou marcado como vazio.
- **Vendedor pronto:** todos os palms resolvidos e pelo menos um preparado.
- **Só palm vazio:** não conta como enviado. O vendedor continua sendo cobrado.
- **Som:** toca quando surge um aviso novo e se repete no intervalo de "Cobrar preparo após", do início dos avisos até uma hora depois da conferência final.
- **Histórico:** cada dia guarda os nomes e a lista de obrigatórios daquele dia. Mudar o cadastro não altera esses dados nos relatórios antigos.

Todas ficam em `js/regras.js`, `js/estado.js` e `js/alertas.js`.

### Folha do relatório

- **B** = baixado e **R** = preparado. A bolinha cheia indica etapa concluída.
- Nome sublinhado e em itálico = vendedor obrigatório.
- Linha cinza = vendedor com a letra **B** no cadastro (mude em `LETRA_LINHA_CINZA`).

## Organização do código

```
index.html              estrutura da página
css/estilo.css          aparência
js/
  configuracao.js       valores fixos: horários padrão, motivos, limites
  utilidades.js         datas, horas, mensagens e download
  armazenamento.js      leitura e gravação no navegador + formato dos dados
  regras.js             regras do controle de palms
  estado.js             dados em uso e funções que os alteram
  alertas.js            faixa de avisos e som
  lista.js              totais, lote, busca e lista de vendedores
  ausencias.js          faltas, folgas, férias e pousos
  cobranca.js           pendentes por supervisor
  cadastro.js           vendedores e horários
  relatorio-dados.js    monta os dados do relatório
  zip.js                cria o arquivo .zip que existe dentro do .xlsx
  planilha.js           cria a planilha do Excel
  relatorio-tela.js     mostra o relatório na página
  copia-seguranca.js    baixa e restaura os registros
  app.js                inicia o programa
```

Os arquivos são carregados nessa ordem pelo `index.html`, e cada um usa funções dos anteriores. São scripts comuns, e não módulos, porque o navegador bloqueia módulos em páginas abertas com dois cliques.

### O que acontece quando a pessoa clica em "Preparei"

1. `lista.js`: `aoClicarNaLista()` descobre qual botão foi tocado.
2. `estado.js`: `marcarPreparado()` anota a hora no palm, e `alterarDia()` grava.
3. `armazenamento.js`: `gravarRegistro()` salva no navegador.
4. `app.js`: `desenharTudo()` atualiza a tela e os avisos.

Todas as outras mudanças de palms seguem esse mesmo caminho.

### Mudanças comuns

| Para mudar | Onde |
|---|---|
| Horários padrão, motivos de ausência, limite do relatório | `js/configuracao.js` |
| Cores e tamanhos | `css/estilo.css`, no bloco `:root` |
| Texto da mensagem de cobrança | `montarMensagem()`, em `js/cobranca.js` |
| Grupos da lista e a ordem deles | `GRUPOS`, em `js/lista.js` |
| Colunas da lista na planilha | `montarAbaLista()`, em `js/planilha.js` |

## Dados e privacidade

- O repositório não contém dados reais. O programa começa vazio.
- Tudo o que é cadastrado fica no `localStorage` do navegador, naquele computador, e não é enviado a nenhum servidor. O único acesso à internet é para carregar a fonte do Google Fonts; sem conexão, o programa usa a fonte do sistema.
- Limpar os dados de navegação apaga os registros. Baixe uma **cópia de segurança** toda semana.
- **Nunca envie cópias de segurança nem planilhas para o GitHub.** Elas contêm nomes e telefones. O `.gitignore` já bloqueia os nomes padrão desses arquivos no Git, mas não vale para arquivos enviados pelo site do GitHub.
