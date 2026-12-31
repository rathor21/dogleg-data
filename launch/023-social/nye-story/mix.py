"""The sound of the story, 21 s. `python3 mix.py [out.wav]`. Needs numpy and ffmpeg. All of it is synthesized in soundkit.py."""
import sys
import numpy as np, soundkit as sk
D=21; SR=48000
bed=sk.music(D,120,[(0,"sneaky"),(4.5,"groove"),(9,"build"),(12,"silence"),(12.5,"sneaky"),(14,"silence"),(14.5,"drop"),(19,"out")])
def cut(a,d,fade=.02):
    a=a[:int(d*SR)].copy(); n=int(fade*SR); a[-n:]*=np.linspace(1,0,n)[:,None]; return a
def fw(t,g,pan,seed):
    s=t-sk.FIREWORK_BURST; return (s,sk.firework(seed)[:int((D-s)*SR)],g,pan)
ev=[(0,sk.pop(),-10,0),(.8,sk.pop(),-13,0),(.9,sk.pop(),-13,0),(1.0,sk.pop(),-12,0),(.95,sk.whoosh(1.3,True),-10,0),
 fw(2.5,-9,-.4,1),fw(2.92,-15,.1,2),fw(3.45,-16,-.4,3),
 (4.08,sk.whoosh(.58,True),-6,0),(4.5,sk.sub_hit(),-9,0),(4.5,sk.putt_tap(),-7,0),(4.80,sk.pop(),-19,0),
 (4.75,sk.pop(),-13,.2),(4.9,sk.rubber_stretch(.95),-14,.1),
 (5.5,sk.chat_ping(),-3,-.2),(6.4,sk.pop(),-7,.2),(6.4,sk.keyclick(),-9,.2),
 (7.5,sk.putt_tap(),0,0),(7.5,sk.whoosh(.7,False),-8,0),(7.7,cut(sk.ball_roll(4.3),4.3),-12,0),
 *[(t,sk.tick(n),-5+i*.5,0) for i,(t,n) in enumerate([(9,5),(9.5,4),(10,3),(10.5,2),(11,1)])],
 *[(t,sk.sub_hit(),-17,0) for t in (10.5,11,11.5)],
 (12.0,sk.cup_drop(),1,0),(12.5,sk.chat_ping(),-3,-.2),(13.2,sk.pop(),-6,.2),(13.2,sk.keyclick(),-8,.2),
 (13.92,sk.whoosh(.6,True),-6,0),fw(14.5,-4,0,4),(14.5,sk.sub_hit(),-10,0),fw(14.75,-11,-.5,5),fw(15.0,-10,.5,6),fw(15.25,-12,0,7),
 (15.42,sk.whoosh(.25,True),-14,0),(15.72,sk.keyclick(),-10,0),(16.0,sk.keyclick(),-10,0),(15.56,sk.win_sting(),-11,0),
 (16.5,sk.chat_ping(),-2,0),fw(17.0,-18,.5,8),
 (17.72,sk.whoosh(.38,True),-10,0),(18.0,sk.sub_hit(),-12,0),(18.0,sk.putt_tap(),-8,0),(18.22,sk.pop(),-16,0),(18.42,sk.pop(),-14,0),
 fw(18.4,-16,-.5,10),fw(19.2,-17,.5,11),fw(20.0,-18,-.4,12)]
info={}; out=sk.mix(ev,bed,D,info=info); sk.write_wav(sys.argv[1] if len(sys.argv)>1 else 'mix.wav',out); print(info,sk.measure(out),len(out)/SR)
db=lambda s:20*np.log10(np.sqrt((s**2).mean())+1e-9)
print([round(float(db(out[int(t*SR):int((t+.5)*SR)])),1) for t in np.arange(0,D,.5)])
