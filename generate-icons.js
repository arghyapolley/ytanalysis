

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const sizes = [16, 48, 128];

sizes.forEach(size => {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');


  const grad = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
  grad.addColorStop(0, '#1c2535');
  grad.addColorStop(1, '#080b0f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * 0.2);
  ctx.fill();


  ctx.fillStyle = '#f0b429';
  const bars = [0.4, 0.7, 0.5, 1.0, 0.8];
  const bw = size * 0.1;
  const gap = size * 0.04;
  const totalW = bars.length * bw + (bars.length - 1) * gap;
  let x = (size - totalW) / 2;
  bars.forEach(h => {
    const bh = size * 0.45 * h;
    ctx.fillRect(x, size * 0.75 - bh, bw, bh);
    x += bw + gap;
  });


  ctx.strokeStyle = '#00d4a1';
  ctx.lineWidth = Math.max(1, size * 0.04);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const points = [0, 0.6, 0.3, 0.15, 0.55, 0.05];
  for (let i = 0; i < points.length; i += 2) {
    const px = (size * 0.15) + points[i] * size * 0.7;
    const py = size * 0.72 - points[i+1] * size * 0.5;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();

  const buffer = canvas.toBuffer('image/png');
  const outPath = path.join(__dirname, 'icons', `icon${size}.png`);
  fs.writeFileSync(outPath, buffer);
  console.log(`✓ Created icon${size}.png`);
});
