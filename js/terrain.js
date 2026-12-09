'use strict';
// Flightsim — terrain
let seed=183;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const fields=[],buildings=[],trees=[];for(let z=-7000;z<11000;z+=420)for(let x=-5700;x<5700;x+=420){if(Math.abs(x)<250&&z>-400&&z<3300)continue;fields.push({x,z,w:395,d:395,color:['#64845b','#79935d','#718b59','#879961','#5d805b','#9a9c67'][Math.floor(rand()*6)]});if(rand()<.18)trees.push({x:x+rand()*350,z:z+rand()*350,h:8+rand()*12})}
for(let i=0;i<85;i++){let x=(rand()>.5?1:-1)*(400+rand()*3800),z=-1000+rand()*6500;buildings.push({x,z,w:35+rand()*90,d:35+rand()*100,h:10+rand()*80,col:['#c0c5c2','#b3b9b6','#d2cabb','#929da1'][Math.floor(rand()*4)]})}
buildings.push({x:130,z:960,w:95,d:470,h:18,col:'#c2ccd0'},{x:245,z:1250,w:170,d:160,h:13,col:'#abbac4'},{x:180,z:1650,w:17,d:17,h:47,col:'#e0e4df'});
