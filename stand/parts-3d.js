import * as T from './vendor/three/three.module.js';

const probe=[
  ['body','Badan dan seal','Rumah probe melindungi bagian internal. Seal membantu menutup sambungan; ketahanan air bergantung pada spesifikasi alat.',/Badan|Seal|Kepala sensor/,[0,.2,0]],
  ['cable','Kabel dan sambungan','Kabel meneruskan daya atau sinyal dari probe ke logger. Jenis konektor dan pengawatan mengikuti petunjuk produsen.',/Kabel|Penyambung/,[.7,.7,0]],
  ['tip','Ujung pengukur','Bagian ini berinteraksi dengan air. Bentuk dan prinsip pengukuran berbeda antarparameter; jaga permukaannya dan ikuti prosedur kalibrasi alat.',/Elemen|Ujung|elektrode|Elektrode|Bulb|Pelindung|pengukur|Tutup sensor|Permukaan|Dudukan|lintasan|ukur/i,[0,-.55,0]],
  ['label','Label dan ilustrasi','Label menunjukkan parameter. Bola dan ikatan pada sensor nitrogen hanya membantu menjelaskan senyawanya, bukan bagian fisik probe.',/.*/,[.7,0,.35]]
];
const definitions={
  logger:[
    ['antenna','Antena','Antena membantu pengiriman data melalui jaringan. Kekuatan sinyal dan waktu pembacaan terakhir perlu diperiksa bersama.',/antena|Antena|sinyal/,[.6,.7,0]],
    ['screen','Layar dan panel','Layar memperagakan alur pembacaan sensor ke logger. Nilai yang tercetak adalah contoh.',/Layar|Penutup|Sekrup/,[0,0,.65]],
    ['ports','Port sensor','Port menghubungkan probe ke logger. Gunakan jenis konektor dan pengawatan yang sesuai dengan perangkat.',/Port/,[0,-.45,0]],
    ['case','Rumah dan dudukan','Rumah melindungi elektronik dan dudukan menahan alat. Posisi dan perlindungan mengikuti kondisi pemasangan sebenarnya.',/.*/,[-.5,0,-.25]]
  ],
  energi:[
    ['screen','Layar pembacaan','Enam besaran listrik ditampilkan dengan satuannya. Energi kumulatif berbeda dari daya sesaat; nilai layar ini adalah contoh.',/pembacaan|Panel/,[0,.25,.65]],
    ['buttons','Tombol meter','Tombol pada meter nyata dapat berpindah tampilan sesuai modelnya. Tombol 3D ini hanya bagian ilustrasi.',/Tombol/,[.55,0,.55]],
    ['terminal','Terminal dan kabel','Sambungan listrik hanya boleh ditangani petugas yang kompeten. Model ini bukan diagram pengawatan.',/terminal|Kabel/,[0,-.5,0]],
    ['case','Rumah dan dudukan','Rumah dan dudukan menjaga posisi meter. Rincian pemasangan mengikuti alat yang digunakan.',/.*/,[-.55,0,-.25]]
  ],
  aerator:[
    ['floats','Pelampung','Pelampung menopang aerator di permukaan air. Keseimbangan bergantung pada susunan alat yang sebenarnya.',/Pelampung/,[0,-.35,.55]],
    ['motor','Motor dan kabel','Motor mengubah energi listrik menjadi gerak. Daya dan sambungannya mengikuti spesifikasi alat, bukan ukuran model ini.',/Motor|motor|Kabel/,[0,.7,0]],
    ['wheels','Poros dan kincir','Poros meneruskan putaran ke bilah kincir. Gerak bilah mengaduk air dan membantu pertukaran gas.',/kincir/,[.85,.15,0]],
    ['frame','Rangka','Rangka menyatukan motor, poros, dan pelampung. Uraian ini memperlihatkan kelompok fungsi, bukan urutan pembongkaran.',/.*/,[-.65,0,0]]
  ],
  brush:[
    ['arm','Lengan dan sikat','Gerak lengan membawa bulu sikat melintasi permukaan probe. Tekanan dan bahan sikat harus sesuai dengan sensor.',/Rakitan sikat/,[.6,-.4,.6]],
    ['motor','Motor dan bracket','Motor menggerakkan lengan; bracket menjaga posisinya. Hindari memaksa gerakan pada alat nyata.',/brush|Brush|Bracket/,[.7,.3,0]],
    ...probe
  ]
};

export function groupParts(components){
  const result=new Map();
  for(const [id,{object}] of components){
    const parts=[],children=[...object.children];
    for(const [key,label,description,pattern,offset] of definitions[id]??probe){
      const members=children.filter(child=>pattern.test(child.name));if(!members.length)continue;
      const group=new T.Group();group.name=label;group.userData.part=key;object.add(group);
      for(const child of members){group.add(child);children.splice(children.indexOf(child),1);}
      group.updateWorldMatrix(true,true);const anchor=group.worldToLocal(new T.Box3().setFromObject(group).getCenter(new T.Vector3()));
      parts.push({id:key,label,description,group,anchor,offset:new T.Vector3(...offset)});
    }
    result.set(id,parts);
  }
  return result;
}
