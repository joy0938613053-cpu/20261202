let scene; // 宣告 Three.js 場景物件
let camera; // 宣告 Three.js 透視攝影機物件
let renderer; // 宣告 Three.js WebGL 渲染器物件
let viewSize = 28; // 宣告控制攝影機縮放的 viewSize 變數
let yawAngle = 0.65; // 宣告攝影機水平方位角（控制空拍視角左右轉向）
let pitchDeg = 55; // 宣告攝影機俯視仰角（限制在 15 到 90 度之間）
let isLeftDragging = false; // 記錄滑鼠左鍵是否按住拖曳
let prevMouseX = 0; // 記錄上一幀滑鼠 X 座標
let prevMouseY = 0; // 記錄上一幀滑鼠 Y 座標
let prevTimeMillis = 0; // 記錄前一幀毫秒時間

const movers = []; // 宣告陣列存放往返移動的步行路人與騎腳踏車路人
const movingDecorations = []; // 宣告陣列存放水面與街道移動裝飾物
const walkableZones = []; // 宣告陣列存放所有可走行的平台與橋座區域
const obstacles = []; // 宣告陣列存放街道障礙物碰撞資訊
const lookTarget = new THREE.Vector3(0, 0.7, 0); // 宣告攝影機注視的中心點

let playerGroup = null; // 宣告可由玩家操控的角色根群組
let playerLeftLeg = null; // 宣告主角左腿擺動軸心
let playerRightLeg = null; // 宣告主角右腿擺動軸心
let playerWalkCycle = 0; // 宣告主角走路步態相位
const playerPos = new THREE.Vector3(0, 0.6, 0); // 宣告主角目前三維座標
const playerSpeed = 5.0; // 宣告主角每秒移動速度

function setup() { // p5.js 初始化函式
  noCanvas(); // 不建立 2D p5 畫布，改由 Three.js 接管 WebGL 畫面
  scene = new THREE.Scene(); // 建立 Three.js 場景實例
  scene.background = new THREE.Color(0xb3e5fc); // 設定場景背景為淡藍色
  scene.fog = new THREE.FogExp2(0xb3e5fc, 0.0065); // 加入淡藍色指數霧氣增加空間景深

  const aspect = windowWidth / windowHeight; // 計算目前視窗寬高比
  camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 300); // 建立透視攝影機
  updateCameraTransform(); // 依初始角度與 viewSize 更新攝影機位置與朝向

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); // 建立啟用反鋸齒的渲染器
  renderer.setSize(windowWidth, windowHeight); // 設定渲染器尺寸符合視窗
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 限制最高像素倍率維持流暢度
  renderer.shadowMap.enabled = true; // 啟用陰影貼圖功能
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 設定為柔和陰影（PCFSoftShadowMap）
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // 啟用電影感色調映射
  renderer.toneMappingExposure = 1.05; // 微調畫面整體曝光亮度
  document.body.appendChild(renderer.domElement); // 將 WebGL 畫布掛載到網頁 body

  prevMouseX = mouseX || 0; // 初始化滑鼠 X 位置記錄
  prevMouseY = mouseY || 0; // 初始化滑鼠 Y 位置記錄

  setupLights(scene); // 設定環境光與投射柔和陰影的平行光
  buildScene(scene); // 建立水面、六塊平台、橋座、低多邊形物件、障礙物、移動裝飾與角色
  prevTimeMillis = millis(); // 記錄初始化完成時的毫秒時間
} // setup 函式結束

function draw() { // p5.js 每幀循環繪製函式
  const nowMillis = millis(); // 取得目前經過的毫秒數
  const dt = (nowMillis - prevTimeMillis) / 1000; // 計算與上一幀的時間差（秒）
  prevTimeMillis = nowMillis; // 更新上一幀時間記錄

  updatePlayer(dt); // 更新玩家操控角色移動、橋面/平台高度與障礙物碰撞
  updateMovers(dt); // 更新步行路人與騎腳踏車路人往返移動與動畫
  updateMovingDecorations(dt, nowMillis * 0.001); // 更新街道與水面移動裝飾物動畫
  renderer.render(scene, camera); // 使用透視攝影機渲染整個 3D 場景
} // draw 函式結束

function mouseMoved() { // p5.js 滑鼠移動事件函式（支援空拍視角左右轉向與上下俯仰）
  if (prevMouseX !== undefined && prevMouseY !== undefined) { // 確保已有前一幀滑鼠座標
    const dx = mouseX - prevMouseX; // 計算滑鼠水平移動量
    const dy = mouseY - prevMouseY; // 計算滑鼠垂直移動量
    yawAngle -= dx * 0.008; // 滑鼠左右移動直接讓空拍視角左右轉向
    pitchDeg = constrain(pitchDeg + dy * 0.25, 15, 90); // 滑鼠上下移動調整俯視角度並限制在 15° 到 90° 之間
    updateCameraTransform(); // 立即更新攝影機位置與朝向
  } // 判斷結束
  prevMouseX = mouseX; // 更新滑鼠 X 座標記錄
  prevMouseY = mouseY; // 更新滑鼠 Y 座標記錄
} // mouseMoved 函式結束

function mousePressed() { // p5.js 滑鼠按鍵按下事件函式
  if (mouseButton === LEFT) { // 判斷是否按下滑鼠左鍵
    isLeftDragging = true; // 標記左鍵拖曳中
    prevMouseX = mouseX; // 記錄按下左鍵時的滑鼠 X 座標
    prevMouseY = mouseY; // 記錄按下左鍵時的滑鼠 Y 座標
  } // 判斷結束
} // mousePressed 函式結束

function mouseDragged() { // p5.js 滑鼠拖曳事件函式
  const dx = mouseX - prevMouseX; // 計算水平拖曳位移量
  const dy = mouseY - prevMouseY; // 計算垂直拖曳位移量

  if (mouseButton === LEFT || isLeftDragging) { // 左鍵拖曳時加強左右轉向控制
    yawAngle -= dx * 0.011; // 依水平拖曳量旋轉空拍視角
  } // 左鍵拖曳判斷結束

  pitchDeg = constrain(pitchDeg + dy * 0.25, 15, 90); // 拖曳上下移動調整 15° 到 90° 俯視角
  updateCameraTransform(); // 更新攝影機位置與朝向

  prevMouseX = mouseX; // 更新前一幀滑鼠 X 座標
  prevMouseY = mouseY; // 更新前一幀滑鼠 Y 座標
} // mouseDragged 函式結束

function mouseReleased() { // p5.js 滑鼠按鍵放開事件函式
  if (mouseButton === LEFT) { // 判斷放開的是否為滑鼠左鍵
    isLeftDragging = false; // 結束左鍵拖曳狀態
  } // 判斷結束
} // mouseReleased 函式結束

function mouseWheel(event) { // p5.js 滑鼠滾輪縮放事件函式
  const zoomStep = event.delta * 0.016; // 依滾輪捲動幅度計算 viewSize 變化量
  viewSize = constrain(viewSize + zoomStep, 10, 75); // 更新 viewSize 並限制在 10 到 75 之間
  updateCameraTransform(); // 依最新 viewSize 調整攝影機距離
  return false; // 阻止瀏覽器預設頁面捲動
} // mouseWheel 函式結束

function windowResized() { // p5.js 視窗大小改變事件函式
  if (!camera || !renderer) return; // 若尚未建立攝影機或渲染器則返回
  camera.aspect = windowWidth / windowHeight; // 更新透視攝影機寬高比
  camera.updateProjectionMatrix(); // 重新計算投影矩陣
  renderer.setSize(windowWidth, windowHeight); // 同步調整渲染器尺寸
} // windowResized 函式結束

function updateCameraTransform() { // 依 yawAngle、pitchDeg 與 viewSize 計算空拍透視攝影機座標
  const pitchRad = radians(pitchDeg); // 將俯視角度（15°~90°）轉為弧度
  const distance = viewSize * 1.15; // 將 viewSize 換算為攝影機到注視點的距離
  const horizDist = Math.cos(pitchRad) * distance; // 計算水平平面投影距離
  const vertDist = Math.sin(pitchRad) * distance; // 計算垂直高度距離

  const camX = lookTarget.x + Math.cos(yawAngle) * horizDist; // 計算攝影機 X 座標
  const camZ = lookTarget.z + Math.sin(yawAngle) * horizDist; // 計算攝影機 Z 座標
  const camY = lookTarget.y + vertDist; // 計算攝影機 Y 高度座標

  camera.position.set(camX, camY, camZ); // 設定攝影機三維位置
  camera.lookAt(lookTarget); // 讓攝影機始終朝向注視中心點
} // updateCameraTransform 函式結束

function setupLights(targetScene) { // 設定環境光與投射柔和陰影的平行光
  const hemiLight = new THREE.HemisphereLight(0xe1f5fe, 0x607d8b, 0.85); // 建立半球光模擬天空與水面反射光
  hemiLight.position.set(0, 35, 0); // 設定半球光位置於上方
  targetScene.add(hemiLight); // 將半球光加入場景

  const dirLight = new THREE.DirectionalLight(0xfffde7, 1.35); // 建立主平行光模擬陽光
  dirLight.position.set(24, 34, 22); // 將主光源置於右上方斜側
  dirLight.castShadow = true; // 啟用陰影投射
  dirLight.shadow.mapSize.width = 2048; // 設定陰影貼圖寬度為 2048
  dirLight.shadow.mapSize.height = 2048; // 設定陰影貼圖高度為 2048
  dirLight.shadow.camera.near = 5; // 設定陰影攝影機近裁切面
  dirLight.shadow.camera.far = 110; // 設定陰影攝影機遠裁切面
  const d = 30; // 設定陰影投射範圍半徑
  dirLight.shadow.camera.left = -d; // 設定陰影視錐左邊界
  dirLight.shadow.camera.right = d; // 設定陰影視錐右邊界
  dirLight.shadow.camera.top = d; // 設定陰影視錐上邊界
  dirLight.shadow.camera.bottom = -d; // 設定陰影視錐下邊界
  dirLight.shadow.bias = -0.0005; // 調整陰影偏移量降低自我遮蔽瑕疵
  dirLight.shadow.radius = 4; // 設定陰影模糊半徑產生柔和陰影
  targetScene.add(dirLight); // 將主平行光加入場景
} // setupLights 函式結束

function buildScene(targetScene) { // 建立整個 3D 場景的所有元素
  createWater(targetScene); // 建立淡藍色水面

  const stripeTex = createRedBlackStripeTexture(); // 產生平台側面紅黑斜條紋貼圖
  const basePlatformY = 0.6; // 設定原本三塊方形平台的頂面高度
  const highPlatformY = 1.15; // 設定新增三個可走上平台的頂面高度

  // 原本三塊方形平台（左、中、右） // 區塊註解
  createSquarePlatform(targetScene, -13, basePlatformY, 0, 8.5, 1.2, stripeTex); // 建立左側方形平台
  createSquarePlatform(targetScene, 0, basePlatformY, 0, 8.5, 1.2, stripeTex); // 建立中央方形平台
  createSquarePlatform(targetScene, 13, basePlatformY, 0, 8.5, 1.2, stripeTex); // 建立右側方形平台

  // 新增三個可走上的方形平台（北側高台、南側高台、右側延伸高台） // 區塊註解
  createSquarePlatform(targetScene, 0, highPlatformY, -10.5, 8.0, 1.75, stripeTex); // 建立北側高台
  createSquarePlatform(targetScene, 0, highPlatformY, 10.5, 8.0, 1.75, stripeTex); // 建立南側高台
  createSquarePlatform(targetScene, 23.5, highPlatformY, 0, 7.5, 1.75, stripeTex); // 建立右側延伸高台

  // 連接各平台的咖啡色欄杆橋座 // 區塊註解
  createBridgeBetween(targetScene, -8.75, -4.25, basePlatformY, basePlatformY, 2.4, 0, 0); // 左平台與中平台橋座
  createBridgeBetween(targetScene, 4.25, 8.75, basePlatformY, basePlatformY, 2.4, 0, 0); // 中平台與右平台橋座
  createBridgeBetween(targetScene, 0, 0, basePlatformY, highPlatformY, 2.4, -4.25, -6.5); // 中平台與北側高台斜坡橋座
  createBridgeBetween(targetScene, 0, 0, basePlatformY, highPlatformY, 2.4, 4.25, 6.5); // 中平台與南側高台斜坡橋座
  createBridgeBetween(targetScene, 17.25, 19.75, basePlatformY, highPlatformY, 2.4, 0, 0); // 右平台與右側延伸高台斜坡橋座

  // 低多邊形樹木（圓柱樹幹 + 三顆大小不同的綠色或紫色多面體球） // 區塊註解
  createLowPolyTree(targetScene, -15.2, basePlatformY, -2.6, 'green', 1.0); // 左平台綠色多面體樹
  createLowPolyTree(targetScene, -10.8, basePlatformY, 2.6, 'purple', 0.9); // 左平台紫色多面體樹
  createLowPolyTree(targetScene, -2.6, basePlatformY, -2.7, 'purple', 1.05); // 中平台紫色多面體樹
  createLowPolyTree(targetScene, 2.8, basePlatformY, 2.7, 'green', 0.95); // 中平台綠色多面體樹
  createLowPolyTree(targetScene, 11.0, basePlatformY, -2.6, 'green', 1.0); // 右平台綠色多面體樹
  createLowPolyTree(targetScene, 15.2, basePlatformY, 2.5, 'purple', 1.1); // 右平台紫色多面體樹
  createLowPolyTree(targetScene, -2.5, highPlatformY, -12.5, 'purple', 1.0); // 北側高台紫色多面體樹
  createLowPolyTree(targetScene, 2.6, highPlatformY, 12.5, 'green', 1.05); // 南側高台綠色多面體樹
  createLowPolyTree(targetScene, 25.2, highPlatformY, -2.0, 'purple', 0.95); // 右側延伸高台紫色多面體樹

  // 低多邊形長椅（方塊 + 圓柱拼組） // 區塊註解
  createLowPolyBench(targetScene, -13.0, basePlatformY, 2.8, 0); // 左平台長椅
  createLowPolyBench(targetScene, 0, basePlatformY, -2.8, Math.PI); // 中平台長椅
  createLowPolyBench(targetScene, 12.8, basePlatformY, 2.8, 0); // 右平台長椅
  createLowPolyBench(targetScene, 2.3, highPlatformY, -10.5, -Math.PI / 2); // 北側高台長椅
  createLowPolyBench(targetScene, -2.3, highPlatformY, 10.5, Math.PI / 2); // 南側高台長椅

  // 低多邊形路燈（圓柱 + 方塊拼組） // 區塊註解
  createLowPolyStreetLamp(targetScene, -9.4, basePlatformY, -2.0); // 左平台路燈
  createLowPolyStreetLamp(targetScene, -3.2, basePlatformY, 2.0); // 中平台左側路燈
  createLowPolyStreetLamp(targetScene, 3.2, basePlatformY, -2.0); // 中平台右側路燈
  createLowPolyStreetLamp(targetScene, 9.4, basePlatformY, 2.0); // 右平台路燈
  createLowPolyStreetLamp(targetScene, 2.5, highPlatformY, -8.0); // 北側高台路燈
  createLowPolyStreetLamp(targetScene, -2.5, highPlatformY, 8.0); // 南側高台路燈
  createLowPolyStreetLamp(targetScene, 21.0, highPlatformY, -2.2); // 右側延伸高台路燈

  // 街道障礙物（木箱、護欄、交通錐） // 區塊註解
  createObstacleCrate(targetScene, -11.5, basePlatformY, -1.6, 0.9, 0.9, 0.9); // 左平台木箱障礙物
  createObstacleBarricade(targetScene, -6.5, basePlatformY, 0.95, 0); // 左中橋側護欄障礙物
  createObstacleCone(targetScene, -1.8, basePlatformY, 1.5); // 中平台交通錐障礙物 1
  createObstacleCone(targetScene, 1.9, basePlatformY, -1.5); // 中平台交通錐障礙物 2
  createObstacleCrate(targetScene, 13.8, basePlatformY, -1.4, 1.0, 0.85, 0.95); // 右平台木箱障礙物
  createObstacleBarricade(targetScene, 1.0, highPlatformY, -9.5, 0); // 北側高台護欄障礙物
  createObstacleCrate(targetScene, -1.7, highPlatformY, 9.5, 0.85, 0.85, 0.85); // 南側高台木箱障礙物
  createObstacleCone(targetScene, 22.2, highPlatformY, 1.4); // 右側延伸高台交通錐障礙物

  // 移動裝飾物（水面小船、水面浮標、平台與橋上移動推車、空中旋轉裝飾） // 區塊註解
  createWaterBoatDecoration(targetScene, -6.5, -0.25, 5.8, 0xe53935, 1.1); // 水面紅色小船裝飾
  createWaterBoatDecoration(targetScene, 8.5, -0.25, -6.2, 0xfdd835, 1.2); // 水面黃色小船裝飾
  createWaterBuoyDecoration(targetScene, -18.5, -0.25, 4.5, 0xff7043); // 水面橘色浮標裝飾
  createWaterBuoyDecoration(targetScene, 18.5, -0.25, -5.0, 0x26a69a); // 水面青綠色浮標裝飾
  createMovingCartDecoration(targetScene, new THREE.Vector3(-15.5, basePlatformY, -0.3), new THREE.Vector3(15.5, basePlatformY, -0.3), 2.2); // 平台與橋上往返的移動推車
  createSpinningPropellerDecoration(targetScene, 0, highPlatformY + 3.2, -10.5, 0xffca28); // 北側高台上方旋轉裝飾
  createSpinningPropellerDecoration(targetScene, 23.5, highPlatformY + 3.2, 0, 0xab47bc); // 右側延伸高台上方旋轉裝飾

  // 步行路人與騎腳踏車的路人（起終點均嚴格設定於平台或橋面上） // 區塊註解
  createWalker(targetScene, new THREE.Vector3(-15.5, basePlatformY, 0.6), new THREE.Vector3(15.5, basePlatformY, 0.6), 1.8, 0xff7043, 0x37474f); // 東西向步行路人
  createWalker(targetScene, new THREE.Vector3(0, basePlatformY, -2.5), new THREE.Vector3(0, highPlatformY, -12.5), 1.5, 0x42a5f5, 0x263238); // 中平台經斜坡橋往返北側高台步行路人
  createCyclist(targetScene, new THREE.Vector3(-15.8, basePlatformY, -0.9), new THREE.Vector3(25.5, highPlatformY, -0.9), 3.6, 0xffca28, 0xe53935); // 騎腳踏車路人 1
  createCyclist(targetScene, new THREE.Vector3(15.8, basePlatformY, 0.9), new THREE.Vector3(-15.8, basePlatformY, 0.9), 3.2, 0xab47bc, 0x00897b); // 騎腳踏車路人 2

  // 建立可由玩家操控移動的主角角色（起始於中央平台） // 區塊註解
  createPlayerCharacter(targetScene, new THREE.Vector3(0, basePlatformY, 0)); // 在中央平台建立主角
} // buildScene 函式結束

function createWater(targetScene) { // 建立淡藍色水面
  const waterGeo = new THREE.PlaneGeometry(240, 240, 24, 24); // 建立大型水面幾何平面
  waterGeo.rotateX(-Math.PI / 2); // 旋轉為水平面
  const waterMat = new THREE.MeshStandardMaterial({ // 建立水面材質
    color: 0x64b5f6, // 設定淡藍色水面
    roughness: 0.35, // 設定表面粗糙度
    metalness: 0.1, // 設定金屬度
    flatShading: true // 啟用低多邊形平面著色
  }); // 水面材質結束
  const waterMesh = new THREE.Mesh(waterGeo, waterMat); // 建立水面網格
  waterMesh.position.y = -0.3; // 定位水面在平台下方
  waterMesh.receiveShadow = true; // 水面接收陰影
  targetScene.add(waterMesh); // 加入場景
} // createWater 函式結束

function createRedBlackStripeTexture() { // 產生紅黑斜條紋貼圖供平台側面使用
  const canvas = document.createElement('canvas'); // 建立 2D 畫布
  canvas.width = 128; // 設定貼圖寬度
  canvas.height = 128; // 設定貼圖高度
  const ctx = canvas.getContext('2d'); // 取得 2D 繪圖上下文

  ctx.fillStyle = '#1c1c1c'; // 設定黑色底色
  ctx.fillRect(0, 0, canvas.width, canvas.height); // 填滿黑色背景

  ctx.fillStyle = '#d32f2f'; // 設定紅色斜條紋顏色
  const stripeWidth = 24; // 設定斜條紋寬度
  for (let i = -canvas.height; i < canvas.width * 2; i += stripeWidth * 2) { // 迴圈繪製斜向條紋
    ctx.beginPath(); // 開始路徑
    ctx.moveTo(i, 0); // 左上點
    ctx.lineTo(i + stripeWidth, 0); // 右上點
    ctx.lineTo(i + stripeWidth - canvas.height, canvas.height); // 右下點
    ctx.lineTo(i - canvas.height, canvas.height); // 左下點
    ctx.closePath(); // 封閉路徑
    ctx.fill(); // 填滿紅色斜條紋
  } // 迴圈結束

  const texture = new THREE.CanvasTexture(canvas); // 轉為 Three.js 貼圖
  texture.wrapS = THREE.RepeatWrapping; // 水平重複平鋪
  texture.wrapT = THREE.RepeatWrapping; // 垂直重複平鋪
  texture.repeat.set(3, 1); // 設定水平重複次數
  return texture; // 回傳斜條紋貼圖
} // createRedBlackStripeTexture 函式結束

function createSquarePlatform(targetScene, x, topY, z, size, thickness, stripeTex) { // 建立方形平台並加入可走形平台清單
  const sideMat = new THREE.MeshStandardMaterial({ // 建立側面紅黑斜條紋材質
    map: stripeTex, // 套用紅黑斜條紋貼圖
    roughness: 0.6, // 設定粗糙度
    flatShading: true // 啟用低多邊形平面著色
  }); // 側面材質結束
  const topMat = new THREE.MeshStandardMaterial({ // 建立平台頂面草地材質
    color: 0xa5d6a7, // 設定草綠色
    roughness: 0.8, // 設定粗糙度
    flatShading: true // 啟用低多邊形平面著色
  }); // 頂面材質結束
  const bottomMat = new THREE.MeshStandardMaterial({ // 建立平台底部材質
    color: 0x455a64, // 設定深灰藍
    roughness: 0.8, // 設定粗糙度
    flatShading: true // 啟用低多邊形平面著色
  }); // 底部材質結束

  const materials = [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat]; // 指定六個面材質
  const geo = new THREE.BoxGeometry(size, thickness, size); // 建立方形平台幾何
  const mesh = new THREE.Mesh(geo, materials); // 建立平台網格
  mesh.position.set(x, topY - thickness / 2, z); // 依頂面高度定位平台中心
  mesh.castShadow = true; // 平台投射陰影
  mesh.receiveShadow = true; // 平台接收陰影
  targetScene.add(mesh); // 加入場景

  walkableZones.push({ // 記錄方形平台為可走形區域
    kind: 'box', // 區域類型：方形平台
    minX: x - size / 2, // X 最小邊界
    maxX: x + size / 2, // X 最大邊界
    minZ: z - size / 2, // Z 最小邊界
    maxZ: z + size / 2, // Z 最大邊界
    topY: topY // 平台頂面高度
  }); // 記錄結束
} // createSquarePlatform 函式結束

function createBridgeBetween(targetScene, xStart, xEnd, yStart, yEnd, width, zStart = 0, zEnd = 0) { // 建立咖啡色欄杆橋座並記錄可走形線段區間
  const bridgeGroup = new THREE.Group(); // 建立橋座群組
  const p1 = new THREE.Vector3(xStart, yStart, zStart); // 橋座起點頂面座標
  const p2 = new THREE.Vector3(xEnd, yEnd, zEnd); // 橋座終點頂面座標
  const diff = new THREE.Vector3().subVectors(p2, p1); // 計算起點到終點向量差
  const length = diff.length(); // 計算橋座實際長度
  const center = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5); // 計算橋座中心點

  const woodDarkMat = new THREE.MeshStandardMaterial({ // 建立深咖啡色材質
    color: 0x5d4037, // 設定深咖啡色
    roughness: 0.75, // 設定粗糙度
    flatShading: true // 啟用低多邊形著色
  }); // 材質結束
  const railBrownMat = new THREE.MeshStandardMaterial({ // 建立咖啡色欄杆材質
    color: 0x795548, // 設定咖啡色
    roughness: 0.7, // 設定粗糙度
    flatShading: true // 啟用低多邊形著色
  }); // 材質結束

  const deckThickness = 0.35; // 設定橋面厚度
  const deckGeo = new THREE.BoxGeometry(length, deckThickness, width); // 建立橋面方塊幾何
  const deckMesh = new THREE.Mesh(deckGeo, woodDarkMat); // 建立橋面網格
  deckMesh.position.set(0, -deckThickness / 2, 0); // 橋面頂面貼齊群組局部 Y=0
  deckMesh.castShadow = true; // 橋面投射陰影
  deckMesh.receiveShadow = true; // 橋面接收陰影
  bridgeGroup.add(deckMesh); // 加入橋座群組

  const railHeight = 0.85; // 設定欄杆高度
  const zSides = [-width / 2 + 0.12, width / 2 - 0.12]; // 計算兩側欄杆 Z 位置

  for (const zPos of zSides) { // 建立前後兩側咖啡色欄杆
    const topRailGeo = new THREE.BoxGeometry(length, 0.12, 0.14); // 上方扶手方塊
    const topRail = new THREE.Mesh(topRailGeo, railBrownMat); // 上方扶手網格
    topRail.position.set(0, railHeight, zPos); // 定位上方扶手
    topRail.castShadow = true; // 扶手投射陰影
    topRail.receiveShadow = true; // 扶手接收陰影
    bridgeGroup.add(topRail); // 加入橋座群組

    const midRailGeo = new THREE.BoxGeometry(length, 0.09, 0.1); // 中段橫桿方塊
    const midRail = new THREE.Mesh(midRailGeo, railBrownMat); // 中段橫桿網格
    midRail.position.set(0, railHeight * 0.52, zPos); // 定位中段橫桿
    midRail.castShadow = true; // 中段橫桿投射陰影
    bridgeGroup.add(midRail); // 加入橋座群組

    const postCount = 3; // 每側設置 3 根圓柱立柱
    for (let i = 0; i < postCount; i++) { // 迴圈建立立柱
      const t = postCount === 1 ? 0.5 : i / (postCount - 1); // 計算分布比例
      const px = THREE.MathUtils.lerp(-length / 2 + 0.2, length / 2 - 0.2, t); // 計算立柱局部 X 位置
      const postGeo = new THREE.CylinderGeometry(0.08, 0.08, railHeight, 7); // 建立低多邊形圓柱立柱
      const postMesh = new THREE.Mesh(postGeo, woodDarkMat); // 建立立柱網格
      postMesh.position.set(px, railHeight / 2, zPos); // 定位立柱
      postMesh.castShadow = true; // 立柱投射陰影
      postMesh.receiveShadow = true; // 立柱接收陰影
      bridgeGroup.add(postMesh); // 加入橋座群組
    } // 立柱迴圈結束
  } // 兩側欄杆迴圈結束

  const horizLen = Math.hypot(diff.x, diff.z); // 計算水平跨度
  const yaw = Math.atan2(-diff.z, diff.x); // 計算水平旋轉角度
  const pitch = Math.atan2(diff.y, Math.max(horizLen, 0.0001)); // 計算斜坡仰角
  bridgeGroup.position.copy(center); // 設定橋座群組位置
  bridgeGroup.rotation.order = 'YXZ'; // 設定旋轉順序為先偏航再俯仰
  bridgeGroup.rotation.y = yaw; // 套用水平旋轉
  bridgeGroup.rotation.z = pitch; // 套用斜坡傾斜角度
  targetScene.add(bridgeGroup); // 加入場景

  walkableZones.push({ // 記錄橋座為可走形區域（支援水平與斜坡插值高度）
    kind: 'bridge', // 區域類型：橋座
    x1: xStart, // 起點 X
    z1: zStart, // 起點 Z
    y1: yStart, // 起點高度
    x2: xEnd, // 終點 X
    z2: zEnd, // 終點 Z
    y2: yEnd, // 終點高度
    halfWidth: width * 0.42 // 可行走橋面半寬（內縮欄杆厚度）
  }); // 記錄結束
} // createBridgeBetween 函式結束

function createLowPolyTree(targetScene, x, groundY, z, paletteType, scale) { // 建立圓柱樹幹 + 三顆大小不同綠或紫色多面體球的樹
  const treeGroup = new THREE.Group(); // 建立樹木群組

  const trunkHeight = 1.45 * scale; // 計算樹幹高度
  const trunkGeo = new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, trunkHeight, 7); // 建立圓柱樹幹幾何
  const trunkMat = new THREE.MeshStandardMaterial({ // 建立樹幹材質
    color: 0x6d4c41, // 設定棕褐色樹幹
    roughness: 0.85, // 設定粗糙度
    flatShading: true // 啟用低多邊形著色
  }); // 樹幹材質結束
  const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat); // 建立樹幹網格
  trunkMesh.position.y = trunkHeight / 2; // 樹幹底部貼齊地面
  trunkMesh.castShadow = true; // 樹幹投射陰影
  trunkMesh.receiveShadow = true; // 樹幹接收陰影
  treeGroup.add(trunkMesh); // 加入樹木群組

  const colors = paletteType === 'purple' // 依指定色系選擇紫色或綠色多面體球
    ? [0x9c27b0, 0xba68c8, 0x7b1fa2] // 紫色多面體球色票
    : [0x43a047, 0x66bb6a, 0x2e7d32]; // 綠色多面體球色票

  const crowns = [ // 定義三顆大小不同的多面體球
    { radius: 0.92 * scale, x: 0, y: trunkHeight + 0.55 * scale, z: 0, color: colors[0] }, // 大多面體球
    { radius: 0.68 * scale, x: 0.52 * scale, y: trunkHeight + 0.35 * scale, z: 0.28 * scale, color: colors[1] }, // 中多面體球
    { radius: 0.50 * scale, x: -0.45 * scale, y: trunkHeight + 0.42 * scale, z: -0.32 * scale, color: colors[2] } // 小多面體球
  ]; // 三顆多面體球設定結束

  crowns.forEach((c) => { // 逐一建立三顆多面體球
    const crownGeo = new THREE.IcosahedronGeometry(c.radius, 0); // 建立低多邊形多面體球
    const crownMat = new THREE.MeshStandardMaterial({ // 建立多面體球材質
      color: c.color, // 設定多面體球顏色
      roughness: 0.65, // 設定粗糙度
      flatShading: true // 啟用低多邊形著色
    }); // 材質結束
    const crownMesh = new THREE.Mesh(crownGeo, crownMat); // 建立多面體球網格
    crownMesh.position.set(c.x, c.y, c.z); // 定位多面體球
    crownMesh.rotation.set(c.x * 0.7, c.z * 0.7, 0.2); // 微調旋轉角度
    crownMesh.castShadow = true; // 投射柔和陰影
    crownMesh.receiveShadow = true; // 接收陰影
    treeGroup.add(crownMesh); // 加入樹木群組
  }); // 迴圈結束

  treeGroup.position.set(x, groundY, z); // 定位樹木於平台地面
  targetScene.add(treeGroup); // 加入場景

  obstacles.push({ x: x, z: z, radius: 0.45 * scale }); // 記錄樹幹障礙物半徑
} // createLowPolyTree 函式結束

function createLowPolyBench(targetScene, x, groundY, z, rotY) { // 用方塊與圓柱拼組低多邊形長椅
  const benchGroup = new THREE.Group(); // 建立長椅群組

  const seatMat = new THREE.MeshStandardMaterial({ // 建立椅面與椅背木頭材質
    color: 0x8d6e63, // 設定棕色木頭
    roughness: 0.7, // 設定粗糙度
    flatShading: true // 啟用低多邊形著色
  }); // 材質結束
  const legMat = new THREE.MeshStandardMaterial({ // 建立椅腳金屬材質
    color: 0x37474f, // 設定深鐵灰
    roughness: 0.5, // 設定粗糙度
    flatShading: true // 啟用低多邊形著色
  }); // 材質結束

  const seatGeo = new THREE.BoxGeometry(1.7, 0.12, 0.55); // 建立坐墊方塊
  const seatMesh = new THREE.Mesh(seatGeo, seatMat); // 建立坐墊網格
  seatMesh.position.set(0, 0.48, 0); // 定位坐墊高度
  seatMesh.castShadow = true; // 坐墊投射陰影
  seatMesh.receiveShadow = true; // 坐墊接收陰影
  benchGroup.add(seatMesh); // 加入長椅群組

  const backGeo = new THREE.BoxGeometry(1.7, 0.45, 0.1); // 建立椅背方塊
  const backMesh = new THREE.Mesh(backGeo, seatMat); // 建立椅背網格
  backMesh.position.set(0, 0.78, -0.22); // 定位椅背
  backMesh.rotation.x = -0.15; // 椅背微向後傾
  backMesh.castShadow = true; // 椅背投射陰影
  backMesh.receiveShadow = true; // 椅背接收陰影
  benchGroup.add(backMesh); // 加入長椅群組

  for (const lx of [-0.68, 0.68]) { // 建立左右椅腳圓柱
    const frontLegGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.48, 6); // 前腳圓柱
    const frontLeg = new THREE.Mesh(frontLegGeo, legMat); // 前腳網格
    frontLeg.position.set(lx, 0.24, 0.18); // 定位前腳
    frontLeg.castShadow = true; // 前腳投射陰影
    benchGroup.add(frontLeg); // 加入長椅群組

    const backLegGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.96, 6); // 後腳兼椅背支柱圓柱
    const backLeg = new THREE.Mesh(backLegGeo, legMat); // 後腳網格
    backLeg.position.set(lx, 0.48, -0.22); // 定位後腳
    backLeg.rotation.x = -0.15; // 配合椅背傾斜
    backLeg.castShadow = true; // 後腳投射陰影
    benchGroup.add(backLeg); // 加入長椅群組
  } // 迴圈結束

  benchGroup.position.set(x, groundY, z); // 定位長椅於平台地面
  benchGroup.rotation.y = rotY; // 設定長椅朝向
  targetScene.add(benchGroup); // 加入場景

  obstacles.push({ x: x, z: z, radius: 0.75 }); // 記錄長椅障礙物碰撞半徑
} // createLowPolyBench 函式結束

function createLowPolyStreetLamp(targetScene, x, groundY, z) { // 用圓柱與方塊拼組低多邊形路燈
  const lampGroup = new THREE.Group(); // 建立路燈群組

  const poleMat = new THREE.MeshStandardMaterial({ // 建立燈桿金屬材質
    color: 0x263238, // 設定深灰黑
    roughness: 0.45, // 設定粗糙度
    flatShading: true // 啟用低多邊形著色
  }); // 材質結束
  const bulbMat = new THREE.MeshStandardMaterial({ // 建立燈罩暖黃發光材質
    color: 0xfff59d, // 設定暖黃色
    emissive: 0xffe082, // 設定自發光顏色
    emissiveIntensity: 0.45, // 設定自發光強度
    roughness: 0.3, // 設定粗糙度
    flatShading: true // 啟用低多邊形著色
  }); // 材質結束

  const baseGeo = new THREE.BoxGeometry(0.36, 0.14, 0.36); // 建立底座方塊
  const baseMesh = new THREE.Mesh(baseGeo, poleMat); // 建立底座網格
  baseMesh.position.set(0, 0.07, 0); // 定位底座於地面
  baseMesh.castShadow = true; // 底座投射陰影
  baseMesh.receiveShadow = true; // 底座接收陰影
  lampGroup.add(baseMesh); // 加入路燈群組

  const poleHeight = 2.4; // 設定燈柱高度
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, poleHeight, 7); // 建立圓柱燈柱
  const poleMesh = new THREE.Mesh(poleGeo, poleMat); // 建立燈柱網格
  poleMesh.position.set(0, 0.14 + poleHeight / 2, 0); // 定位燈柱
  poleMesh.castShadow = true; // 燈柱投射陰影
  poleMesh.receiveShadow = true; // 燈柱接收陰影
  lampGroup.add(poleMesh); // 加入路燈群組

  const topY = 0.14 + poleHeight; // 計算燈柱頂端高度
  const armGeo = new THREE.BoxGeometry(0.55, 0.07, 0.07); // 建立燈臂方塊
  const armMesh = new THREE.Mesh(armGeo, poleMat); // 建立燈臂網格
  armMesh.position.set(0.22, topY, 0); // 定位燈臂
  armMesh.castShadow = true; // 燈臂投射陰影
  lampGroup.add(armMesh); // 加入路燈群組

  const shadeGeo = new THREE.BoxGeometry(0.28, 0.12, 0.22); // 建立燈罩方塊
  const shadeMesh = new THREE.Mesh(shadeGeo, bulbMat); // 建立燈罩網格
  shadeMesh.position.set(0.45, topY - 0.06, 0); // 定位燈罩
  shadeMesh.castShadow = true; // 燈罩投射陰影
  lampGroup.add(shadeMesh); // 加入路燈群組

  lampGroup.position.set(x, groundY, z); // 定位路燈於平台地面
  targetScene.add(lampGroup); // 加入場景

  obstacles.push({ x: x, z: z, radius: 0.38 }); // 記錄路燈障礙物碰撞半徑
} // createLowPolyStreetLamp 函式結束

function createObstacleCrate(targetScene, x, groundY, z, w, h, d) { // 建立街道木箱障礙物
  const crateMat = new THREE.MeshStandardMaterial({ // 建立木箱材質
    color: 0xc68642, // 設定木箱暖棕色
    roughness: 0.75, // 設定粗糙度
    flatShading: true // 啟用低多邊形著色
  }); // 材質結束
  const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crateMat); // 建立木箱方塊網格
  boxMesh.position.set(x, groundY + h / 2, z); // 定位木箱貼齊平台地面
  boxMesh.castShadow = true; // 木箱投射陰影
  boxMesh.receiveShadow = true; // 木箱接收陰影
  targetScene.add(boxMesh); // 加入場景

  obstacles.push({ x: x, z: z, radius: Math.max(w, d) * 0.55 }); // 記錄障礙物碰撞半徑
} // createObstacleCrate 函式結束

function createObstacleBarricade(targetScene, x, groundY, z, rotY) { // 建立街道護欄障礙物
  const group = new THREE.Group(); // 建立護欄群組
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xff9800, roughness: 0.6, flatShading: true }); // 警示橘色材質
  const legMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.6, flatShading: true }); // 深灰支架材質

  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 0.12), stripeMat); // 護欄橫桿方塊
  bar.position.set(0, 0.58, 0); // 定位護欄橫桿高度
  bar.castShadow = true; // 投射陰影
  bar.receiveShadow = true; // 接收陰影
  group.add(bar); // 加入群組

  for (const lx of [-0.62, 0.62]) { // 建立左右支架圓柱
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.65, 6), legMat); // 支架圓柱
    leg.position.set(lx, 0.325, 0); // 定位支架
    leg.castShadow = true; // 投射陰影
    group.add(leg); // 加入群組
  } // 迴圈結束

  group.position.set(x, groundY, z); // 定位護欄於地面
  group.rotation.y = rotY; // 設定旋轉角度
  targetScene.add(group); // 加入場景

  obstacles.push({ x: x, z: z, radius: 0.72 }); // 記錄護欄碰撞半徑
} // createObstacleBarricade 函式結束

function createObstacleCone(targetScene, x, groundY, z) { // 建立街道交通錐障礙物
  const group = new THREE.Group(); // 建立交通錐群組
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.7, flatShading: true }); // 黑色底座材質
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff5722, roughness: 0.5, flatShading: true }); // 橘紅錐體材質

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), baseMat); // 交通錐底座方塊
  base.position.set(0, 0.03, 0); // 定位底座
  base.castShadow = true; // 投射陰影
  base.receiveShadow = true; // 接收陰影
  group.add(base); // 加入群組

  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.18, 0.55, 7), coneMat); // 交通錐圓錐柱體
  cone.position.set(0, 0.33, 0); // 定位錐體
  cone.castShadow = true; // 投射陰影
  group.add(cone); // 加入群組

  group.position.set(x, groundY, z); // 定位於地面
  targetScene.add(group); // 加入場景

  obstacles.push({ x: x, z: z, radius: 0.35 }); // 記錄交通錐碰撞半徑
} // createObstacleCone 函式結束

function createWaterBoatDecoration(targetScene, x, y, z, hullHex, scale) { // 建立水面漂浮移動的小船裝飾
  const boat = new THREE.Group(); // 建立小船群組
  const hullMat = new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.55, flatShading: true }); // 船身材質
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, flatShading: true }); // 船艙材質

  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.95 * scale, 0.35 * scale, 1.8 * scale), hullMat); // 船身方塊
  hull.position.set(0, 0.18 * scale, 0); // 定位船身
  hull.castShadow = true; // 投射陰影
  hull.receiveShadow = true; // 接收陰影
  boat.add(hull); // 加入小船群組

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.6 * scale, 0.32 * scale, 0.75 * scale), cabinMat); // 船艙方塊
  cabin.position.set(0, 0.48 * scale, -0.1 * scale); // 定位船艙
  cabin.castShadow = true; // 投射陰影
  boat.add(cabin); // 加入小船群組

  boat.position.set(x, y, z); // 設定初始位置
  targetScene.add(boat); // 加入場景

  movingDecorations.push({ // 加入移動裝飾清單
    type: 'boat', // 水面小船
    mesh: boat, // 網格群組
    baseX: x, // 基準 X
    baseY: y, // 基準 Y
    baseZ: z, // 基準 Z
    phase: Math.random() * Math.PI * 2, // 隨機相位
    speed: 0.9 // 漂浮速度
  }); // 結束
} // createWaterBoatDecoration 函式結束

function createWaterBuoyDecoration(targetScene, x, y, z, colorHex) { // 建立水面上下起伏漂浮的浮標裝飾
  const buoy = new THREE.Group(); // 建立浮標群組
  const floatMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, flatShading: true }); // 浮標材質
  const topMat = new THREE.MeshStandardMaterial({ color: 0xfff59d, emissive: 0xffd54f, emissiveIntensity: 0.35, flatShading: true }); // 頂燈材質

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.45, 7), floatMat); // 浮標圓柱本體
  body.position.set(0, 0.22, 0); // 定位本體
  body.castShadow = true; // 投射陰影
  buoy.add(body); // 加入群組

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 6), topMat); // 浮標頂球
  beacon.position.set(0, 0.55, 0); // 定位頂球
  beacon.castShadow = true; // 投射陰影
  buoy.add(beacon); // 加入群組

  buoy.position.set(x, y, z); // 設定初始位置
  targetScene.add(buoy); // 加入場景

  movingDecorations.push({ // 加入移動裝飾清單
    type: 'buoy', // 水面浮標
    mesh: buoy, // 網格群組
    baseX: x, // 基準 X
    baseY: y, // 基準 Y
    baseZ: z, // 基準 Z
    phase: Math.random() * Math.PI * 2, // 隨機相位
    speed: 2.2 // 起伏速度
  }); // 結束
} // createWaterBuoyDecoration 函式結束

function createMovingCartDecoration(targetScene, startPos, endPos, speed) { // 建立平台與橋上往返移動的小推車裝飾
  const cart = new THREE.Group(); // 建立推車群組
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xef5350, roughness: 0.55, flatShading: true }); // 車體材質
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xfff8e1, roughness: 0.7, flatShading: true }); // 遮陽棚材質
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.7, flatShading: true }); // 車輪材質

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 1.35), bodyMat); // 車體方塊
  body.position.set(0, 0.45, 0); // 定位車體
  body.castShadow = true; // 投射陰影
  body.receiveShadow = true; // 接收陰影
  cart.add(body); // 加入群組

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 1.45), canopyMat); // 頂棚方塊
  canopy.position.set(0, 1.15, 0); // 定位頂棚
  canopy.castShadow = true; // 投射陰影
  cart.add(canopy); // 加入群組

  const wheels = []; // 存放四個圓柱車輪
  for (const wx of [-0.48, 0.48]) { // 左右兩側
    for (const wz of [-0.45, 0.45]) { // 前後兩端
      const wGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 8); // 車輪圓柱
      wGeo.rotateZ(Math.PI / 2); // 橫放車輪
      const wMesh = new THREE.Mesh(wGeo, wheelMat); // 車輪網格
      wMesh.position.set(wx, 0.16, wz); // 定位車輪
      wMesh.castShadow = true; // 投射陰影
      cart.add(wMesh); // 加入群組
      wheels.push(wMesh); // 加入車輪陣列
    } // 內層迴圈結束
  } // 外層迴圈結束

  cart.position.copy(startPos); // 定位於起點
  targetScene.add(cart); // 加入場景

  movingDecorations.push({ // 加入移動裝飾清單
    type: 'cart', // 移動推車
    mesh: cart, // 推車群組
    wheels: wheels, // 車輪陣列
    start: startPos.clone(), // 起點
    end: endPos.clone(), // 終點
    speed: speed, // 速度
    progress: 0, // 進度
    direction: 1 // 方向
  }); // 結束
} // createMovingCartDecoration 函式結束

function createSpinningPropellerDecoration(targetScene, x, y, z, bladeHex) { // 建立會旋轉與起伏的空中裝飾
  const group = new THREE.Group(); // 建立裝飾群組
  const postMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.7, flatShading: true }); // 支柱材質
  const bladeMat = new THREE.MeshStandardMaterial({ color: bladeHex, roughness: 0.5, flatShading: true }); // 葉片材質

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.2, 6), postMat); // 支架圓柱
  post.position.set(0, -0.6, 0); // 向下延伸支架
  post.castShadow = true; // 投射陰影
  group.add(post); // 加入群組

  const rotor = new THREE.Group(); // 建立旋轉葉片群組
  for (let i = 0; i < 4; i++) { // 建立 4 片方塊葉片
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.06), bladeMat); // 葉片方塊
    blade.rotation.z = (Math.PI / 2) * i; // 每片旋轉 90 度
    blade.position.set(Math.cos((Math.PI / 2) * i) * 0.42, Math.sin((Math.PI / 2) * i) * 0.42, 0); // 定位葉片
    blade.castShadow = true; // 投射陰影
    rotor.add(blade); // 加入旋轉群組
  } // 迴圈結束
  group.add(rotor); // 加入裝飾群組

  group.position.set(x, y, z); // 設定位置
  targetScene.add(group); // 加入場景

  movingDecorations.push({ // 加入移動裝飾清單
    type: 'spinner', // 旋轉裝飾
    mesh: group, // 裝飾群組
    rotor: rotor, // 葉片群組
    baseY: y, // 基準高度
    phase: Math.random() * Math.PI * 2 // 隨機相位
  }); // 結束
} // createSpinningPropellerDecoration 函式結束

function createWalker(targetScene, startPos, endPos, speed, shirtHex, pantsHex) { // 建立往返行走的路人
  const root = new THREE.Group(); // 角色根群組
  const bodyPivot = new THREE.Group(); // 身體群組
  root.add(bodyPivot); // 加入根群組

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffccbc, roughness: 0.7, flatShading: true }); // 膚色材質
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.7, flatShading: true }); // 上衣材質
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.7, flatShading: true }); // 長褲材質

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), skinMat); // 頭部球
  head.position.set(0, 1.38, 0); // 設定頭部高度
  head.castShadow = true; // 投射陰影
  bodyPivot.add(head); // 加入身體群組

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.2), shirtMat); // 軀幹方塊
  torso.position.set(0, 1.0, 0); // 設定軀幹高度
  torso.castShadow = true; // 投射陰影
  bodyPivot.add(torso); // 加入身體群組

  const leftLegPivot = new THREE.Group(); // 左腿軸心
  leftLegPivot.position.set(-0.08, 0.76, 0); // 設定左腿關節
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.12), pantsMat); // 左腿方塊
  leftLeg.position.set(0, -0.26, 0); // 向下延伸
  leftLeg.castShadow = true; // 投射陰影
  leftLegPivot.add(leftLeg); // 加入軸心
  bodyPivot.add(leftLegPivot); // 加入身體群組

  const rightLegPivot = new THREE.Group(); // 右腿軸心
  rightLegPivot.position.set(0.08, 0.76, 0); // 設定右腿關節
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.12), pantsMat); // 右腿方塊
  rightLeg.position.set(0, -0.26, 0); // 向下延伸
  rightLeg.castShadow = true; // 投射陰影
  rightLegPivot.add(rightLeg); // 加入軸心
  bodyPivot.add(rightLegPivot); // 加入身體群組

  root.position.copy(startPos); // 定位於起點
  targetScene.add(root); // 加入場景

  movers.push({ // 加入 movers 清單
    mesh: root, // 角色群組
    start: startPos.clone(), // 起點
    end: endPos.clone(), // 終點
    speed: speed, // 速度
    progress: 0, // 進度
    direction: 1, // 方向
    walkCycle: 0, // 步態相位
    leftLeg: leftLegPivot, // 左腿軸心
    rightLeg: rightLegPivot, // 右腿軸心
    isCyclist: false // 步行路人標記
  }); // 結束
} // createWalker 函式結束

function createCyclist(targetScene, startPos, endPos, speed, shirtHex, bikeHex) { // 建立往返騎行的腳踏車路人
  const root = new THREE.Group(); // 騎士根群組
  const bikeMat = new THREE.MeshStandardMaterial({ color: bikeHex, roughness: 0.5, flatShading: true }); // 車架材質
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.8, flatShading: true }); // 輪胎材質
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffccbc, roughness: 0.7, flatShading: true }); // 膚色材質
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.7, flatShading: true }); // 上衣材質

  const wheelRadius = 0.28; // 車輪半徑
  const wheels = []; // 前後輪陣列

  for (const wz of [-0.45, 0.45]) { // 建立前後輪圓柱
    const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.09, 10); // 車輪圓柱
    wheelGeo.rotateZ(Math.PI / 2); // 橫放車輪
    const wheelMesh = new THREE.Mesh(wheelGeo, tireMat); // 車輪網格
    wheelMesh.position.set(0, wheelRadius, wz); // 定位車輪
    wheelMesh.castShadow = true; // 投射陰影
    root.add(wheelMesh); // 加入群組
    wheels.push(wheelMesh); // 加入陣列
  } // 迴圈結束

  const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.95), bikeMat); // 車架方塊
  frameMesh.position.set(0, 0.42, 0); // 定位車架
  frameMesh.castShadow = true; // 投射陰影
  root.add(frameMesh); // 加入群組

  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.06), bikeMat); // 車把手方塊
  handleBar.position.set(0, 0.72, 0.36); // 定位把手
  handleBar.castShadow = true; // 投射陰影
  root.add(handleBar); // 加入群組

  const riderTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.22), shirtMat); // 騎士軀幹方塊
  riderTorso.position.set(0, 0.95, -0.05); // 定位軀幹
  riderTorso.rotation.x = 0.25; // 微向前傾
  riderTorso.castShadow = true; // 投射陰影
  root.add(riderTorso); // 加入群組

  const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), skinMat); // 騎士頭部球
  riderHead.position.set(0, 1.3, 0.05); // 定位頭部
  riderHead.castShadow = true; // 投射陰影
  root.add(riderHead); // 加入群組

  root.position.copy(startPos); // 定位於起點
  targetScene.add(root); // 加入場景

  movers.push({ // 加入 movers 清單
    mesh: root, // 騎士群組
    start: startPos.clone(), // 起點
    end: endPos.clone(), // 終點
    speed: speed, // 速度
    progress: 0, // 進度
    direction: 1, // 方向
    walkCycle: 0, // 韻律相位
    wheels: wheels, // 車輪陣列
    isCyclist: true // 騎車路人標記
  }); // 結束
} // createCyclist 函式結束

function createPlayerCharacter(targetScene, startPos) { // 建立可由玩家鍵盤控制的移動角色
  playerGroup = new THREE.Group(); // 建立主角根群組
  const bodyPivot = new THREE.Group(); // 建立主角身體群組
  playerGroup.add(bodyPivot); // 加入根群組

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffccbc, roughness: 0.7, flatShading: true }); // 膚色材質
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x00acc1, roughness: 0.6, flatShading: true }); // 亮青色外套材質
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e88e5, roughness: 0.7, flatShading: true }); // 藍色長褲材質
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xffca28, roughness: 0.6, flatShading: true }); // 黃色帽子方塊材質

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), skinMat); // 主角頭部球
  head.position.set(0, 1.42, 0); // 定位頭部
  head.castShadow = true; // 投射陰影
  bodyPivot.add(head); // 加入身體群組

  const hat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.26), hatMat); // 主角帽子方塊
  hat.position.set(0, 1.58, 0); // 定位帽子
  hat.castShadow = true; // 投射陰影
  bodyPivot.add(hat); // 加入身體群組

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.22), jacketMat); // 主角軀幹方塊
  torso.position.set(0, 1.02, 0); // 定位軀幹
  torso.castShadow = true; // 投射陰影
  bodyPivot.add(torso); // 加入身體群組

  playerLeftLeg = new THREE.Group(); // 主角左腿軸心
  playerLeftLeg.position.set(-0.085, 0.76, 0); // 設定左腿關節
  const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.54, 0.12), pantsMat); // 左腿方塊
  lLeg.position.set(0, -0.27, 0); // 向下延伸
  lLeg.castShadow = true; // 投射陰影
  playerLeftLeg.add(lLeg); // 加入軸心
  bodyPivot.add(playerLeftLeg); // 加入身體群組

  playerRightLeg = new THREE.Group(); // 主角右腿軸心
  playerRightLeg.position.set(0.085, 0.76, 0); // 設定右腿關節
  const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.54, 0.12), pantsMat); // 右腿方塊
  rLeg.position.set(0, -0.27, 0); // 向下延伸
  rLeg.castShadow = true; // 投射陰影
  playerRightLeg.add(rLeg); // 加入軸心
  bodyPivot.add(playerRightLeg); // 加入身體群組

  playerPos.copy(startPos); // 設定主角起始座標
  playerGroup.position.copy(playerPos); // 套用位置到群組
  targetScene.add(playerGroup); // 加入場景
} // createPlayerCharacter 函式結束

function getWalkableHeightAt(x, z, margin = 0) { // 查詢 (x, z) 是否在平台或橋上並回傳表面高度，若不在可行走區則回傳 null
  let bestY = null; // 初始化最高可行走高度為 null

  for (const zone of walkableZones) { // 走訪所有平台與橋座區域
    if (zone.kind === 'box') { // 判斷方形平台範圍
      if (
        x >= zone.minX + margin &&
        x <= zone.maxX - margin &&
        z >= zone.minZ + margin &&
        z <= zone.maxZ - margin
      ) { // 若在平台頂面合法範圍內
        if (bestY === null || zone.topY > bestY) { // 取最高平台高度
          bestY = zone.topY; // 更新高度
        } // 判斷結束
      } // 範圍判斷結束
    } else if (zone.kind === 'bridge') { // 判斷橋座線段投影範圍
      const vx = zone.x2 - zone.x1; // 橋段 X 向量
      const vz = zone.z2 - zone.z1; // 橋段 Z 向量
      const lenSq = vx * vx + vz * vz; // 橋段長度平方
      if (lenSq > 0.0001) { // 避免零長度除錯
        const t = constrain(((x - zone.x1) * vx + (z - zone.z1) * vz) / lenSq, 0, 1); // 計算投影比例 t（0~1）
        const projX = zone.x1 + t * vx; // 投影點 X
        const projZ = zone.z1 + t * vz; // 投影點 Z
        const perpDist = Math.hypot(x - projX, z - projZ); // 到橋中心線的垂直距離
        if (perpDist <= Math.max(zone.halfWidth - margin, 0.25)) { // 若在橋面寬度內
          const bridgeY = THREE.MathUtils.lerp(zone.y1, zone.y2, t); // 依橋段進度計算高度
          if (bestY === null || bridgeY > bestY) { // 取最高高度
            bestY = bridgeY; // 更新高度
          } // 判斷結束
        } // 寬度判斷結束
      } // 長度判斷結束
    } // 區域類型判斷結束
  } // 迴圈結束

  return bestY; // 回傳可行走表面高度（不在平台或橋上則為 null）
} // getWalkableHeightAt 函式結束

function clampMoveToWalkable(prevX, prevZ, nextX, nextZ, footMargin = 0.35) { // 確保角色永遠停留在平台或橋上，不走到海裡
  const fullY = getWalkableHeightAt(nextX, nextZ, footMargin); // 檢查完整腳步邊界是否仍在平台或橋上
  if (fullY !== null) { // 若整步都在合法平台或橋面上
    return { x: nextX, z: nextZ, y: fullY }; // 直接允許移動
  } // 判斷結束

  const xOnlyY = getWalkableHeightAt(nextX, prevZ, footMargin); // 嘗試僅沿 X 軸滑動貼邊
  if (xOnlyY !== null) { // 若僅 X 方向合法
    return { x: nextX, z: prevZ, y: xOnlyY }; // 沿平台/橋邊緣滑行
  } // 判斷結束

  const zOnlyY = getWalkableHeightAt(prevX, nextZ, footMargin); // 嘗試僅沿 Z 軸滑動貼邊
  if (zOnlyY !== null) { // 若僅 Z 方向合法
    return { x: prevX, z: nextZ, y: zOnlyY }; // 沿平台/橋邊緣滑行
  } // 判斷結束

  const currentY = getWalkableHeightAt(prevX, prevZ, 0); // 取得目前所在合法高度
  return { // 若下一步會掉進海裡則留在原處邊界
    x: prevX, // 維持原 X
    z: prevZ, // 維持原 Z
    y: currentY !== null ? currentY : 0.6 // 維持合法平台/橋面高度
  }; // 回傳結束
} // clampMoveToWalkable 函式結束

function updatePlayer(dt) { // 更新玩家控制角色的移動、防落海邊界與障礙物碰撞
  if (!playerGroup) return; // 若主角尚未建立則返回
  const safeDt = Math.min(dt || 0.016, 0.05); // 限制單幀時間差

  let moveX = 0; // 水平移動分量 X
  let moveZ = 0; // 水平移動分量 Z

  if (keyIsDown(87) || keyIsDown(UP_ARROW)) moveZ -= 1; // 按 W 或向上方向鍵往北移動
  if (keyIsDown(83) || keyIsDown(DOWN_ARROW)) moveZ += 1; // 按 S 或向下方向鍵往南移動
  if (keyIsDown(65) || keyIsDown(LEFT_ARROW)) moveX -= 1; // 按 A 或向左方向鍵往西移動
  if (keyIsDown(68) || keyIsDown(RIGHT_ARROW)) moveX += 1; // 按 D 或向右方向鍵往東移動

  const mag = Math.hypot(moveX, moveZ); // 計算移動向量長度
  let isMoving = false; // 記錄本幀是否實際產生位移

  if (mag > 0) { // 若有移動輸入
    moveX /= mag; // 正規化 X 方向
    moveZ /= mag; // 正規化 Z 方向

    let targetX = playerPos.x + moveX * playerSpeed * safeDt; // 計算目標 X 座標
    let targetZ = playerPos.z + moveZ * playerSpeed * safeDt; // 計算目標 Z 座標

    for (const obs of obstacles) { // 避開街道障礙物
      const dx = targetX - obs.x; // X 軸距離差
      const dz = targetZ - obs.z; // Z 軸距離差
      const dist = Math.hypot(dx, dz); // 實際距離
      const minDist = obs.radius + 0.35; // 最小安全距離
      if (dist < minDist && dist > 0.0001) { // 若靠近障礙物則向外推開
        targetX = obs.x + (dx / dist) * minDist; // 修正 X
        targetZ = obs.z + (dz / dist) * minDist; // 修正 Z
      } // 碰撞修正結束
    } // 障礙物迴圈結束

    const clamped = clampMoveToWalkable(playerPos.x, playerPos.z, targetX, targetZ, 0.32); // 限制只能留在平台與橋上，不跑進海裡
    const movedDist = Math.hypot(clamped.x - playerPos.x, clamped.z - playerPos.z); // 計算實際位移量
    playerPos.x = clamped.x; // 更新合法 X 座標
    playerPos.z = clamped.z; // 更新合法 Z 座標
    playerPos.y = clamped.y; // 更新合法平台或橋面高度
    playerGroup.rotation.y = Math.atan2(moveX, moveZ); // 面向移動方向

    if (movedDist > 0.0001) { // 若有實際移動則播放走路步態
      isMoving = true; // 標記移動中
      playerWalkCycle += safeDt * playerSpeed * 2.4; // 推進走路步態相位
      const swing = Math.sin(playerWalkCycle) * 0.7; // 計算擺腿角度
      playerLeftLeg.rotation.x = swing; // 左腿擺動
      playerRightLeg.rotation.x = -swing; // 右腿反向擺動
    } // 位移判斷結束
  } // 輸入判斷結束

  if (!isMoving) { // 未移動時腿部平滑回正
    playerLeftLeg.rotation.x *= 0.8; // 收回左腿
    playerRightLeg.rotation.x *= 0.8; // 收回右腿
    const steadyY = getWalkableHeightAt(playerPos.x, playerPos.z, 0); // 確認目前平台或橋面高度
    if (steadyY !== null) { // 若在合法表面上
      playerPos.y = steadyY; // 貼齊表面高度
    } // 判斷結束
  } // 未移動分支結束

  const bob = isMoving ? Math.abs(Math.cos(playerWalkCycle)) * 0.045 : 0; // 行走時加入重心起伏
  playerGroup.position.set(playerPos.x, playerPos.y + bob, playerPos.z); // 更新主角三維位置
} // updatePlayer 函式結束

function updateMovers(dt) { // 更新步行路人與騎腳踏車路人往返移動與動畫
  const safeDt = Math.min(dt || 0.016, 0.05); // 限制單幀時間差

  for (const m of movers) { // 走訪所有移動角色
    const totalDist = Math.max(m.start.distanceTo(m.end), 0.001); // 計算起點到終點距離
    const step = (m.speed * safeDt) / totalDist; // 計算本幀進度增量
    m.progress += step * m.direction; // 更新進度

    if (m.progress >= 1) { // 若抵達終點
      m.progress = 1; // 夾緊上限為 1
      m.direction = -1; // 反轉往起點
    } else if (m.progress <= 0) { // 若回到起點
      m.progress = 0; // 夾緊下限為 0
      m.direction = 1; // 反轉往終點
    } // 折返判斷結束

    const horizPos = new THREE.Vector3().lerpVectors(m.start, m.end, m.progress); // 線性插值計算水平位置
    const surfaceY = getWalkableHeightAt(horizPos.x, horizPos.z, 0); // 取得所在平台或橋面高度
    const finalY = surfaceY !== null ? surfaceY : horizPos.y; // 若在平台或橋上則使用精準表面高度
    m.mesh.position.set(horizPos.x, finalY, horizPos.z); // 更新角色位置

    const targetPoint = m.direction === 1 ? m.end : m.start; // 取得目前目標點
    const dx = targetPoint.x - m.mesh.position.x; // X 軸差值
    const dz = targetPoint.z - m.mesh.position.z; // Z 軸差值
    if (Math.hypot(dx, dz) > 0.0001) { // 避免近距離角度抖動
      m.mesh.rotation.y = Math.atan2(dx, dz); // 設定朝向目標點
    } // 面向更新結束

    m.walkCycle += safeDt * m.speed * 4.5; // 推進動畫相位

    if (m.isCyclist) { // 騎腳踏車路人動畫
      for (const w of m.wheels) { // 走訪前後車輪
        w.rotation.x += safeDt * m.speed * 3.5 * m.direction; // 車輪隨方向滾動
      } // 車輪迴圈結束
      m.mesh.position.y += Math.abs(Math.sin(m.walkCycle * 0.5)) * 0.025; // 騎車微幅起伏
    } else { // 步行路人動畫
      const swing = Math.sin(m.walkCycle) * 0.65; // 擺腿角度
      m.leftLeg.rotation.x = swing; // 左腿擺動
      m.rightLeg.rotation.x = -swing; // 右腿反向擺動
      m.mesh.position.y += Math.abs(Math.cos(m.walkCycle)) * 0.04; // 走路重心起伏
    } // 角色動畫分支結束
  } // 迴圈結束
} // updateMovers 函式結束

function updateMovingDecorations(dt, elapsedSec) { // 更新所有移動裝飾物的位置與動畫
  const safeDt = Math.min(dt || 0.016, 0.05); // 限制單幀時間差

  for (const d of movingDecorations) { // 走訪所有移動裝飾
    if (d.type === 'boat') { // 水面小船前後漂移與微幅搖晃
      d.mesh.position.x = d.baseX + Math.sin(elapsedSec * d.speed + d.phase) * 2.4; // 水平漂移
      d.mesh.position.y = d.baseY + Math.sin(elapsedSec * 2.0 + d.phase) * 0.05; // 水面起伏
      d.mesh.rotation.z = Math.sin(elapsedSec * 1.6 + d.phase) * 0.05; // 船身微晃
    } else if (d.type === 'buoy') { // 水面浮標上下起伏
      d.mesh.position.y = d.baseY + Math.sin(elapsedSec * d.speed + d.phase) * 0.12; // 浮標上下浮動
      d.mesh.rotation.y += safeDt * 0.8; // 緩慢自轉
    } else if (d.type === 'cart') { // 平台與橋上移動推車往返移動與車輪滾動
      const totalDist = Math.max(d.start.distanceTo(d.end), 0.001); // 計算路徑距離
      d.progress += ((d.speed * safeDt) / totalDist) * d.direction; // 更新進度
      if (d.progress >= 1) { // 到達終點折返
        d.progress = 1; // 夾緊上限
        d.direction = -1; // 反向
      } else if (d.progress <= 0) { // 回到起點折返
        d.progress = 0; // 夾緊下限
        d.direction = 1; // 正向
      } // 折返判斷結束
      const pos = new THREE.Vector3().lerpVectors(d.start, d.end, d.progress); // 計算推車水平位置
      const surfaceY = getWalkableHeightAt(pos.x, pos.z, 0); // 取得所在平台或橋面高度
      d.mesh.position.set(pos.x, surfaceY !== null ? surfaceY : pos.y, pos.z); // 更新推車位置
      const target = d.direction === 1 ? d.end : d.start; // 目標點
      const dx = target.x - d.mesh.position.x; // X 差值
      const dz = target.z - d.mesh.position.z; // Z 差值
      if (Math.hypot(dx, dz) > 0.0001) { // 更新車頭朝向
        d.mesh.rotation.y = Math.atan2(dx, dz); // 朝向目標
      } // 朝向更新結束
      for (const w of d.wheels) { // 轉動車輪
        w.rotation.x += safeDt * d.speed * 4.0 * d.direction; // 車輪滾動
      } // 車輪迴圈結束
    } else if (d.type === 'spinner') { // 空中旋轉裝飾
      d.mesh.position.y = d.baseY + Math.sin(elapsedSec * 2.2 + d.phase) * 0.22; // 上下浮動
      d.rotor.rotation.z += safeDt * 2.8; // 葉片持續旋轉
    } // 裝飾類型判斷結束
  } // 迴圈結束
} // updateMovingDecorations 函式結束