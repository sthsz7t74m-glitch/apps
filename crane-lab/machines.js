// All numeric presets are CRANE LAB assumptions, not manufacturer calibration.
export const machines={standard:{name:'標準2本アーム',arms:2,length:.23,hingeGap:.10,opening:.85,low:.45,left:.26,right:.26,third:.26,hold:.22,carry:.16,closeSpeed:1.8},mini:{name:'小型2本アーム',arms:2,length:.15,hingeGap:.075,opening:.85,low:.37,left:.14,right:.14,third:.14,hold:.25,carry:.20,closeSpeed:2},triple:{name:'大型3本アーム（近似）',arms:3,length:.23,hingeGap:.12,opening:.90,low:.39,left:.30,right:.30,third:.30,hold:.18,carry:.13,closeSpeed:1.5}};
export function powerTorque(power,max=.8){return Math.max(0,Math.min(100,power))*max/100}
export function driveTorque(error,velocity,limit,speed){const desired=Math.max(-speed,Math.min(speed,8*error));return Math.max(-limit,Math.min(limit,.25*(desired-velocity)))}
export function phaseLimit(c,index,phase,t){const base=[c.left,c.right,c.third][index];if(phase==='rise')return base*(c.hold+(c.liftBoost-c.hold)*Math.max(0,1-t/Math.max(.01,c.boostTime)));if(phase==='return')return base*c.carry;if(phase==='close')return base*Math.min(1,t/.12);return c.openPower}

// Simulator presets, not measured machine values. Applying is opt-in for saved configurations.
export const difficulty={beginner:[1.25,.65,.55],easy:[1.1,.40,.32],standard:[1,.22,.16],weak:[.85,.15,.10],hard:[.70,.10,.07]};
export function difficultySettings(c,key){const p=difficulty[key],m=machines[c.machine]||machines.standard;if(!p)return {};return {left:m.left*p[0],right:m.right*p[0],third:m.third*p[0],hold:p[1],carry:p[2],liftBoost:p[1],claw:.55,armFriction:.30,boxFriction:.45}}
