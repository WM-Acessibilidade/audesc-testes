(function(root){
 'use strict';
 root.AudescRecuperacaoMicrofone={criar({getContexto,onResultado}){
  let timer=null,ocupado=false,encerrado=false;const observadas=new WeakSet();
  const valido=s=>{const atual=getContexto();return !encerrado&&atual&&atual.key===s.key&&atual.modo===s.modo;};
  async function recuperar(manual=false){if(ocupado||encerrado)return false;const s=getContexto();if(!s)return false;ocupado=true;try{const ok=await s.recuperar(()=>valido(s));if(!ok||!valido(s))return false;observar();onResultado({ok:true,mudo:s.mudo});return true;}catch(e){if(valido(s))onResultado({ok:false,erro:e,manual});return false;}finally{ocupado=false;}}
  function agendar(){if(encerrado)return;clearTimeout(timer);timer=setTimeout(()=>recuperar(),600);}
  function observar(){const s=getContexto();if(!s)onResultado({inativo:true});if(s?.track&&!observadas.has(s.track)){observadas.add(s.track);s.track.addEventListener('ended',agendar);s.track.addEventListener('mute',agendar);}return s;}
  root.navigator.mediaDevices?.addEventListener?.('devicechange',agendar);
  return {recuperar,observar,agendar,parar(){encerrado=true;clearTimeout(timer);root.navigator.mediaDevices?.removeEventListener?.('devicechange',agendar);}};
 }};
})(window);
