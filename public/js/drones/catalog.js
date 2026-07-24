/** VANTAGE UAV · offline fallback catalog.
 *  Mirrors seeds/0001_content.sql — used only when /api/content is unreachable. */

export const FALLBACK_FLEET = [
  { id: 'colibri',    name: 'COLIBRI C1',    class: 'civil',      category: 'quadcopter', desc: 'Entry-level camera quad. Docile, self-levelling, forgiving.',            maxSpeed: 16, climb: 5,   agility: 95,  accel: 6,  tiltMax: 22, battery: 1500, hp: 60,  windResist: 0.5,  type: 'multirotor', rotors: 4 },
  { id: 'viper',      name: 'VIPER R5',      class: 'racing',     category: 'racing',     desc: 'Competition race frame. Brutal acceleration, razor response.',            maxSpeed: 44, climb: 11,  agility: 220, accel: 18, tiltMax: 50, battery: 420,  hp: 40,  windResist: 0.8,  type: 'multirotor', rotors: 4 },
  { id: 'phantomfpv', name: 'PHANTOM FPV',   class: 'racing',     category: 'fpv',        desc: 'Freestyle FPV rig. Acro-capable, built for proximity flying.',            maxSpeed: 36, climb: 10,  agility: 190, accel: 14, tiltMax: 45, battery: 600,  hp: 45,  windResist: 0.7,  type: 'multirotor', rotors: 4 },
  { id: 'atlas',      name: 'ATLAS H6',      class: 'industrial', category: 'hexacopter', desc: 'Industrial hexacopter. Stable heavy-lift workhorse.',                     maxSpeed: 13, climb: 4,   agility: 70,  accel: 4,  tiltMax: 18, battery: 1800, hp: 120, windResist: 0.25, type: 'multirotor', rotors: 6 },
  { id: 'titan',      name: 'TITAN X8',      class: 'industrial', category: 'octocopter', desc: 'Heavy-lift octocopter. Eight rotors, cargo sling, unshakeable.',          maxSpeed: 11, climb: 3.5, agility: 55,  accel: 3,  tiltMax: 15, battery: 2100, hp: 160, windResist: 0.18, type: 'multirotor', rotors: 8 },
  { id: 'scout',      name: 'SCOUT RW',      class: 'industrial', category: 'helicopter', desc: 'Single-rotor helicopter drone. Long endurance, smooth cruise.',           maxSpeed: 22, climb: 6,   agility: 85,  accel: 5,  tiltMax: 25, battery: 2400, hp: 90,  windResist: 0.35, type: 'heli', rotors: 1 },
  { id: 'albatros',   name: 'ALBATROS FW',   class: 'civil',      category: 'fixed-wing', desc: 'Fixed-wing survey plane. Needs airspeed — no hover, banks to turn.',      maxSpeed: 30, climb: 6,   agility: 60,  accel: 5,  tiltMax: 40, battery: 3600, hp: 70,  windResist: 0.45, type: 'fixedwing', stall: 9, rotors: 1 },
  { id: 'pegasus',    name: 'PEGASUS VL',    class: 'industrial', category: 'vtol',       desc: 'Powered-lift tiltrotor. Hovers like a quad, cruises like a plane.',       maxSpeed: 34, climb: 7,   agility: 75,  accel: 7,  tiltMax: 30, battery: 2000, hp: 100, windResist: 0.3,  type: 'vtol', rotors: 2 },
  { id: 'ghost',      name: 'GHOST ISR',     class: 'military',   category: 'quadcopter', desc: 'Low-observable recon quad. Sensor ball, quiet propulsion.',               maxSpeed: 25, climb: 7,   agility: 130, accel: 9,  tiltMax: 35, battery: 1200, hp: 80,  windResist: 0.4,  type: 'multirotor', rotors: 4 },
  { id: 'condor',     name: 'CONDOR MALE',   class: 'military',   category: 'fixed-wing', desc: 'Medium-altitude long-endurance UAV. Armed fixed-wing platform.',          maxSpeed: 38, climb: 7,   agility: 45,  accel: 4,  tiltMax: 35, battery: 5400, hp: 140, windResist: 0.5,  type: 'fixedwing', stall: 12, armed: true, dmg: 1.6, ammo: 300, rotors: 1 },
  { id: 'talon',      name: 'TALON STRIKE',  class: 'military',   category: 'quadcopter', desc: 'Armed combat quad. Twin cannon pods, reinforced frame.',                  maxSpeed: 30, climb: 8,   agility: 140, accel: 10, tiltMax: 40, battery: 900,  hp: 110, windResist: 0.55, armed: true, dmg: 2, ammo: 400, type: 'multirotor', rotors: 4 },
  { id: 'medevac',    name: 'LIFELINE RH',   class: 'civil',      category: 'helicopter', desc: 'Rotary-wing medical courier. Fast, stable, precise on the pad.',          maxSpeed: 26, climb: 7,   agility: 95,  accel: 6,  tiltMax: 28, battery: 1600, hp: 85,  windResist: 0.32, type: 'heli', rotors: 1 },
];

export const FALLBACK_MISSIONS = [
  { id: 'ringrun',  name: 'RING RUN',          brief: 'Fly through 6 nav rings in order. Pure speed.',                          wps: [[300,200,60],[650,-100,90],[900,300,120],[500,700,80],[-100,500,60],[-400,100,45]], radius: 40 },
  { id: 'delivery', name: 'ROOFTOP DELIVERY',  brief: 'Carry cargo to 3 rooftop pads. Hover 2.5 s to drop.',                    wps: [[400,300,95],[-350,450,110],[150,-500,80]], radius: 25, hover: 2.5 },
  { id: 'recon',    name: 'RECON SWEEP',       brief: 'Photograph 5 targets. Stay above 120 m — you are being watched.',        wps: [[500,0,140],[350,600,150],[-300,550,140],[-600,-200,160],[200,-550,140]], radius: 50, minAlt: 120 },
  { id: 'slalom',   name: 'CANYON SLALOM',     brief: 'Thread 8 tight gates between the towers.',                               wps: [[200,100,50],[350,250,55],[500,120,60],[650,300,65],[800,150,70],[950,350,60],[1100,200,55],[1250,400,50]], radius: 22 },
  { id: 'night',    name: 'NIGHT PATROL',      brief: 'Complete the patrol circuit inside 240 s. Night ops.',                   wps: [[600,0,100],[600,600,120],[0,600,100],[-600,600,120],[-600,0,100],[0,-400,90]], radius: 45, timeLimit: 240, forceSky: 'night' },
];

export const FALLBACK_TRACKS = [
  { id: 'city-sprint',   name: 'CITY SPRINT',   city: 'zagreb',  laps: 3, gates: [[250,150,55],[520,320,70],[780,120,60],[900,-180,80],[600,-400,65],[250,-300,50],[0,-80,45]] },
  { id: 'skyline-gp',    name: 'SKYLINE GP',    city: 'newyork', laps: 3, gates: [[300,200,120],[700,450,160],[1000,150,140],[1200,-200,180],[800,-500,150],[350,-400,120],[50,-100,100]] },
  { id: 'harbor-dash',   name: 'HARBOR DASH',   city: 'tokyo',   laps: 2, gates: [[280,120,60],[560,340,75],[860,180,90],[1050,-120,70],[720,-380,60],[380,-260,55],[80,-60,50]] },
  { id: 'desert-vortex', name: 'DESERT VORTEX', city: 'dubai',   laps: 3, gates: [[320,180,140],[680,420,180],[980,200,220],[1150,-160,200],[760,-460,160],[400,-320,130],[60,-90,110]] },
];
