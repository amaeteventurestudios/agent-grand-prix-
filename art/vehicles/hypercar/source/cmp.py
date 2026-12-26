from PIL import Image
rows=[]
for r,h,fr,fh in (('side-left','side',(.10,.29,.93,.80),(.06,.24,.97,.76)),('front','front',(.20,.20,.80,.88),(.13,.17,.87,.99)),('rear','rear',(.20,.18,.80,.84),(.13,.06,.87,.90))):
    f=lambda p,q:(lambda im:im.crop([int(q[0]*im.width),int(q[1]*im.height),int(q[2]*im.width),int(q[3]*im.height)]))(Image.open(p).convert('RGB'))
    a,b=[x.resize((900,int(x.height*900/x.width))) for x in (f(f'/tmp/ref/{r}.png',fr),f(f'/tmp/h_{h}.png',fh))]; H=max(a.height,b.height); c=Image.new('RGB',(1810,H)); c.paste(a,(0,(H-a.height)//2)); c.paste(b,(910,(H-b.height)//2)); rows.append(c)
m=Image.new('RGB',(1810,sum(r.height+10 for r in rows))); y=0
for r in rows: m.paste(r,(0,y)); y+=r.height+10
m.save('/tmp/cmp.jpg',quality=90)
