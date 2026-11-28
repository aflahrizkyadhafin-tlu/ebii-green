export async function register() {
  if(process.env.NEXT_RUNTIME==="nodejs"){
  const {mutateState}=await import("@/lib/server/database");
  const {reconcile}=await import("@/lib/server/operations");
  const tick=async()=>{try{await mutateState(state=>reconcile(state));}catch(error){console.error("EBII alarm worker:",error instanceof Error?error.message:"Failed");}};
  // Keep offline detection alive; n8n schedules WhatsApp delivery through the authenticated endpoint.
  setInterval(()=>void tick(),60000).unref();
  }
}
