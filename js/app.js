import { FilesetResolver, PoseLandmarker } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18";

const $ = (id) => document.getElementById(id);
const video = $("camera"), canvas = $("auraCanvas"), ctx = canvas.getContext("2d");
const startBtn = $("startBtn"), stopBtn = $("stopBtn");
let stream = null, landmarker = null, running = false, raf = 0;
let color = "#36a8ff", intensity = .65, spread = .55, lastFrame = -1, lastTime = 0, frames = 0, fpsTime = 0;
let latestLandmarks = [], particles = [];
const options = {particles:true,rings:true,haze:true};
const connections = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[27,31],[28,30],[28,32]];

function resize(){const r=canvas.getBoundingClientRect();canvas.width=Math.round(r.width*devicePixelRatio);canvas.height=Math.round(r.height*devicePixelRatio);ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0)}
new ResizeObserver(resize).observe(canvas);resize();
function setStatus(active,label){$("statusDot").classList.toggle("active",active);$("statusText").textContent=label}
function setEngine(text){$("engineState").textContent=text}
function clearFrame(){ctx.clearRect(0,0,canvas.width,canvas.height)}
function point(l){return {x:(1-l.x)*canvas.clientWidth,y:l.y*canvas.clientHeight}}
function addParticle(x,y){particles.push({x,y,vx:(Math.random()-.5)*.8,vy:-(.4+Math.random()*1.4),life:35+Math.random()*45,size:1+Math.random()*3})}
function drawAura(landmarks,now){
  const w=canvas.clientWidth,h=canvas.clientHeight; if(!w||!h)return;
  const pts=landmarks.map(point), visible=pts.filter((p,i)=>landmarks[i].visibility===undefined||landmarks[i].visibility>.35);
  if(visible.length<8)return;
  const xs=visible.map(p=>p.x),ys=visible.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const cx=(minX+maxX)/2,cy=(minY+maxY)/2,rx=Math.max(45,(maxX-minX)*(.65+spread*.7)),ry=Math.max(70,(maxY-minY)*(.58+spread*.55));
  const pulse=1+Math.sin(now*.002)*.025;
  if(options.haze){const g=ctx.createRadialGradient(cx,cy,ry*.12,cx,cy,ry*1.1);g.addColorStop(0,color+"00");g.addColorStop(.55,color+"20");g.addColorStop(1,color+"00");ctx.fillStyle=g;ctx.globalAlpha=intensity*.9;ctx.beginPath();ctx.ellipse(cx,cy,rx*pulse,ry*pulse,0,0,Math.PI*2);ctx.fill()}
  ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
  for(let layer=0;layer<3;layer++){ctx.beginPath();for(const [a,b] of connections){if(pts[a]&&pts[b]&&landmarks[a].visibility>.25&&landmarks[b].visibility>.25){ctx.moveTo(pts[a].x,pts[a].y);ctx.lineTo(pts[b].x,pts[b].y)}}ctx.strokeStyle=color;ctx.lineWidth=(18-layer*5)*intensity;ctx.globalAlpha=(.055-layer*.012)*intensity;ctx.shadowColor=color;ctx.shadowBlur=24+layer*12;ctx.stroke()}
  ctx.globalAlpha=.65*intensity;ctx.lineWidth=1.4;ctx.strokeStyle=color;ctx.shadowBlur=12;ctx.beginPath();for(const [a,b] of connections){if(landmarks[a].visibility>.3&&landmarks[b].visibility>.3){ctx.moveTo(pts[a].x,pts[a].y);ctx.lineTo(pts[b].x,pts[b].y)}}ctx.stroke();
  if(options.rings){for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(cx,cy,rx*(.8+i*.19)+Math.sin(now*.0015+i)*5,ry*(.75+i*.17),Math.sin(now*.0004)*.08,0,Math.PI*2);ctx.strokeStyle=color;ctx.globalAlpha=(.19-i*.045)*intensity;ctx.lineWidth=1;ctx.setLineDash([5+i*3,13+i*4]);ctx.stroke()}ctx.setLineDash([])}
  if(options.particles){for(let i=0;i<3;i++){const p=visible[Math.floor(Math.random()*visible.length)];if(Math.random()<.5)addParticle(p.x,p.y)}}
  ctx.restore();
}
function drawParticles(){ctx.save();ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=12;particles=particles.filter(p=>p.life>0);for(const p of particles){p.x+=p.vx;p.y+=p.vy;p.life--;ctx.globalAlpha=Math.min(1,p.life/35)*intensity*.7;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill()}ctx.restore()}
function loop(now){if(!running)return;raf=requestAnimationFrame(loop);if(video.readyState>=2&&video.currentTime!==lastFrame){lastFrame=video.currentTime;const result=landmarker.detectForVideo(video,now);latestLandmarks=result.landmarks||[];$("personCount").textContent=latestLandmarks.length;$("trackingText").textContent=latestLandmarks.length?"TRACKING: "+latestLandmarks.length+" SUBJECT(S)":"TRACKING: SEARCHING";}clearFrame();latestLandmarks.forEach(l=>drawAura(l,now));drawParticles();frames++;if(now-fpsTime>1000){$("fps").textContent=Math.round(frames*1000/(now-fpsTime))+" FPS";frames=0;fpsTime=now}}
async function start(){
  try{
    startBtn.disabled=true;
    startBtn.textContent="REQUESTING CAMERA...";
    setStatus(false,"WAITING FOR CAMERA");
    setEngine("STARTING");

    if(!navigator.mediaDevices?.getUserMedia){
      throw new Error("Camera access requires HTTPS and a supported browser.");
    }

    // Ask for camera access immediately after the user's button click.
    stream=await navigator.mediaDevices.getUserMedia({
      video:{facingMode:"user",width:{ideal:1280},height:{ideal:720}},
      audio:false
    });
    video.srcObject=stream;
    await video.play();

    startBtn.textContent="LOADING AI...";
    setStatus(false,"LOADING AI MODEL");
    const vision=await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm"
    );

    const modelOptions={
      runningMode:"VIDEO",
      numPoses:4,
      minPoseDetectionConfidence:.45,
      minTrackingConfidence:.45
    };

    // Use GPU when available; fall back to CPU on unsupported devices.
    try{
      landmarker=await PoseLandmarker.createFromOptions(vision,{
        ...modelOptions,
        baseOptions:{
          modelAssetPath:"https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          delegate:"GPU"
        }
      });
    }catch(gpuError){
      console.warn("GPU delegate unavailable; switching to CPU.",gpuError);
      landmarker=await PoseLandmarker.createFromOptions(vision,{
        ...modelOptions,
        baseOptions:{
          modelAssetPath:"https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          delegate:"CPU"
        }
      });
    }

    $("stageOverlay").classList.add("hidden");
    running=true;
    setStatus(true,"ENGINE ONLINE");
    setEngine("ACTIVE");
    startBtn.textContent="CAMERA ACTIVE";
    stopBtn.disabled=false;
    $("captureBtn").disabled=false;
    fpsTime=performance.now();
    raf=requestAnimationFrame(loop);
  }catch(err){
    console.error(err);
    stop();
    setStatus(false,"INITIALIZATION FAILED");
    setEngine("ERROR");
    startBtn.disabled=false;
    startBtn.textContent="RETRY CAMERA";
    $("stageOverlay").classList.remove("hidden");
    $("stageOverlay").querySelector("strong").textContent="CAMERA UNAVAILABLE";
    const message=err.name==="NotAllowedError"
      ?"Camera permission was blocked. Allow camera access for this site, then retry."
      :err.name==="NotFoundError"
      ?"No camera was found on this device."
      :err.name==="NotReadableError"
      ?"The camera is busy in another app. Close that app and retry."
      :"Check camera access and your internet connection, then retry.";
    $("stageOverlay").querySelector("small").textContent=message;
  }
}
function stop(){running=false;cancelAnimationFrame(raf);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;latestLandmarks=[];particles=[];clearFrame();$("stageOverlay").classList.remove("hidden");$("personCount").textContent="0";$("trackingText").textContent="TRACKING: INACTIVE";$("fps").textContent="-- FPS";startBtn.disabled=false;startBtn.textContent="⏻ ACTIVATE CAMERA";stopBtn.disabled=true;$("captureBtn").disabled=true;setStatus(false,"SYSTEM STANDBY");setEngine("IDLE")}
startBtn.addEventListener("click",start);stopBtn.addEventListener("click",stop);
document.querySelectorAll(".swatch").forEach(btn=>btn.addEventListener("click",()=>{document.querySelector(".swatch.selected")?.classList.remove("selected");btn.classList.add("selected");color=btn.dataset.color;document.documentElement.style.setProperty("--accent",color);$("themeName").textContent=btn.dataset.name}));
$("intensity").addEventListener("input",e=>{intensity=Number(e.target.value)/100;$("intensityValue").textContent=e.target.value+"%"});
$("radius").addEventListener("input",e=>{spread=Number(e.target.value)/100;$("radiusValue").textContent=e.target.value+"%"});
[["particlesToggle","particles"],["ringsToggle","rings"],["hazeToggle","haze"]].forEach(([id,key])=>$(id).addEventListener("change",e=>options[key]=e.target.checked));
$("captureBtn").addEventListener("click",()=>{const out=document.createElement("canvas");out.width=video.videoWidth;out.height=video.videoHeight;const c=out.getContext("2d");c.save();c.translate(out.width,0);c.scale(-1,1);c.drawImage(video,0,0,out.width,out.height);c.restore();c.drawImage(canvas,0,0,out.width,out.height);const a=document.createElement("a");a.download="auravision-capture.png";a.href=out.toDataURL("image/png");a.click()});
window.addEventListener("beforeunload",()=>{if(stream)stream.getTracks().forEach(t=>t.stop())});
