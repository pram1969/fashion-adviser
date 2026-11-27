# Fashion Adviser

Aplicação pessoal (PWA) de aconselhamento de imagem e vestuário masculino.

- Aplicação: https://pram1969.github.io/fashion-adviser/
- Os ficheiros na raiz são a versão compilada que o GitHub Pages publica.
- O código-fonte está em [`codigo/`](codigo/).

As peças, fotografias e dados do utilizador ficam no telemóvel e não estão neste repositório.

## Desenvolvimento

Em `codigo/`: `npm install`, depois `npm run build` (gera `dist/`). Os testes (`npm test`) precisam também de `tsx`.
`scripts/test6.py` e `scripts/test7.py` são testes no browser, com Playwright; o primeiro espera a versão publicada em `/tmp/fa-old`.

Para publicar, copiar o conteúdo de `codigo/dist/` para a raiz.

Meteorologia: [Open-Meteo](https://open-meteo.com/), gratuito para uso não comercial.
