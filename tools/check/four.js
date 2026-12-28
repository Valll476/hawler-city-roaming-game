// node four.js "name|x|z|r|h|pitch" ... prints shoot.sh arguments for four sides
for (const a of process.argv.slice(2)) { const [n, x, z, r, h, p] = a.split('|'); [.6, 2.2, 3.8, 5.3].forEach((t, i) => console.log(`${n}${i}|${x},${z},${r},${h},${t},${p}`)); }
