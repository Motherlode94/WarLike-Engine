// Await the result of asynchronous predicates, rather than treating a Promise as truthy.
export async function waitForBrowserCondition(page,predicate,arg,{timeout=20000}={}){
 const deadline=Date.now()+timeout;
 while(Date.now()<deadline){
  const value=await page.evaluate(predicate,arg);if(value)return value;
  await new Promise(resolve=>setTimeout(resolve,50));
 }
 throw new Error('Browser condition did not become true within '+timeout+' ms: '+String(predicate));
}
