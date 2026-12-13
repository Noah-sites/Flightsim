const devCheck=(ok,m)=>{if(!ok)throw Error('development: '+m)};
const results={};
aircraft='sr71';reset('free');devCheck(p.engines.length===2&&p.y>20000,'Blackbird spawn');
devCheck(airframeTriangles.sr71.length>0&&wheelTriangles.sr71.length>0,'Blackbird meshes');
runSteps(120);devCheck(Number.isFinite(p.v+p.y)&&!p.crashing,'Blackbird flight');
for(const renderer of ['canvas','webgl']){gpuMode=renderer;selectCamera(1);draw();devCheck(gpuUsed===(renderer==='webgl'),'Blackbird renderer '+renderer)}
aircraft='737';reset('landing');$('challengeSelect').value='engine';startChallenge();p.log.time=13;stepChallenge();devCheck(p.engines[0].health===0,'scheduled failure');
$('challengeExit').click();reset('free');gpuMode='canvas';draw();
devCheck(terrainDepthActive&&terrainDepth.some(d=>d>0),'terrain depth raster');
results.blackbird=true;results.challenge=true;results.terrain=true;return results;
