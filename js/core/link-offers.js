// Web links offered by the game (Blueprint instruction « openLink »). A scene
// can never open a page by itself: it offers a link, the destination host is
// shown, and the player opens it with an explicit click or key press.
export const linkOffers=[];
export function safeWebLink(value){
 const text=typeof value==='string'?value.trim():'';if(!text||text.length>300)return null;
 let url;try{url=new URL(text)}catch{return null}
 // https only, no credentials in the address.
 if(url.protocol!=='https:'||url.username||url.password||!url.hostname.includes('.'))return null;
 return {url:url.href,host:url.hostname};
}
export function offerLink(value,{label='',ttl=12}={}){
 const link=safeWebLink(value);if(!link)return null;
 const offer={...link,label:String(label||'').slice(0,80),ttl:Math.max(1,Math.min(60,Number(ttl)||12))};
 // One offer at a time: the latest interaction wins.
 linkOffers.length=0;linkOffers.push(offer);return offer;
}
export function tickLinkOffers(dt){for(const offer of linkOffers)offer.ttl-=Math.max(0,Number(dt)||0);for(let i=linkOffers.length-1;i>=0;i--)if(linkOffers[i].ttl<=0)linkOffers.splice(i,1)}
export function resetLinkOffers(){linkOffers.length=0}
