// 物種資料：len=相對體型、spd=游速、art=畫法（見 fishart.js）
const RN=['普通','少見','稀有','史詩','傳說'];
const VALUE=[5,15,40,100,300];
const SP=[
 // 普通
 {id:'goldfish',name:'金魚',r:0,len:17,spd:36,art:{t:'fancy',c:['#d8480e','#ff8a1c','#ffd98a'],f:['#ff9a30','#ffe2b0'],sc:.052}},
 {id:'guppy',name:'孔雀魚',r:0,len:11,spd:44,art:{t:'guppy',c:['#5a7f86','#a8d2cf','#eef6e6'],f:['#ff5a5f','#ffb347'],sc:.045,pat:'guppy'}},
 {id:'zebra',name:'斑馬魚',r:0,len:11,spd:56,art:{t:'slim',c:['#8a8a5a','#e3dcae','#fbf7e6'],f:['#e8e2bd','#fffbe8'],pat:'zebra'}},
 {id:'molly',name:'黑瑪麗',r:0,len:14,spd:42,art:{t:'molly',c:['#0d0f14','#23262f','#3a3f4c'],f:['#1a1c24','#4b5162'],sc:.045,iris:'#c9a24a'}},
 {id:'neon',name:'日光燈魚',r:0,len:10,spd:58,art:{t:'slim',c:['#4c5a4a','#aebfb4','#f3f3ea'],f:['#e9efe8','#ffffff'],pat:'neon'}},
 {id:'carp',name:'鯽魚',r:0,len:20,spd:34,art:{t:'carp',c:['#4d4a2c','#a39a62','#efe9c8'],f:['#7d7446','#b9ae78'],sc:.055,h:1.2}},
 {id:'t_grass',name:'草龜',r:0,kind:'turtle',len:20,spd:16,art:{shell:'#6b5a34',seam:'#2e2612',skin:'#5f6b3e',mark:'#c9c777',pat:'scute',head:'lines'}},
 // 少見
 {id:'clown',name:'小丑魚',r:1,len:15,spd:40,art:{t:'clown',c:['#d9480a','#ff7a14','#ffb35c'],f:['#ff8a1e','#ffb04a'],edge:'#1b1210',pat:'clown'}},
 {id:'angel',name:'神仙魚',r:1,len:17,spd:28,art:{t:'angel',c:['#8f8a6a','#e6e3cf','#ffffff'],f:['#d9d6c0','#f7f5ea'],sc:.04,pat:'angel',iris:'#d2432e'}},
 {id:'tang',name:'藍倒吊',r:1,len:19,spd:40,art:{t:'tang',c:['#0f2fa8','#1f6cf0','#3f9bff'],f:['#1a4fd0','#0c1f66'],tailc:['#ffd21f','#ffe978'],pat:'tang'}},
 {id:'discus',name:'七彩神仙',r:1,len:18,spd:26,art:{t:'disc',c:['#c2551c','#f08a3a','#ffc26e'],f:['#e2702a','#4fc7da'],pat:'discus',iris:'#e0322a'}},
 {id:'rainbow',name:'彩虹魚',r:1,len:16,spd:44,art:{t:'deep',c:['#1f5fa8','#3fb0dc','#ffd37a'],f:['#ff7a45','#ffc067'],sc:.05,pat:'rainbow'}},
 {id:'butterfly',name:'蝴蝶魚',r:1,len:15,spd:30,art:{t:'butterfly',c:['#e8b400','#ffdf3a','#fff6b8'],f:['#ffd21f','#fff0a0'],sc:.045,pat:'butterfly'}},
 {id:'barb',name:'虎皮魚',r:1,len:12,spd:48,art:{t:'barb',c:['#a8762a','#f0bd62','#fff0cf'],f:['#e8402a','#ff8f6a'],sc:.055,pat:'barb'}},
 {id:'t_red',name:'巴西龜',r:1,kind:'turtle',len:22,spd:18,art:{shell:'#4d6b2c',seam:'#1f2f10',skin:'#4a6a2c',mark:'#e2d95a',ear:'#e0402a',pat:'slider',head:'lines'}},
 // 稀有
 {id:'puffer',name:'河豚',r:2,len:18,spd:24,art:{t:'puffer',c:['#8f7a1c','#e2c84a','#ffffff'],f:['#e8d272','#fff3bd'],pat:'puffer',iris:'#3fa6a0'}},
 {id:'betta',name:'紅鬥魚',r:2,len:16,spd:30,art:{t:'betta',c:['#5d0a22','#c4163c','#f0506a'],f:['#d11a3f','#6a1690'],sc:.045,iris:'#d9b04a'}},
 {id:'lion',name:'獅子魚',r:2,len:21,spd:24,art:{t:'lion',c:['#6e1f12','#b8472c','#f0d2b8'],f:['#a8351f','#f6dcc4'],pat:'lion'}},
 {id:'mandarin',name:'麒麟魚',r:2,len:13,spd:28,art:{t:'mandarin',c:['#0c3fae','#1a72e0','#38b6d8'],f:['#1668dc','#ff8a24'],edge:'#1f4fe0',pat:'mandarin',iris:'#e0522a'}},
 {id:'parrot',name:'鸚鵡魚',r:2,len:24,spd:30,art:{t:'parrot',c:['#1f8f94','#2fc6a6','#a6ecae'],f:['#f0609c','#46c2e8'],sc:.075,pat:'parrot'}},
 {id:'sword',name:'劍尾魚',r:2,len:16,spd:44,art:{t:'sword',c:['#8e1c10','#e23c22','#ff9a72'],f:['#ea5230','#ffb08a'],sc:.045,pat:'sword'}},
 {id:'t_star',name:'星龜',r:2,kind:'turtle',len:23,spd:13,art:{shell:'#3a2a17',seam:'#120b05',skin:'#c0a45e',mark:'#f0cf6a',pat:'star',legs:1,dome:1.25}},
 {id:'t_snap',name:'鱷龜',r:2,kind:'turtle',len:27,spd:13,art:{shell:'#4d4731',seam:'#1d1a10',skin:'#6b6343',mark:'#8f865c',pat:'spike',legs:1,beak:1}},
 // 史詩
 {id:'koi',name:'錦鯉',r:3,len:29,spd:32,art:{t:'carp',c:['#e2dccb','#fbf8f0','#ffffff'],f:['#f6efe2','#ffffff'],sc:.05,pat:'koi',barb:1}},
 {id:'lantern',name:'燈籠魚',r:3,len:22,spd:24,glow:'#6ff5ff',art:{t:'angler',c:['#151234','#3a2f6e','#6a5aa0'],f:['#41357c','#7c6fc0'],pat:'angler',iris:'#9ff6ff'}},
 {id:'ranchu',name:'蘭壽',r:3,len:21,spd:22,art:{t:'ranchu',c:['#d9341a','#ff6a34','#fff1e0'],f:['#ff7a48','#ffd9c2'],sc:.055,pat:'ranchu'}},
 {id:'goldkoi',name:'黃金錦鯉',r:3,len:29,spd:32,glow:'#ffcc44',art:{t:'carp',c:['#b87a08','#ffc428','#fff0a6'],f:['#ffc93a','#fff2b8'],sc:.05,barb:1,shine:1}},
 {id:'t_green',name:'綠蠵龜',r:3,kind:'turtle',len:31,spd:22,art:{shell:'#6d6a34',seam:'#33300f',skin:'#4a4a34',mark:'#e6dfb2',pat:'ray',sea:1}},
 {id:'t_albino',name:'白化龜',r:3,kind:'turtle',len:24,spd:17,glow:'#fff4dc',art:{shell:'#f0dfae',seam:'#d2a58c',skin:'#f7dfcf',mark:'#ffd1c4',pat:'scute',head:'lines',eye:'#d8405a'}},
 // 傳說
 {id:'arowana',name:'龍魚',r:4,len:40,spd:30,glow:'#ffbb44',art:{t:'arowana',c:['#7a1f0a','#e0701c','#ffdf86'],f:['#c9331a','#ff9a4a'],sc:.085,shine:1,pat:'arowana'}},
 {id:'moon',name:'月光魚',r:4,len:22,spd:26,glow:'#a8d0ff',art:{t:'moon',c:['#6f8fc4','#d6e6fb','#ffffff'],f:['#b4cff5','#ffffff'],sc:.04,shine:1,pat:'moon',iris:'#7fa8e8'}},
 {id:'phoenix',name:'鳳凰魚',r:4,len:27,spd:32,glow:'#ff8a3a',art:{t:'phoenix',c:['#a3120a','#ff5320','#ffc93a'],f:['#ff3d18','#ffd84a'],sc:.05,shine:1,pat:'phoenix'}},
 {id:'aurora',name:'極光魚',r:4,len:24,spd:30,glow:'#8f7bff',art:{t:'aurora',c:['#33188c','#4b7bf0','#5af0c0'],f:['#7a4bf5','#4ff5c4'],sc:.045,shine:1,pat:'aurora',iris:'#8ffff0'}},
 {id:'t_hawk',name:'玳瑁龜',r:4,kind:'turtle',len:30,spd:22,glow:'#ffb45a',art:{shell:'#a4591c',seam:'#2b1206',skin:'#3d2a1c',mark:'#f0d08a',pat:'hawk',sea:1,beak:1}},
 {id:'t_dragon',name:'龍龜',r:4,kind:'turtle',len:33,spd:20,glow:'#5af0d0',art:{shell:'#17665c',seam:'#e8c24a',skin:'#1f7a6c',mark:'#f2d870',pat:'dragon',horn:1,legs:1}},
];
const FACTS={goldfish:'金魚是人類養了一千多年的小魚喔！',guppy:'孔雀魚很愛生寶寶，寶寶一出生就會游泳！',zebra:'斑馬魚身上有條紋，像小斑馬一樣。',t_grass:'草龜喜歡曬太陽，什麼東西都吃。',
 clown:'小丑魚住在海葵裡，海葵是牠的保護傘。',angel:'神仙魚的身體像三角形，游起來好優雅。',tang:'藍倒吊是藍色的，尾巴黃黃的，好漂亮。',t_red:'巴西龜耳朵旁邊有紅色條紋，所以又叫紅耳龜。',
 puffer:'河豚生氣的時候，會把肚子鼓得圓滾滾！',betta:'鬥魚的尾巴像漂亮的裙子，會張得開開的。',lion:'獅子魚背上有長長的刺，要小心不要碰到喔。',t_star:'星龜的殼上有星星一樣的花紋。',
 koi:'錦鯉有紅色和白色的花紋，是幸運的象徵。',lantern:'燈籠魚住在好深的海裡，頭上掛著一盞小燈籠。',t_green:'綠蠵龜是海龜，可以游好遠好遠。',arowana:'龍魚的身體長長的，像一條小龍。',
 moon:'月光魚銀銀亮亮的，像月亮一樣。',t_hawk:'玳瑁龜是很珍貴的海龜，我們要好好保護牠。',
 molly:'黑瑪麗全身黑黑的，像穿了小禮服。',neon:'日光燈魚身上有一條亮亮的藍線，像日光燈一樣。',carp:'鯽魚很強壯，是金魚的老祖先喔！',
 discus:'七彩神仙魚圓圓的，像一個彩色的盤子。',rainbow:'彩虹魚身上有好多顏色，像彩虹一樣。',butterfly:'蝴蝶魚的身體扁扁的，游起來像蝴蝶在飛。',barb:'虎皮魚身上有黑色的條紋，像小老虎。',
 mandarin:'麒麟魚是海裡最漂亮的小魚之一，像穿了彩色的衣服。',parrot:'鸚鵡魚有堅硬的嘴巴，像鸚鵡的嘴。',sword:'劍尾魚的尾巴下面有一支長長的劍。',t_snap:'鱷龜的嘴巴很有力，我們不要摸牠喔。',
 ranchu:'蘭壽圓圓胖胖，頭上有一頂可愛的肉冠。',goldkoi:'黃金錦鯉全身金光閃閃，像一條小金條。',t_albino:'白化龜全身白白的，非常罕見。',
 phoenix:'鳳凰魚的尾巴像火焰，傳說牠會帶來好運。',aurora:'極光魚身上有七彩的光，像夜空中的極光。',t_dragon:'龍龜是傳說中的神獸，背著一座小小的山。'};
SP.forEach(s=>s.fact=FACTS[s.id]||'');
const BYID=Object.fromEntries(SP.map(s=>[s.id,s]));
