(() => {
  'use strict';
  const preferencia=new URLSearchParams(location.search).get('tactil');
  const movil=preferencia===null ? navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches : preferencia==='1';
  if(!movil) return;
  document.documentElement.classList.add('movil');
  document.querySelector('#cover p').innerHTML='Mueve el <b>joystick</b> para caminar y desliza otro dedo para mirar. Toca <b>Plano</b> para ir a cualquier estancia.';
  const iconos={
    ampliar:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
    reducir:'<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
    cambiar:'<path d="M4 8h16l-4-4M20 16H4l4 4"/>',
    plano:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
    foco:'<path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 20h4m-3 2h2"/>',
    luna:'<path d="M20.9 13A9 9 0 0 1 11 3a9 9 0 1 0 9.9 10z"/>',
    sol:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    puerta:'<path d="M2 21h20M5 21V4h13v17m-4 0V6L5 4M10.7 13h.6"/>',
    cerrar:'<path d="M6 6l12 12M6 18 18 6"/>',
    ir:'<path d="m9 6 6 6-6 6"/>',
    dedo:'<path d="M7 6H2l3-3M2 6l3 3m12-3h5l-3-3m3 3-3 3M10 14V7a1.7 1.7 0 0 1 3.4 0v5l4 .8q2.8.6 2.2 4.5l-.8 4.2H10l-4.1-6Q5 13 7.4 13.2l2.6 2"/>'
  };
  const svg=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+iconos[k]+'</svg>';
  const pisos=['Semisótano','Planta baja','Planta alta'];
  const root=document.createElement('div');
  root.id='tacto';
  root.hidden=true;
  root.innerHTML=`
    <div id="mirar" aria-label="Desliza un dedo para mirar"></div>
    <div class="top">
      <div id="donde" class="cristal"><span id="nivel"></span><strong id="estancia"></strong></div>
      <div class="herramientas">
        <button id="pantalla" class="cristal" hidden></button>
        <button id="plano" class="cristal">${svg('plano')}Plano</button>
      </div>
    </div>
    <div id="punto"></div>
    <div id="ayuda" class="cristal">${svg('dedo')}Desliza para mirar</div>
    <div id="mensaje" role="status" hidden></div>
    <div id="palanca" aria-label="Joystick para caminar">
      <svg viewBox="0 0 120 120"><path d="m54 17 6-5 6 5m-12 86 6 5 6-5M17 54l-5 6 5 6m86 0 5-6-5-6"/></svg>
      <div id="mando"></div>
    </div>
    <div id="acciones">
      <button id="puerta" hidden>${svg('puerta')}<span><b></b><small></small></span></button>
      <div class="pareja">
        <button id="luz" class="cristal">${svg('foco')}Luz</button>
        <button id="ciclo" class="cristal"></button>
      </div>
    </div>
    <div id="mapa" role="dialog" aria-modal="true" aria-label="Plano de la casa" hidden>
      <div class="panel">
        <div class="cabecera"><h2>Plano de la casa</h2><button id="volver" aria-label="Volver a la visita">${svg('cerrar')}</button></div>
        <nav aria-label="Plantas">${pisos.map((p,i)=>'<button data-piso="'+i+'">'+p+'</button>').join('')}</nav>
        <div class="cuerpo">
          <div class="lamina"><div id="dibujo"><img id="planta" alt=""><div id="aqui" hidden></div></div></div>
          <div id="destinos" aria-label="Ir a una estancia"></div>
        </div>
        <div class="ajustes">
          <button id="lado"><span>Joystick</span><strong></strong></button>
          <label>Sensibilidad<input id="giro" type="range" min="0.45" max="2" step="0.05" value="1"></label>
          <label>Campo de visión<input id="vision" type="range" min="48" max="88" value="72"></label>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);
  const el=id=>root.querySelector('#'+id);
  const mirar=el('mirar'),stick=el('palanca'),knob=el('mando'),dialog=el('mapa');
  const destinos=[],ordenes=[];
  let x=0,y=0,dx=0,dy=0,joystick=null,camara=null,previoX=0,previoY=0;
  let nivel=1,plano=1,posX=0,posZ=0,angulo=0,iniciado=false,conEstado=false;
  const aviso=el('ayuda');
  const ocultar=()=>aviso.hidden=true;
  const clave='duplexH.controles.v1';
  const giro=el('giro'),vision=el('vision'),lado=el('lado');
  function colocar(derecha){
    root.classList.toggle('derecha',derecha);
    lado.querySelector('strong').innerHTML=(derecha?'Der.':'Izq.')+svg('cambiar');
    lado.setAttribute('aria-label',derecha?'Mover el joystick a la izquierda':'Mover el joystick a la derecha');
  }
  function guardar(){
    try{
      localStorage.setItem(clave,JSON.stringify({derecha:root.classList.contains('derecha'),
        giro:giro.valueAsNumber,vision:vision.valueAsNumber}));
    }catch{} // El almacenamiento puede estar desactivado.
  }
  let preferencias;
  try{preferencias=JSON.parse(localStorage.getItem(clave))}catch{}
  colocar(preferencias?.derecha===true);
  for(const control of [giro,vision]){
    const valor=preferencias?.[control.id];
    if(Number.isFinite(valor)&&valor>=+control.min&&valor<=+control.max)control.value=valor;
    control.addEventListener('change',guardar);
  }
  lado.onclick=()=>{colocar(!root.classList.contains('derecha'));guardar()};
  const liberarBotones=[];
  const pantalla=el('pantalla'),pagina=document.documentElement;
  const completa=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
  const entrar=pagina.requestFullscreen||pagina.webkitRequestFullscreen;
  const salir=document.exitFullscreen||document.webkitExitFullscreen;
  if(entrar&&salir&&(document.fullscreenEnabled||document.webkitFullscreenEnabled)){
    function actualizarPantalla(){
      const activa=completa();
      pantalla.setAttribute('aria-label',activa?'Salir de pantalla completa':'Pantalla completa');
      pantalla.innerHTML=svg(activa?'reducir':'ampliar');
      reset();
    }
    actualizarPantalla();
    pantalla.hidden=false;
    document.addEventListener('fullscreenchange',actualizarPantalla);
    document.addEventListener('webkitfullscreenchange',actualizarPantalla);
    pantalla.onclick=async()=>{
      ocultar();
      try{
        if(completa())await salir.call(document);
        else await entrar.call(pagina);
      }catch{
        aviso.textContent='Pantalla completa no disponible';
        aviso.hidden=false;setTimeout(ocultar,3000);
      }
    };
  }
  function reset(){
    joystick=camara=null;
    x=y=dx=dy=0;
    knob.style.transform='';
    stick.classList.remove('uso');
    liberarBotones.forEach(liberar=>liberar());
  }
  function pausa(){reset();ordenes.length=0}
  addEventListener('blur',pausa);
  addEventListener('pagehide',pausa);
  document.addEventListener('visibilitychange',pausa);
  addEventListener('resize',()=>{reset();if(!dialog.hidden)ajustar()});
  root.addEventListener('contextmenu',e=>e.preventDefault());
  function conducir(e){
    const r=stick.getBoundingClientRect(),rx=e.clientX-r.left-r.width/2,ry=e.clientY-r.top-r.height/2;
    const radio=r.width*.335,d=Math.hypot(rx,ry),escala=1/Math.max(radio,d);
    const magnitud=Math.max(0,Math.min(1,(d/radio-.10)/.90));
    x=rx*magnitud/Math.max(d,1);y=-ry*magnitud/Math.max(d,1);
    knob.style.transform='translate('+rx*escala*radio+'px,'+ry*escala*radio+'px)';
  }
  stick.onpointerdown=e=>{
    if(joystick!==null)return;
    e.preventDefault();ocultar();joystick=e.pointerId;stick.setPointerCapture(joystick);
    stick.classList.add('uso');conducir(e);
  };
  stick.onpointermove=e=>{if(joystick===e.pointerId)conducir(e)};
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{
    if(joystick!==e.pointerId)return;
    joystick=null;x=y=0;knob.style.transform='';stick.classList.remove('uso');
  };
  mirar.onpointerdown=e=>{
    if(camara!==null)return;
    e.preventDefault();ocultar();camara=e.pointerId;mirar.setPointerCapture(camara);
    previoX=e.clientX;previoY=e.clientY;
  };
  mirar.onpointermove=e=>{
    if(camara!==e.pointerId)return;
    const factor=106*giro.valueAsNumber/Math.min(590,innerHeight,innerWidth);
    dx+=(e.clientX-previoX)*factor;dy+=(e.clientY-previoY)*factor;
    previoX=e.clientX;previoY=e.clientY;
  };
  mirar.onlostpointercapture=mirar.onpointerup=mirar.onpointercancel=e=>{
    if(camara===e.pointerId)camara=null;
  };
  // Un toque en un botón puede ser el segundo dedo. No depende del clic sintético del navegador.
  function boton(obj,fn){
    let id=null;
    liberarBotones.push(()=>{id=null;obj.classList.remove('pulsado')});
    obj.onpointerdown=e=>{if(id===null){id=e.pointerId;obj.setPointerCapture(id);obj.classList.add('pulsado')}};
    obj.onlostpointercapture=obj.onpointercancel=e=>{if(e.pointerId===id){id=null;obj.classList.remove('pulsado')}};
    obj.onpointerup=e=>{
      if(id!==e.pointerId)return;
      id=null;obj.classList.remove('pulsado');
      if(obj.contains(document.elementFromPoint(e.clientX,e.clientY))){ocultar();fn()}
    };
    obj.onclick=e=>{if(e.detail===0)fn()};
  }
  boton(el('puerta'),()=>ordenes.push(1));
  boton(el('luz'),()=>ordenes.push(2));
  boton(el('ciclo'),()=>ordenes.push(3));
  boton(el('plano'),()=>{pausa();dialog.hidden=false;mostrar(nivel)});
  function cerrar(){pausa();dialog.hidden=true}
  boton(el('volver'),cerrar);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.hidden)cerrar()});
  const alturas=[11.65,20.7,13.93],centros=[5.45,6.1,6.54];
  function ajustar(){
    const area=el('dibujo').parentElement;
    const k=Math.min((area.clientWidth-10)/6.26,(area.clientHeight-12)/alturas[plano]);
    el('dibujo').style.width=Math.max(1,k*6.26)+'px';
    el('dibujo').style.height=Math.max(1,k*alturas[plano])+'px';
    const punto=el('aqui');punto.hidden=nivel!==plano;
    punto.style.left=(.5+(posX-2.675)/6.26)*100+'%';
    punto.style.top=Math.min(98,Math.max(2,(.5+(centros[plano]-posZ)/alturas[plano])*100))+'%';
    punto.style.transform='translate(-50%,-50%) rotate('+angulo+'deg)';
  }
  function mostrar(f){
    plano=f;
    root.querySelectorAll('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===f)));
    el('planta').src=['plan0.jpg','plan1.jpg','plan2.jpg'][f];el('planta').alt=pisos[f];
    const lista=el('destinos');lista.replaceChildren();
    destinos.forEach(({id,piso,nombre})=>{
      if(piso!==f)return;
      const b=document.createElement('button');b.textContent=nombre;b.dataset.id=id;b.insertAdjacentHTML('beforeend',svg('ir'));
      b.onclick=()=>{cerrar();ordenes.push(id+10)};lista.appendChild(b);
    });
    lista.scrollTop=0;ajustar();
  }
  root.querySelectorAll('nav button').forEach((b,i)=>boton(b,()=>mostrar(i)));
  function listo(){
    if(!iniciado||!conEstado||!root.hidden)return;
    root.hidden=false;setTimeout(ocultar,6500);
  }
  window.duplexUI={
    iniciar(){iniciado=true;listo()},
    valor(i){
      if(i===0)return x;
      if(i===1)return y;
      if(i===2){const n=dx;dx=0;return n}
      if(i===3){const n=dy;dy=0;return n}
      if(i===4)return !dialog.hidden||document.hidden?-1:ordenes.shift()||0;
      if(i===5)return vision.valueAsNumber;
      return 0;
    },
    destino(id,piso,nombre){destinos[id]={id,piso,nombre}},
    posicion(a,b,t){posX=a;posZ=b;angulo=t},
    estado(piso,zona,luz,noche,puerta,abierta,mensaje){
      nivel=piso;
      el('nivel').textContent=pisos[nivel];
      el('estancia').textContent=zona;
      el('luz').setAttribute('aria-pressed',String(luz));
      el('luz').setAttribute('aria-label',(luz?'Apagar luz de ':'Encender luz de ')+zona);
      el('ciclo').innerHTML=noche?svg('sol')+'Día':svg('luna')+'Noche';
      el('puerta').hidden=!puerta;
      el('puerta').querySelector('b').textContent=abierta?'Cerrar':'Abrir';
      el('puerta').querySelector('small').textContent=puerta;
      el('mensaje').hidden=!mensaje;el('mensaje').textContent=mensaje;
      conEstado=true;listo();
    }
  };
})();
