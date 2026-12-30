import numpy as np,sys
def read(f):
    b=open(f,'rb').read(); i=b.index(b'\n\n')+2; j=b.index(b'\n',i); p=b[i:j].split(); H,W=int(p[1]),int(p[3]); d=np.frombuffer(b,np.uint8,offset=j+1); o=np.zeros((H,W,4),np.uint8); k=0
    for y in range(H):
        k+=4
        for c in range(4):
            x=0
            while x<W:
                n=int(d[k]); k+=1
                if n>128: n-=128; o[y,x:x+n,c]=d[k]; k+=1
                else: o[y,x:x+n,c]=d[k:k+n]; k+=n
                x+=n
    return o[...,:3].astype(np.float32)*np.exp2(o[...,3:].astype(np.float32)-136)
