'use strict';

// Revision A follow-up. World coordinates from the terrain survey, from
// Highridge's west bench to the end of the existing Eastborough arterial.
const highridgeRoadPlan={id:'H-R3',name:'Highridge Pass Road',widthM:12,unroundedTurns:[12,15],points:[
 [13858,12330],[13530,12410],[13240,12060],[13180,11670],[13200,11800],[12980,12000],
 [12200,12000],[11400,12000],[10600,12000],[9800,12000],[9000,12000],[8400,12000],
 [8000,11800],[7700,12200],[7500,12300],[7100,12600],[7400,11900],[7300,11200],
 [7000,10600],[6700,10000],[6400,9400],[6000,8800],[5700,8200],[5400,7600],
 [5100,7000],[4800,6400],[4700,5600],[4700,4800],[4600,4100],[4700,3700],[4750,3700]
]};

// FlightSim Airport District Plan, Revision A. Coordinates are metres from the runway 36 threshold.
const airportDistrictPlan={
 coast:{
  threshold36WorldM:[-11800,2600],
  runway:{"startLocalM":[0,0],"endLocalM":[0,2200],"widthM":46,"elevationM":0},
  safeguards:{"runwayStripLocalM":[[-125,0],[125,0],[125,2200],[-125,2200]],"southApproachLocalM":[[-120,0],[120,0],[470,-3000],[-470,-3000]],"northApproachLocalM":[[-120,2200],[120,2200],[470,5200],[-470,5200]]},
  zones:{
   W01:{"name":"Regional terminal frontage","kind":"services","polygonLocalM":[[230,140],[610,140],[610,420],[230,420]],"maxNewStructureHeightM":12,"developmentMode":"new"},
   W02:{"name":"Harbor village","kind":"mixed","polygonLocalM":[[930,-330],[1325,-330],[1325,420],[930,420]],"maxNewStructureHeightM":13,"developmentMode":"new"},
   W03:{"name":"Boatyard and quay","kind":"freight","polygonLocalM":[[1175,740],[1545,740],[1545,1100],[1175,1100]],"maxNewStructureHeightM":12,"developmentMode":"new"},
   W04:{"name":"Marina basin and floats","kind":"marine","polygonLocalM":[[1625,930],[2200,930],[2200,1280],[1625,1280]],"maxNewStructureHeightM":5,"developmentMode":"shoreline"},
   W05:{"name":"Tidal flats","kind":"landscape","polygonLocalM":[[-2180,-2960],[-690,-2960],[-690,-1150],[-2180,-1150]],"maxNewStructureHeightM":0,"developmentMode":"preserve"},
   W06:{"name":"Pyramid park","kind":"landscape","polygonLocalM":[[-1100,1830],[-325,1830],[-325,2580],[-1100,2580]],"maxNewStructureHeightM":0,"developmentMode":"preserve"},
  },
  routes:[
   {"id":"W-R1","name":"Harbor access road","kind":"new","widthM":14,"centerlineLocalM":[[440,275],[650,280],[900,370],[900,-800]],"targetMaxFinishedGradePct":8},
   {"id":"W-R2","name":"Boatyard connector","kind":"new","widthM":10,"centerlineLocalM":[[900,370],[1070,625],[1280,835],[1430,990],[1500,1090]],"targetMaxFinishedGradePct":8},
   {"id":"W-P1","name":"Marina boardwalk and floats","kind":"pier","widthM":5,"centerlineLocalM":[[1500,1090],[1630,1090],[1810,1090],[1880,1170]],"targetMaxFinishedGradePct":null},
   {"id":"W-R3","name":"Village loop","kind":"new","widthM":8,"centerlineLocalM":[[900,370],[1045,345],[1195,230],[1200,-205],[1080,-310],[900,-310]],"targetMaxFinishedGradePct":8},
  ]
 },
 east:{
  threshold36WorldM:[15000,-2000],
  runway:{"startLocalM":[0,0],"endLocalM":[0,3600],"widthM":70,"elevationM":0},
  safeguards:{"runwayStripLocalM":[[-125,0],[125,0],[125,3600],[-125,3600]],"southApproachLocalM":[[-120,0],[120,0],[470,-3000],[-470,-3000]],"northApproachLocalM":[[-120,3600],[120,3600],[470,6600],[-470,6600]]},
  zones:{
   E01:{"name":"Cargo apron reservation","kind":"airside","polygonLocalM":[[135,1190],[390,1190],[390,2140],[135,2140]],"maxNewStructureHeightM":0,"developmentMode":"new"},
   E02:{"name":"Freight sheds and truck courts","kind":"freight","polygonLocalM":[[415,1260],[750,1260],[750,2120],[415,2120]],"maxNewStructureHeightM":16,"developmentMode":"new"},
   E03:{"name":"Public airport entrance","kind":"services","polygonLocalM":[[250,355],[705,355],[705,735],[250,735]],"maxNewStructureHeightM":13,"developmentMode":"new"},
   E04:{"name":"Bench service village","kind":"mixed","polygonLocalM":[[900,-610],[1270,-610],[1270,245],[900,245]],"maxNewStructureHeightM":12,"developmentMode":"new"},
   E05:{"name":"Western foothills","kind":"landscape","polygonLocalM":[[-2830,-930],[-1150,-930],[-1130,2630],[-2340,2890],[-2830,2280]],"maxNewStructureHeightM":0,"developmentMode":"preserve"},
   E06:{"name":"North service plots","kind":"freight","polygonLocalM":[[435,2300],[735,2300],[735,2710],[435,2710]],"maxNewStructureHeightM":11,"developmentMode":"new"},
  },
  routes:[
   {"id":"E-R1","name":"Eastern service spine","kind":"new","widthM":16,"centerlineLocalM":[[820,-850],[820,300],[825,940],[820,1450],[805,2130],[790,2700]],"targetMaxFinishedGradePct":7},
   {"id":"E-R2","name":"Public entrance road","kind":"new","widthM":11,"centerlineLocalM":[[295,490],[525,485],[725,435],[820,300]],"targetMaxFinishedGradePct":8},
   {"id":"E-R3","name":"Freight access spur","kind":"new","widthM":12,"centerlineLocalM":[[620,1515],[720,1500],[820,1450]],"targetMaxFinishedGradePct":8},
   {"id":"E-T1","name":"Cargo taxi spur","kind":"taxi","widthM":24,"centerlineLocalM":[[90,1845],[145,1845],[210,1845]],"targetMaxFinishedGradePct":null},
   {"id":"E-R4","name":"Service village street","kind":"new","widthM":9,"centerlineLocalM":[[820,-490],[985,-460],[1060,-335],[1060,20],[955,205],[820,300]],"targetMaxFinishedGradePct":9},
  ]
 },
 ridge:{
  threshold36WorldM:[14500,15000],
  runway:{"startLocalM":[0,0],"endLocalM":[0,1600],"widthM":38,"elevationM":420},
  safeguards:{"runwayStripLocalM":[[-125,0],[125,0],[125,1600],[-125,1600]],"southApproachLocalM":[[-120,0],[120,0],[470,-3300],[-470,-3300]],"northApproachLocalM":[[-120,1600],[120,1600],[470,4900],[-470,4900]]},
  zones:{
   H01:{"name":"Airstrip service yard","kind":"services","polygonLocalM":[[-525,180],[-210,180],[-210,660],[-525,660]],"maxNewStructureHeightM":9,"developmentMode":"new"},
   H02:{"name":"Bench village","kind":"mixed","polygonLocalM":[[-830,-2900],[-585,-2900],[-585,-2370],[-830,-2370]],"maxNewStructureHeightM":9,"developmentMode":"new"},
   H03:{"name":"Lookout trailhead","kind":"services","polygonLocalM":[[-820,820],[-650,820],[-650,1120],[-820,1120]],"maxNewStructureHeightM":4,"developmentMode":"surveyCandidate"},
   H04:{"name":"Southern approach meadow","kind":"landscape","polygonLocalM":[[-610,-3300],[630,-3300],[630,-300],[-610,-300]],"maxNewStructureHeightM":0,"developmentMode":"preserve"},
   H05:{"name":"Northern and eastern ridge","kind":"landscape","polygonLocalM":[[950,250],[2380,650],[2760,2510],[1070,2510],[820,1380]],"maxNewStructureHeightM":0,"developmentMode":"preserve"},
  },
  routes:[
   {"id":"H-R1","name":"West bench access road","kind":"new","widthM":9,"centerlineLocalM":[[-642,-2670],[-620,-2320],[-585,-2010],[-548,-1650],[-555,-1160],[-551,-650],[-555,-155],[-553,178],[-518,320],[-493,405],[-435,495]],"targetMaxFinishedGradePct":10},
   {"id":"H-R2","name":"Lookout trail","kind":"path","widthM":3,"centerlineLocalM":[[-553,178],[-640,392],[-600,525],[-685,738],[-655,865],[-736,1010]],"targetMaxFinishedGradePct":null},
  ]
 },
 home:{
  threshold36WorldM:[0,0],
  runway:{"startLocalM":[0,0],"endLocalM":[0,2800],"widthM":64,"elevationM":0},
  safeguards:{"runwayStripLocalM":[[-125,0],[125,0],[125,2800],[-125,2800]],"southApproachLocalM":[[-120,0],[120,0],[470,-3000],[-470,-3000]],"northApproachLocalM":[[-120,2800],[120,2800],[470,5800],[-470,5800]]},
  zones:{
   M01:{"name":"East arrivals and parking infill","kind":"services","polygonLocalM":[[810,1990],[1460,1990],[1460,2440],[810,2440]],"maxNewStructureHeightM":14,"developmentMode":"infill"},
   M02:{"name":"West-side service infill","kind":"freight","polygonLocalM":[[-1360,1220],[-815,1220],[-815,1740],[-1360,1740]],"maxNewStructureHeightM":12,"developmentMode":"infill"},
   M03:{"name":"East business and hotel infill","kind":"mixed","polygonLocalM":[[915,2570],[1440,2570],[1440,3020],[915,3020]],"maxNewStructureHeightM":19,"developmentMode":"infill"},
   M04:{"name":"Open runway-end landscape","kind":"landscape","polygonLocalM":[[-440,2820],[440,2820],[440,3780],[-440,3780]],"maxNewStructureHeightM":0,"developmentMode":"preserve"},
  },
  routes:[
   {"id":"M-R1","name":"Existing east terminal drive","kind":"reuse","widthM":12,"centerlineLocalM":[[447.5,1800],[1625,1800]],"targetMaxFinishedGradePct":null},
   {"id":"M-R2","name":"Existing west service drive","kind":"reuse","widthM":12,"centerlineLocalM":[[-1500,1800],[-447.5,1800]],"targetMaxFinishedGradePct":null},
   {"id":"M-R3","name":"Existing east ring spine","kind":"reuse","widthM":24,"centerlineLocalM":[[1625,-1125],[1625,3875]],"targetMaxFinishedGradePct":null},
  ]
 },
};
