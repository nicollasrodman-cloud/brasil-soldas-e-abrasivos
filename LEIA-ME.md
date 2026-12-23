# Brasil Soldas e Abrasivos — catálogo demonstrativo

Site estático em português, com identidade amarela, branca e preta.

Recursos: catálogo de produtos e equipamentos, busca por sinônimos, seleção de medidas, filtros por categoria, detalhes dos produtos, lista de orçamento com quantidades e persistência no navegador, mensagem com medidas e quantidades para WhatsApp, acesso fixo ao orçamento, telefone, Instagram com ícone e localização.

Os preços e a disponibilidade são consultados no atendimento. A broca de aço rápido tem seleção de diâmetro e os cadeados Pado LT mostram foto e características conforme o tamanho escolhido. O catálogo também inclui esticador, estrobos com medidas selecionáveis, máquina tartaruga CG1-30N, marcador por cor, motoesmeril ME6, papel de purga, acessórios TIG, pontas montadas tipo A com seletor de formato, talha de alavanca com cinco configurações, brocas SDS Plus de 6 a 25 mm e discos flap com seleção de grão. As imagens das pontas montadas usam enquadramento branco quadrado e atualizam por formato selecionado. O site não processa pagamentos nem confirma pedidos. Fotos preparadas por edição de imagem com IA a partir das referências fornecidas; conteúdo de demonstração.

Abra index.html no navegador para visualizar. Para hospedar, publique esta pasta como site estático na Vercel. Não há instalação de dependências; a cada publicação a Vercel só executa o gerador das páginas de produto. Configuração disponível em vercel.json.

O botão de orçamento abre o WhatsApp +55 98 99965-3838 com uma mensagem pronta. O visitante confirma o envio no próprio WhatsApp.

As linhas de máquinas de solda, compressores e cabos de aço são apresentadas para consulta de modelos. Não há preços, estoque ou especificações de modelos não fornecidos. As fotos usam WebP com versões menores para os cards.

## Páginas de produto

Cada produto tem uma página própria (`/produto/nome-do-produto/`), além da lista completa em `/produtos/`, da página de erro e do mapa do site para o Google. Todas são criadas a cada publicação por `ferramentas/gerar-paginas.js`, a partir dos produtos do `app.js` e do topo e rodapé do `index.html`. Não edite essas páginas à mão: altere o produto no `app.js` e publique.

O endereço vem do nome do produto. Se o nome mudar, o endereço muda e o antigo passa a mostrar a página de erro com sugestões parecidas.

Ao incluir um produto ou trocar a foto dele, execute `python3 ferramentas/fotos-do-link.py`, que cria a foto exibida quando o link é compartilhado (`assets/links/`). Sem ela, o link mostra a foto da loja.

Para ver as páginas no computador: `node ferramentas/gerar-paginas.js`.
