import sharp from 'sharp'
const svg = (s) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#26282b"/><g transform="translate(256 256) scale(${s}) translate(-256 -256)" fill="none" stroke="#b8995a" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"><path d="M220 168a36 36 0 1 1 36 36v34l158 108c14 10 7 30-10 30H108c-17 0-24-20-10-30l158-108"/></g></svg>`)
await sharp(svg(1.1)).resize(192).png().toFile('public/icon-192.png')
await sharp(svg(1.1)).png().toFile('public/icon-512.png')
await sharp(svg(0.85)).png().toFile('public/icon-maskable.png')
