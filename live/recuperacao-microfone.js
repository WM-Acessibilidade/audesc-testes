(function(root){
 'use strict';
 root.AudescRecuperacaoMicrofone={criar({getContexto,onResultado}){
  let timer=null,ocupado=false,encerrado=false,pendente=false,avisoEspera=false;const observadas=new WeakSet();
  const valido=s=>{const atual=getContexto();return !encerrado&&atual&&atual.key===s.key&&atual.modo===s.modo;};
  function interromper(){if(encerrado||!getContexto())return;pendente=true;if(!avisoEspera){avisoEspera=true;onResultado({aguardando:true});}}
  async function recuperar(manual=false){if(ocupado||encerrado)return false;const s=getContexto();if(!s)return false;if(!manual&&s.track?.muted){interromper();return false;}ocupado=true;pendente=true;try{const ok=await s.recuperar(()=>valido(s));if(!ok||!valido(s))return false;const atual=observar();if(atual?.track?.muted){interromper();return false;}pendente=false;avisoEspera=false;onResultado({ok:true,mudo:s.mudo});return true;}catch(e){if(valido(s))onResultado({ok:false,erro:e,manual});return false;}finally{ocupado=false;}}
  function agendar(){if(encerrado)return;pendente=true;clearTimeout(timer);timer=setTimeout(()=>pendente?recuperar():false,600);}
  function retorno(){if(pendente)agendar();}
  function observar(){const s=getContexto();if(!s){pendente=false;avisoEspera=false;onResultado({inativo:true});}if(s?.track&&!observadas.has(s.track)){observadas.add(s.track);s.track.addEventListener('ended',agendar);s.track.addEventListener('mute',interromper);s.track.addEventListener('unmute',retorno);}return s;}
  root.navigator.mediaDevices?.addEventListener?.('devicechange',agendar);
  return {recuperar,observar,agendar,interromper,retorno,parar(){encerrado=true;clearTimeout(timer);root.navigator.mediaDevices?.removeEventListener?.('devicechange',agendar);}};
 }};
})(window);
