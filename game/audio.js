export class SoundEngine{constructor(initialMuted=false){this.ctx=null;this.muted=Boolean(initialMuted);this.lastHeartbeatAt=0;}
setMuted(muted){this.muted=Boolean(muted);}
unlock(){if(this.muted) return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC) return;if(!this.ctx){this.ctx=new AC();}
if(this.ctx.state==="suspended"){this.ctx.resume().catch(()=>{});}
}catch{this.ctx=null;}
}
_tone(freq,dur,type="triangle",gainPeak=0.08,delay=0,freqEnd=null){if(this.muted||!this.ctx) return;try{const now=this.ctx.currentTime+delay;const osc=this.ctx.createOscillator();const gain=this.ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,now);if(freqEnd!==null&&freqEnd>0){osc.frequency.exponentialRampToValueAtTime(freqEnd,now+dur);}
gain.gain.setValueAtTime(0.0001,now);gain.gain.exponentialRampToValueAtTime(Math.max(0.0002,gainPeak),now+0.01);gain.gain.exponentialRampToValueAtTime(0.0001,now+dur);osc.connect(gain);gain.connect(this.ctx.destination);osc.start(now);osc.stop(now+dur+0.02);}catch{}
}
playSwitch(posId){this.unlock();if(posId==="cash"){this._tone(420,0.07,"sine",0.07,0,320);}else if(posId==="long1"){this._tone(520,0.08,"triangle",0.08,0,660);}else if(posId==="long3"){this._tone(620,0.07,"sawtooth",0.06,0,880);this._tone(880,0.09,"triangle",0.07,0.05,1040);}else if(posId==="short1"){this._tone(580,0.09,"triangle",0.08,0,370);}
}
playNews(tone){this.unlock();if(tone==="bear"){this._tone(740,0.09,"square",0.05,0,520);this._tone(520,0.13,"square",0.05,0.1,390);}else if(tone==="bull"){this._tone(587,0.08,"triangle",0.06,0,784);this._tone(784,0.12,"triangle",0.07,0.08,988);}else{this._tone(880,0.07,"sawtooth",0.05,0,660);this._tone(940,0.09,"sawtooth",0.05,0.08,700);}
}
playProfitMilestone(){this.unlock();const notes=[523.25,659.25,783.99,1046.5];notes.forEach((f,idx)=>{this._tone(f,0.14,"triangle",0.07,idx*0.055);});}
playHeartbeat(nowMs){if(this.muted||!this.ctx) return;if(nowMs-this.lastHeartbeatAt<920) return;this.lastHeartbeatAt=nowMs;this._tone(92,0.12,"sine",0.11,0,58);this._tone(84,0.14,"sine",0.09,0.16,52);}
playFinish(tier,liquidated){this.unlock();if(liquidated||tier==="F"){this._tone(240,0.22,"sawtooth",0.09,0,120);this._tone(160,0.42,"sawtooth",0.09,0.18,62);return;}
if(tier==="S+"||tier==="S"||tier==="A"){const fanfare=[523.25,659.25,783.99,1046.5,1318.5];fanfare.forEach((f,idx)=>{this._tone(f,0.22,"triangle",0.08,idx*0.07);});}else{this._tone(440,0.16,"triangle",0.07,0,494);this._tone(523.25,0.22,"triangle",0.07,0.14,523.25);}
}
}