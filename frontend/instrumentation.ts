export async function register() {
  if(process.env.NEXT_RUNTIME==="nodejs"){
  const {mutateState}=await import("@/lib/server/database");
  const {reconcile,deliverNotifications}=await import("@/lib/server/operations");
  const tick=async()=>{try{mutateState(state=>reconcile(state));await deliverNotifications();}catch(error){console.error("EBII alarm worker:",error instanceof Error?error.message:"Failed");}};
  // Keep offline detection alive even when no browser is open; SQLite claims prevent concurrent delivery.
  setInterval(()=>void tick(),60000).unref();
  }
}
