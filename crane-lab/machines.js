// All numeric presets are CRANE LAB assumptions, not manufacturer calibration.
export const machines={standard:{name:'標準2本アーム',arms:2,length:.23,hingeGap:.10,opening:.85,low:.45,left:.14,right:.14,third:.14,hold:.40,carry:.30,closeSpeed:1.8},mini:{name:'小型2本アーム',arms:2,length:.15,hingeGap:.075,opening:.85,low:.37,left:.08,right:.08,third:.08,hold:.45,carry:.35,closeSpeed:2},triple:{name:'大型3本アーム（近似）',arms:3,length:.23,hingeGap:.12,opening:.90,low:.39,left:.18,right:.18,third:.18,hold:.30,carry:.22,closeSpeed:1.5}};
export function powerTorque(power,max=.8){return Math.max(0,Math.min(100,power))*max/100}
export function driveTorque(error,velocity,limit,speed){const desired=Math.max(-speed,Math.min(speed,8*error));return Math.max(-limit,Math.min(limit,.25*(desired-velocity)))}
export function phaseLimit(c,index,phase,t){const base=[c.left,c.right,c.third][index];if(phase==='rise')return base*(c.hold+(c.liftBoost-c.hold)*Math.max(0,1-t/Math.max(.01,c.boostTime)));if(phase==='return')return base*c.carry;if(phase==='close')return base*Math.min(1,t/.12);return c.openPower}

// Simulator presets, not measured machine values. Applying is opt-in for saved configurations.
export const difficulty={beginner:[1.55,.85,.75],easy:[1.25,.60,.50],standard:[1,.40,.30],weak:[.70,.24,.18],hard:[.50,.18,.12]};
export function difficultySettings(c,key){const p=difficulty[key],m=machines[c.machine]||machines.standard;if(!p)return {};return {left:m.left*p[0],right:m.right*p[0],third:m.third*p[0],hold:p[1],carry:p[2],liftBoost:p[1],claw:.55,armFriction:.30,boxFriction:.45}}
