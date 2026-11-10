export const STORAGE_KEY = 'sivia.stand.examples.mobilenet025.v1';
export const MIN_EXAMPLES = 3;
export const MAX_EXAMPLES = 8;

export function normalize(values) {
  const norm = Math.sqrt(values.reduce((sum,value) => sum + value * value,0));
  return norm > 1e-8 && Number.isFinite(norm) ? Array.from(values,value => value / norm) : null;
}
export function readExamples(storage, allowed) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw || raw.length > 2000000) return {};
    const value = JSON.parse(raw), result = {};
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    for (const id of allowed) {
      if (!Array.isArray(value[id])) continue;
      result[id] = value[id].slice(0,MAX_EXAMPLES).filter(vector => Array.isArray(vector) && vector.length === 256 && vector.every(Number.isFinite)).map(normalize).filter(Boolean);
    }
    return result;
  } catch { return {}; }
}
export function chooseMatch(query, examples) {
  const scores = Object.entries(examples).filter(([,vectors]) => vectors.length >= MIN_EXAMPLES).map(([id,vectors]) => {
    const similarities = vectors.filter(vector => vector.length === query.length).map(vector => vector.reduce((sum,value,index) => sum + value * query[index],0)).sort((a,b) => b-a);
    return { id, score: similarities.length >= MIN_EXAMPLES ? (similarities[0]+similarities[1])/2 : -1 };
  }).sort((a,b) => b.score-a.score);
  // Reject close matches rather than guessing between probes with a similar appearance.
  return scores.length >= 2 && scores[0].score >= .9 && scores[0].score-scores[1].score >= .035 ? scores[0].id : null;
}
export function motionDirection(previous, current, width, height) {
  if (!previous || previous.length !== current.length) return null;
  let left=0,right=0,count=0;
  for (let y=5;y<height-5;y++) for (let x=3;x<width-3;x++) {
    if(x>width*.43 && x<width*.57) continue;
    const i=(y*width+x)*4;
    const delta=(Math.abs(current[i]-previous[i])+Math.abs(current[i+1]-previous[i+1])+Math.abs(current[i+2]-previous[i+2]))/3;
    if(delta>35) {if(x<width/2) left++;else right++;} count++;
  }
  const threshold=count*.055;
  return left>threshold && left>right*1.7 ? 'left' : right>threshold && right>left*1.7 ? 'right' : null;
}

let featureModelPromise;
function loadLibrary() {
  if(window.tf) return Promise.resolve();
  return new Promise((resolve,reject) => {
    const script=document.createElement('script');script.src='/stand/vendor/tf.min.js';script.async=true;
    script.onload=resolve;script.onerror=()=>{script.remove();reject(new Error('Berkas pengenal belum berhasil dimuat. Periksa koneksi lalu coba lagi.'));};
    document.head.append(script);
  });
}
export function loadFeatureModel() {
  if(!featureModelPromise) featureModelPromise=(async()=>{
    await loadLibrary();await window.tf.ready();
    const base=await window.tf.loadLayersModel('/stand/vendor/model/model.json');
    return window.tf.model({inputs:base.inputs,outputs:base.getLayer('conv_pw_13_relu').output});
  })().catch(error=>{featureModelPromise=null;throw error;});
  return featureModelPromise;
}
export async function imageVector(canvas) {
  const model=await loadFeatureModel(), tf=window.tf;
  const embedding=tf.tidy(()=>{
    let pixels=tf.browser.fromPixels(canvas);
    if(pixels.shape[0]!==224 || pixels.shape[1]!==224) pixels=tf.image.resizeBilinear(pixels,[224,224]);
    const input=pixels.toFloat().div(127.5).sub(1).expandDims(0);
    return model.predict(input).mean([1,2]).reshape([256]);
  });
  try {return normalize(await embedding.data());} finally {embedding.dispose();}
}
