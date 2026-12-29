"""Gera o símbolo Bethel (B com play) em SVG a partir da geometria do logo original."""
import math, pathlib
OUT = [(413,145,30),(940,145,34),(1108,312,28),(987,485,18),(1141,636,30),(962,858,34),(413,858,30)]
PLAY = [(610,342,22),(887,503,20),(610,675,22)]

def path(pts):
    d = []
    for i,(x,y,r) in enumerate(pts):
        ax,ay,_ = pts[i-1]; bx,by,_ = pts[(i+1)%len(pts)]
        def toward(tx,ty):
            l = math.hypot(tx-x,ty-y); return (x+(tx-x)*r/l, y+(ty-y)*r/l)
        p, q = toward(ax,ay), toward(bx,by)
        d.append(("M" if i==0 else "L") + "%.1f %.1f Q%d %d %.1f %.1f" % (p[0],p[1],x,y,q[0],q[1]))
    return "".join(d)+"Z"

D = path(OUT)+path(PLAY)
def svg(fill, box="413 137 729 729", bg=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">{bg}<path fill="{fill}" fill-rule="evenodd" d="{D}"/></svg>\n'

root = pathlib.Path(__file__).resolve().parent.parent
(root/"brand/bethel-mark.svg").write_text(svg("#0b0b0f"))
(root/"brand/bethel-mark-white.svg").write_text(svg("#f5f5f7"))
(root/"brand/bethel-icon.svg").write_text(svg("#f5f5f7","277 2 1000 1000",'<rect x="277" y="2" width="1000" height="1000" rx="230" fill="#0b0b0f"/>'))
(root/"brand/path.txt").write_text(D)
