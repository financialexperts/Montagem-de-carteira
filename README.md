# Montagem de Carteira

A competição da aula **"Montando uma carteira"**: a turma se divide em grupos, cada grupo monta **2 carteiras de investimentos** (a Carteira 1 com 5 ativos e a Carteira 2 com 2) e vence quem tiver a carteira com a **maior rentabilidade**. No fim, os ativos abrem um por um, mostrando quanto cada um rendeu, e os grupos disputam a cada ativo que abre, até sair o **ranking dos grupos**. Tudo ao mesmo tempo, em todos os aparelhos.

- **Funciona com 1, 2, 3, 4 ou 5 grupos.** Não precisa configurar nada: só entra no jogo o grupo que tiver alguém dentro.
- **Cada aluno usa o próprio celular**, e o grupo inteiro mexe nas mesmas carteiras, ao vivo.
- **O professor** tem a entrada dele, o botão **Sou professor**, que abre a tela do projetor. Dá para jogar sem ele também. Veja [Como usar na aula](#como-usar-na-aula).
- **O login** é o mesmo dos outros sistemas, com o mesmo banco (Supabase): quem já tem conta entra com o mesmo e-mail e a mesma senha (ou com o Google). Veja [O login e o banco](#o-login-e-o-banco).

Não tem build nem instalação: é uma página `.html` + alguns arquivos `.js` e `.css` estáticos, na identidade visual da Financial Experts. O endereço é **https://financialexperts.github.io/Montagem-de-carteira/**.

---

## Como usar na aula

1. **O professor**, no computador do projetor, entra com a conta dele, toca em **Sou professor** e digita a senha. Aparece a tela do projetor, com o QR code e o endereço.
2. **Os alunos** apontam a câmera para o QR code, entram com a conta, conferem o nome e tocam no grupo que o professor falou. Os grupos aparecem no projetor conforme eles chegam. Para quem está no fundo da sala, **Ampliar o QR code** abre ele bem grande, com a contagem de quem já entrou.
3. **Cada grupo monta as 2 carteiras.** Se quiser, o professor põe um tempo (5, 10 ou 15 minutos, com um botão de +1 min). Quando o tempo acaba, o jogo avisa, mas não trava ninguém.
4. **Um aluno do grupo toca em Enviar as carteiras.** O grupo ganha o carimbo "Enviou" no projetor. Até o resultado sair, dá para voltar e mudar.
5. **O professor toca em Revelar o resultado.** A contagem começa em todos os aparelhos juntos.
6. **O ranking dos grupos** fica na tela, com a carteira do grupo que venceu, quanto cada ativo rendeu, a conta das carteiras de cada grupo e o que lembrar da aula.
7. **Nova partida** começa outra: os alunos voltam para a entrada com o nome e o grupo já preenchidos.

**Sem professor.** Se ninguém abrir uma partida, os alunos caem na partida do dia, e um grupo que já enviou pode revelar o resultado para todos. Se o professor abrir a dele depois, o jogo convida os alunos a irem para ela, com as carteiras que já montaram.

**Duas turmas ao mesmo tempo.** Cada professor abre a sua partida, na conta dele, e o aluno escolhe de qual professor é a turma.

**Se a tela do professor fechar**, é só abrir de novo: ela volta para a mesma partida. Se ele ficar mais de 10 minutos fora, os alunos passam a poder revelar.

---

## O jogo

### As regras

| | Carteira 1 | Carteira 2 |
| --- | --- | --- |
| Ativos | 5 | 2 |
| Soma | 100% | 100% |
| Cada ativo | de 5 em 5, no mínimo 5% | de 5 em 5, no mínimo 5% |

- **Vale a melhor das duas carteiras** ("Vencerá o grupo que tiver a carteira com maior rentabilidade").
- **Empate:** decide a outra carteira. Se ela também empatar, os grupos dividem a posição (1º, 1º, 3º).
- **Quem não enviou** até a revelação entra com as carteiras que estiverem completas. Sem nenhuma completa, o grupo fica fora do ranking.
- **O ranking é sempre de um grupo contra o outro**, nunca de carteiras nem de ativos. Com um grupo só na aula não tem disputa: a revelação mostra os ativos e quanto o grupo rendeu.
- **Depois da revelação**, nenhuma mudança conta (nem a de um celular que estava sem internet).

### Os ativos

São os 11 do slide "Escolha os ativos", nas 5 categorias do slide "Categoria de ativo". A rentabilidade é a da planilha da aula (DIVERSIFICAÇÃO, aba Página3):

| Categoria | Ativo | Rentabilidade |
| --- | --- | --- |
| Criptomoedas | Bitcoin | +473,80% |
| Criptomoedas | HASH11 | +4,77% |
| Imóveis | IFIX | +5,91% |
| Imóveis | HGLG11 | −4,35% |
| Ações | BOVA11 | −7,16% |
| Ações | IBX50 | +3,52% |
| Ações | Fundo de ações | −1,50% |
| Moedas | Fundo cambial | +5,00% |
| Moedas | Dólar | +4,34% |
| Renda fixa | Tesouro Selic | +4,08% |
| Renda fixa | Fundo de renda fixa | +5,00% |

Durante a montagem, a rentabilidade não aparece em lugar nenhum da tela. No projetor, cada carteira é um anel verde que vai fechando: dá para ver quantos ativos o grupo já escolheu e quanto do dinheiro já dividiu, e não em quê.

### O formato da carteira

É o mesmo da **Carteira de Investimentos**: o anel com o total no meio e, ao lado, a lista separada por categoria. Tocar numa fatia (ou no nome do ativo) destaca o ativo e mostra o percentual dele no centro.

A cor diz sempre qual é o ativo, e os da mesma categoria são tons da mesma cor: uma carteira quase toda verde está concentrada em ações. Os grupos não têm cor, têm número. Assim uma coisa não se confunde com a outra.

### As contas

São as da aba CARTEIRA da planilha:

```
resultado do ativo         = distribuição × rentabilidade
rentabilidade da carteira  = soma dos resultados dos ativos
quanto virou               = R$ 100.000 × (1 + rentabilidade da carteira)
```

Um exemplo da planilha: 40% em Fundo de renda fixa, 20% em Fundo de ações, 15% em Bitcoin, 15% em Dólar e 10% em IFIX dão **+74,01%** (74,012%), e os R$ 100.000 viram R$ 174.012.

A conta é feita em números inteiros, sem resto de vírgula. Assim, empate no ranking é empate de verdade.

### A revelação

Depois da contagem, os **11 ativos abrem um por um**. Cada um aparece fechado, com os grupos que têm ele na carteira, e depois vira e mostra quanto rendeu ("R$ 1.000 viraram…"). Eles vão do que menos mexeu para o que mais mexeu, e por isso o Bitcoin fica por último.

Ao lado, **a disputa dos grupos**: a cada ativo que abre, a barra de quem tem ele anda, os grupos trocam de lugar e o jogo avisa quem passou na frente. No fim aparece o grupo que venceu. Quem empata aparece junto.

A disputa usa a melhor carteira de cada grupo, a mesma do ranking. A planilha só tem o resultado final de cada ativo, sem os valores mês a mês; por isso não há um gráfico no tempo.

Dura de 40 a 50 segundos: o ativo que nenhum grupo tem passa mais rápido.

Todos os aparelhos acertam o relógio pelo do servidor, então a sala inteira vê a mesma cena. Quem recarrega a página volta para o ponto certo. Com o professor, o som sai só do computador dele, e só ele pode pular a revelação (vale para todos).

### O resultado

- **O ranking dos grupos**, um pódio com um degrau para cada um, os nomes de quem é do grupo e a rentabilidade. Em cima, a diferença em dinheiro de um grupo para o outro.
- **A carteira do grupo**, em anel. No projetor, é a do grupo que venceu.
- **Quanto cada ativo rendeu**, na ordem do slide, e quanto virariam R$ 1.000 em cada um.
- **As carteiras de cada grupo por dentro**: a conta igual à da planilha (abre quando toca no grupo).
- **O que lembrar dessa aula**: os 4 pontos do slide.

### Acessibilidade

- Os textos passam de 4,5:1 de contraste nos dois temas. As cores das categorias foram conferidas para quem tem daltonismo, e cada fatia do anel tem o nome do ativo na lista.
- Tudo funciona pelo teclado: no percentual, as setas para cima e para baixo mudam de 5 em 5.
- Quem pede menos movimento no sistema operacional não vê animação nem confete.
- O botão de som é o mesmo dos jogos da Vanessa e da Karine: desligou em um, fica desligado nos outros.

---

## O login e o banco

A página abre numa tela de **Entrar / Criar conta**, com o **mesmo banco** dos outros sistemas: o projeto Supabase `xorqsuqjmvkyzgagdxfz`, em [`frontend/js/config.js`](frontend/js/config.js). O jogo só aparece depois que o aluno entra.

A tela de entrar tem dois lados. Num fica a **capa**, que é só deste sistema: o nome, um título, uma frase, dois celulares com telas de verdade e uma figura. No outro, o **cartão de entrar**, igual em todos os sistemas. O visual é o `frontend/css/login.css`, uma **cópia idêntica em todos**: o que mudar num, copie pros outros. Os textos ficam nos `data-*` do `<section id="view-auth">`, no `index.html`, e as imagens, em `frontend/img/login/`: `montagem-…` (`-1` é o celular da frente, `-2` o de trás, cada um no claro e no escuro, e `-figura`). Os celulares são fotos das telas: se uma delas mudar muito, troque o arquivo por uma foto nova, com o mesmo nome e o mesmo tamanho. Não use na capa uma tela que mostre quanto um ativo rendeu: os alunos veem a capa antes de jogar.

No topo da página fica o botão **Acessar outros sistemas**, que leva para https://financialexperts.github.io/Todos-os-Sistemas/. O visual dele é o `frontend/css/outros-sistemas.css`, também uma cópia idêntica em todos.

### Onde fica guardado

Na tabela **`game_scores`**, a mesma do Qual é a caixa?, do Ligue os pontos e da Cruzadinha (já criada: **não precisa criar nada no Supabase, e não apague a tabela**). A coluna `game` separa cada jogo. Aqui são duas: **`montagem-de-carteira`** (uma linha por aluno) e **`montagem-de-carteira-prof`** (uma linha por professor).

| Coluna | O que guarda |
| --- | --- |
| `user_id` | a conta do login; com `game`, é a chave da linha |
| `game` | `montagem-de-carteira` ou `montagem-de-carteira-prof` |
| `player_name` | o nome que o aluno escreveu na entrada (ou o do professor) |
| `picks` | do aluno: a partida, o grupo, as 2 carteiras e o envio. Do professor: a partida, o tempo e a hora da revelação |
| `scores` | o resultado do grupo dele, depois da revelação: `{ "grupo": 1, "posicao": 1, "carteira1": 74.01, "carteira2": 2.4 }` |
| `updated_at` | quando mudou pela última vez |

Cada conta tem uma linha só: a partida nova fica no lugar da anterior. O jogo só olha as linhas das últimas 12 horas.

**O grupo monta junto.** No banco, cada aluno só grava a própria linha (RLS). Por isso cada um guarda na sua linha a carteira inteira do grupo, com a hora em que cada ativo mudou, e a carteira do grupo é a junção de todas: em cada ativo, vale a mudança mais nova. Dois alunos mexendo ao mesmo tempo em ativos diferentes não apagam um ao outro.

**Os aparelhos se falam** por dois caminhos: o canal ao vivo do Supabase (Realtime), na hora, e a leitura do banco a cada poucos segundos, que é a garantia. Se a rede da escola bloquear o canal, o jogo funciona igual, com uns 2 segundos de atraso. Se a internet de um aluno cair, ele continua mexendo, e o que ele fez vai sozinho quando ela voltar.

O plano gratuito do Supabase deixa passar 100 mensagens por segundo, e cada aparelho que recebe conta uma. Por isso os toques na carteira vão só para o canal do próprio grupo, que os colegas e o projetor escutam. O canal geral leva o que é raro e interessa a todos: quem entrou ou trocou de grupo, quem enviou, o tempo e a revelação. O começo do `frontend/js/rede.js` explica.

### No painel do Supabase

Pra os links do e-mail (trocar a senha, confirmar a conta) e o **Continuar com o Google** voltarem pra este sistema, o endereço dele tem que estar em **Authentication → URL Configuration → Redirect URLs**: `https://financialexperts.github.io/Montagem-de-carteira/**`.

---

## Se o endereço mudar

O endereço e o QR code são fixos. Mudando o nome do repositório, troque:

1. `ENDERECO`, em `frontend/js/telao.js` (o que a turma lê no projetor);
2. `frontend/img/qr-entrada.svg`, por um QR code novo com o endereço completo (qualquer gerador de QR code que salve em SVG serve);
3. as linhas `og:url` e `og:image`, no `index.html`;
4. a Redirect URL, no painel do Supabase;
5. a `pasta` deste sistema em `frontend/js/sistemas.js`, no repositório Todos-os-Sistemas.

---

## Estrutura de arquivos

```
index.html                      a página: a tela de entrar e as telas do jogo
frontend/
  css/styles.css                o visual da Financial Experts: cores, cartões, botões e ícones animados
  css/login.css                 a tela de entrar (a mesma em todos os sistemas)
  css/outros-sistemas.css       o botão Acessar outros sistemas (o mesmo em todos)
  css/anel.css                  a carteira em anel e as cores dos ativos
  css/jogo.css                  as telas do jogo
  css/palco.css                 a tela da revelação
  img/                          logos, favicon e o QR code da entrada
  img/login/                    as imagens da capa da tela de entrar
  img/link-montagem.jpg         a imagem da prévia do link (WhatsApp)
  js/config.js                  o projeto Supabase do login (o mesmo dos outros sistemas)
  js/supabaseClient.js          liga o cliente do Supabase (cópia idêntica)
  js/auth.js                    a tela de entrar / criar conta / esqueci a senha (cópia idêntica)
  js/google-auth.js             o botão "Continuar com o Google" (cópia idêntica)
  js/session.js                 o login: qual tela aparece, quem entrou, o botão de sair
  js/ui.js                      tema claro/escuro, o brilho do vidro e as animações dos ícones
  js/format.js                  formatação do dinheiro, das porcentagens e das listas de nomes
  js/icons.js                   os desenhos dos ícones
  js/dialog.js                  a janela das confirmações
  js/toast.js                   os avisos rápidos
  js/efeitos.js                 os sons, as faíscas, o confete e a vibração
  js/rede.js                    a conversa com o banco e com os outros aparelhos
  js/jogo.js                    o aluno: em qual partida e grupo está, e o que ele muda
  js/professor.js               o professor: abrir a partida, o tempo, revelar
  js/anel.js                    a carteira em anel: o desenho, a lista ao lado e o destaque
  js/pecas.js                   o que aparece em mais de uma tela (o número do grupo, o relógio, a faixa do alto…)
  js/entrada.js                 a entrada, com as duas portas: Sou aluno e Sou professor
  js/montagem.js                a tela de montar as carteiras
  js/espera.js                  a tela de depois de enviar
  js/telao.js                   a tela do professor, no projetor
  js/palco.js                   a tela da revelação: os ativos e a disputa dos grupos
  js/resultado.js               a tela do resultado e do ranking
  js/app.js                     liga tudo: decide qual tela aparece
backend/
  js/carteira.js                os ativos, as rentabilidades, as regras e as contas
  js/partida.js                 quem está em qual grupo, a carteira do grupo e a hora da revelação
  js/roteiro.js                 a ordem dos ativos, a soma dos grupos e o tempo da revelação
```

Os arquivos em `backend/js/` não tocam no DOM: são os dados e as contas.

---

## Onde mexer para mudar cada coisa

| Para mudar… | Edite |
| --- | --- |
| A rentabilidade de um ativo | `rent`, em `ATIVOS`, em `backend/js/carteira.js` (a revelação e o ranking se ajustam sozinhos) |
| Os ativos e as categorias | `ATIVOS` e `CATEGORIAS`, em `backend/js/carteira.js` (não mude o `id` no meio de uma aula). Um ativo novo precisa da cor dele no `frontend/css/anel.css` |
| Quantos ativos cada carteira tem | `ativos`, em `CARTEIRAS`, em `backend/js/carteira.js`, e os textos do `index.html` que falam em 5 e 2 |
| O passo de 5%, o mínimo e os R$ 100.000 | `REGRAS`, em `backend/js/carteira.js` |
| **A senha do professor** | `senhaProfessor`, em `REGRAS`, em `backend/js/carteira.js` |
| O que lembrar da aula | `LEMBRAR`, em `backend/js/carteira.js` |
| O ritmo da revelação | `TEMPO`, em `backend/js/roteiro.js` |
| Os botões de tempo do projetor | `TEMPOS`, em `frontend/js/telao.js` |
| As cores dos ativos | `--a-…`, no começo do `frontend/css/anel.css` (uma lista para o tema claro e outra para o escuro) |
| Os sons | `frontend/js/efeitos.js` |
| Os textos da entrada | o `index.html` |
| **Login:** os textos da capa da tela de entrar | `data-tag`, `data-title` e `data-text`, no `<section id="view-auth">` do `index.html` |

A senha e as rentabilidades ficam no código, que é público no GitHub: elas não aparecem na tela, mas quem abrir o código encontra.

---

## O que fica guardado

- **A partida**, no banco (tabela `game_scores`) e no navegador, na chave `montagem:` + o id da conta: o nome, o grupo e as carteiras. Recarregar a página não perde nada.
- **O modo professor**, no navegador em que a senha foi digitada (`montagem-prof-senha` e `montagem-prof-aberto`). Depois da primeira vez, aquele computador não pede a senha de novo.
- **O tema** claro ou escuro (`tema`) e **o som** (`ligue-som`), nas mesmas chaves dos outros sistemas.
- **A sessão do login**, guardada pelo próprio Supabase.
