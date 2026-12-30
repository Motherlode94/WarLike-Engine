// SVG coordinates match the 190 × 92 border boxes, before the graph is zoomed.
// Use a separate lane in each direction and stop just outside the target.
export function animatorWire(from,to,obstacles=[],lane=0){
 const x=(from.x||0)+95,y=(from.y||0)+46,u=(to.x||0)+95,v=(to.y||0)+46;
 const dx=u-x,dy=v-y,sx=Math.sign(dx)||1,sy=Math.sign(dy)||1;
 const shift=9+lane*4;
 if(!dx&&!dy)return 'M '+(x+32)+' '+(y-46)+' c 32 -36 -96 -36 -64 -4';
 const blocked=(horizontal)=>obstacles.some(p=>{
  const a=(p.x||0)+95,b=(p.y||0)+46;
  return horizontal?Math.abs(b-y)<49&&(a-x)*(a-u)<0:Math.abs(a-x)<98&&(b-y)*(b-v)<0;
 });
 if(Math.abs(dy)<40&&!blocked(true)){
  const a=y+sx*shift,b=v+sx*shift;
  return 'M '+(x+95*sx)+' '+a+' L '+(u-100*sx)+' '+b;
 }
 if(Math.abs(dx)<88&&!blocked(false)){
  const a=x-sy*shift,b=u-sy*shift;
  return 'M '+a+' '+(y+46*sy)+' L '+b+' '+(v-51*sy);
 }
 if(Math.abs(dx)<88){
  const edge=x+sy*(114+lane*4);
  return 'M '+(x+95*sy)+' '+y+' H '+edge+' V '+v+' H '+(u+100*sy);
 }
 const top=dy===0?sx:sy;
 const a=x+sx*shift,b=u+sx*shift;
 const gutter=y+top*(66+sx*7+lane*3);
 if(Math.abs(dy)<40)return 'M '+a+' '+(y+46*top)+' V '+gutter+' H '+b+' V '+(v+51*top);
 if(Math.abs(dy)<215)return 'M '+a+' '+(y+46*sy)+' V '+gutter+' H '+b+' V '+(v-51*sy);
 const side=u-sx*(118+lane*4);
 return 'M '+a+' '+(y+46*sy)+' V '+gutter+' H '+side+' V '+(v-sy*shift)+' H '+(u-100*sx);
}
