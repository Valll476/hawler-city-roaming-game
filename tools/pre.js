const load=async(n=400)=>{const was=G.S.dry;G.S.dry=true;for(let i=0;i<n;i++){G.tick(1/30);if(!G.world.pending&&i>8)break;await new Promise(r=>setTimeout(r,1));}G.S.dry=was;};
const go=async(lon,lat,t,h)=>{G.drive();G.set('time',t,true);const x=(lon-44.0092)*Math.cos(36.1912*Math.PI/180)*111320,z=-(lat-36.1912)*110950;G.toRoad(x,z,true);if(h!==undefined)G.player.h=h;G.V.yaw=G.player.h;await load();const was=G.S.dry;G.S.dry=true;for(let i=0;i<60;i++)G.tick(1/30);G.S.dry=was;G.tick(1/30);};
const run=async(s,k={u:1})=>{Object.assign(G.K,k);for(let i=0;i<s*30;i++){G.tick(1/30);if(i%10==0)await new Promise(r=>setTimeout(r,1));}};
const nearSpot=async(f,z=.3)=>{let best=null,bd=1e9;for(const c of G.world.chunks.values())for(const s of c.spots){const d=Math.hypot(s[0]-G.player.x,s[1]-G.player.z);if(d<bd&&f(s,c)){bd=d;best=s;}}if(!best)return 'none';G.S.zoom=z;return best;};
const look=async(x,z,yaw,zoom)=>{G.K.u=0;G.placePlayer(x,z,yaw);G.V.yaw=yaw;G.S.zoom=zoom;await load(60);for(let i=0;i<70;i++){G.tick(1/30);}};

// look at a landmark or a spot from the tour's camera: see(x, z, r, h, angle, pitch, time)
const see=async(x,z,r,h,a,p=.42,t='day',k=1)=>{if(G.S.mode==='title')G.drive();G.set('time',t,true);G.see({x,z,en:'',ku:'',h});G.tour.still=true;G.tick(.03);await new Promise(q=>setTimeout(q,240));G.tick(.03);Object.assign(G.tour.s,{r,h});G.tour.a=a;G.tour.p=p;G.tour.k=k;await load();G.S.dry=true;for(let i=0;i<8;i++)G.tick(.4);await load();G.tick(1/30);document.getElementById('veil').className='';document.getElementById('tour').style.display='none';};
