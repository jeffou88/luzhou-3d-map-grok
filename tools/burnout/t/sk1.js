// 新景檢查：鐵軌上有沒有東西、能不能走過錦帶橋和棧橋、圍欄有沒有擋住
module.exports=async({ev,log})=>{
log(await ev(`return SCENERY.filter(s=>s.x0>136&&s.x1<254&&s.y0>-27&&s.y1<-3).filter(s=>[[s.x0,s.y0],[s.x1,s.y1],[(s.x0+s.x1)/2,(s.y0+s.y1)/2]].some(p=>nearNLine(p[0],p[1],1.2))).map(s=>s.kind+s.x0+','+s.y0).join(' ')||'鐵軌上沒有東西'`));
log(await ev(`const go=(n,x0,y0,x1,y1)=>{for(let i=0;i<=200;i++){const x=x0+(x1-x0)*i/200,y=y0+(y1-y0)*i/200;if(!walkFree(x,y,x,y))return n+' 卡在 '+x.toFixed(1)+','+y.toFixed(1);}return n+' 走得通';},no=(n,x,y)=>n+(walkFree(x,y,x,y)?' 沒擋住！':' 擋住');
const K=SK_KIN,y=(K.y0+K.y1)/2;return [go('錦帶橋',148,y,192,y),go('棧橋',200,-69,200,-56),go('北岸小路',147,-16.4,193,-16.4),go('風車前小路',203,-5.7,250,-5.7),go('風車村中間',226.4,-5.7,226.4,-15),go('松原沙灘',145,113.2,195,113.2),no('池水',170,-8),no('湖水',195,-60),no('棧橋欄杆外',200,-54.9),'拱頂高 '+landZ(170,y).toFixed(2)+'，橋外 '+landZ(170,-6)].join('；')`));
log(await ev(`const L=strollList();return '景點 '+L.length+'；沒圖示：'+L.filter(l=>!STAMP_ICON[l.n||l.name||l.label]).length`));};
