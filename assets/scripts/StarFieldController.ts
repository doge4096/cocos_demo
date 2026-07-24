// 星空背景控制器
// 模拟飞行中星星向后移动 + 随阶段增加的碎石效果

import { _decorator, Component, Graphics, Color } from 'cc';
import { GAME_CONFIG } from './Config';
import { GameManager } from './GameManager';
const { ccclass, property } = _decorator;

interface Star {
  x: number; y: number;
  speed: number;
  size: number;
  alpha: number;
}

// 碎石：比星星大，不规则多边形
interface Debris {
  x: number; y: number;
  speed: number;
  size: number;        // 外接圆半径
  rotation: number;    // 当前旋转角度
  rotSpeed: number;    // 旋转速度
  vertices: number;    // 顶点数（3~5）
  alpha: number;
}

@ccclass('StarFieldController')
export class StarFieldController extends Component {
  @property starCount: number = 80;
  @property minSpeed: number = 30;
  @property maxSpeed: number = 120;
  @property minSize: number = 0.5;
  @property maxSize: number = 2.5;

  // 碎石参数
  @property phase1Debris: number = 3;     // 阶段1 碎石数量
  @property phase2Debris: number = 8;     // 阶段2 碎石数量
  @property phase3Debris: number = 15;    // 阶段3 碎石数量
  @property debrisBaseSpeed: number = 40;  // 碎石基础速度
  @property debrisSpeedPerPhase: number = 30; // 每阶段加速

  private _stars: Star[] = [];
  private _debris: Debris[] = [];
  private _graphics: Graphics | null = null;
  private _halfW: number = 0;
  private _halfH: number = 0;
  private _currentDebrisCount: number = 0;

  onLoad() {
    this._halfW = GameManager.instance?.screenHalfW ?? GAME_CONFIG.DESIGN_WIDTH / 2;
    this._halfH = GameManager.instance?.screenHalfH ?? GAME_CONFIG.DESIGN_HEIGHT / 2;
    this._graphics = this.node.addComponent(Graphics);

    // 初始化星星
    for (let i = 0; i < this.starCount; i++) {
      this._stars.push(this._createStar());
    }

    // 预分配碎石池（取最大阶段数量）
    const maxDebris = Math.max(this.phase1Debris, this.phase2Debris, this.phase3Debris);
    for (let i = 0; i < maxDebris; i++) {
      this._debris.push(this._createDebris());
    }
    this._currentDebrisCount = this.phase1Debris;
  }

  private _createStar(): Star {
    return {
      x: (Math.random() - 0.5) * this._halfW * 2,
      y: (Math.random() - 0.5) * this._halfH * 2,
      speed: this.minSpeed + Math.random() * (this.maxSpeed - this.minSpeed),
      size: this.minSize + Math.random() * (this.maxSize - this.minSize),
      alpha: 100 + Math.random() * 155,
    };
  }

  private _createDebris(): Debris {
    return {
      x: (Math.random() - 0.5) * this._halfW * 2,
      y: (Math.random() - 0.5) * this._halfH * 2,
      speed: this.debrisBaseSpeed + Math.random() * 60,
      size: 3 + Math.random() * 6,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2,
      vertices: 3 + Math.floor(Math.random() * 3), // 3~5边形
      alpha: 60 + Math.random() * 120,
    };
  }

  update(deltaTime: number) {
    if (GameManager.instance?.isPaused) return;

    // 根据阶段更新碎石数量
    const phase = GameManager.instance?.bossesDefeated ?? 0;
    if (phase >= 2) {
      this._currentDebrisCount = this.phase3Debris;
    } else if (phase >= 1) {
      this._currentDebrisCount = this.phase2Debris;
    } else {
      this._currentDebrisCount = this.phase1Debris;
    }
    // 碎石速度随阶段加快
    const debrisSpeedMul = 1 + phase * (this.debrisSpeedPerPhase / this.debrisBaseSpeed);

    // 更新星星
    for (const star of this._stars) {
      star.y -= star.speed * deltaTime;
      if (star.y < -this._halfH) {
        star.y = this._halfH;
        star.x = (Math.random() - 0.5) * this._halfW * 2;
      }
    }

    // 更新碎石（仅活跃的）
    for (let i = 0; i < this._currentDebrisCount; i++) {
      const d = this._debris[i];
      d.y -= d.speed * debrisSpeedMul * deltaTime;
      d.rotation += d.rotSpeed * deltaTime;
      if (d.y < -this._halfH - d.size) {
        d.y = this._halfH + d.size;
        d.x = (Math.random() - 0.5) * this._halfW * 2;
      }
    }

    this._drawAll();
  }

  private _drawAll(): void {
    if (!this._graphics) return;
    this._graphics.clear();

    // 绘制星星（圆点）
    for (const star of this._stars) {
      const b = Math.round(star.alpha);
      this._graphics.fillColor = new Color(b, b, b, b);
      this._graphics.circle(star.x, star.y, star.size);
      this._graphics.fill();
    }

    // 绘制碎石（不规则多边形）
    for (let i = 0; i < this._currentDebrisCount; i++) {
      const d = this._debris[i];
      const a = Math.round(d.alpha);
      // 碎石用暖灰色调
      this._graphics.fillColor = new Color(a, a - 20, a - 40, a);
      this._graphics.strokeColor = new Color(a + 40, a + 20, a, a);

      // 绘制不规则多边形
      const vertCount = d.vertices;
      const r = d.size;
      this._graphics.moveTo(
        d.x + Math.cos(d.rotation) * r,
        d.y + Math.sin(d.rotation) * r
      );
      for (let v = 1; v < vertCount; v++) {
        const angle = d.rotation + (v / vertCount) * Math.PI * 2;
        // 顶点做随机偏移让碎石更不规则
        const jitter = 0.7 + Math.random() * 0.3; // 每帧微变，保持视觉动态
        this._graphics.lineTo(
          d.x + Math.cos(angle) * r * jitter,
          d.y + Math.sin(angle) * r * jitter
        );
      }
      this._graphics.close();
      this._graphics.fill();
      this._graphics.stroke();
    }
  }

  resetStars(): void {
    for (const star of this._stars) {
      star.x = (Math.random() - 0.5) * this._halfW * 2;
      star.y = (Math.random() - 0.5) * this._halfH * 2;
    }
    for (const d of this._debris) {
      d.x = (Math.random() - 0.5) * this._halfW * 2;
      d.y = (Math.random() - 0.5) * this._halfH * 2;
    }
    this._currentDebrisCount = this.phase1Debris;
  }
}
