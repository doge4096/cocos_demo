// 爆炸特效控制器
// 粒子爆炸效果：从中心向四周扩散的彩色粒子，用于 Boss 和敌机被击毁时

import { _decorator, Component, Graphics, Color, Node } from 'cc';
import { GAME_CONFIG } from './Config';
import { AudioManager } from './AudioManager';
const { ccclass } = _decorator;

// 粒子数据结构
interface ParticleData {
  x: number;          // 相对中心 X
  y: number;          // 相对中心 Y
  vx: number;         // 水平速度
  vy: number;         // 垂直速度
  size: number;       // 绘制半径
  startAlpha: number; // 起始透明度
}

@ccclass('ExplosionEffect')
export class ExplosionEffect extends Component {
  private _particles: ParticleData[] = [];
  private _elapsed: number = 0;
  private _duration: number = 0;
  private _graphics: Graphics | null = null;
  private _initialized: boolean = false;

  // 静态工厂方法：在指定位置创建爆炸特效
  static spawnAt(parent: Node, x: number, y: number): void {
    const node = new Node('Explosion');
    node.setPosition(x, y, 0);
    node.setParent(parent);
    const effect = node.addComponent(ExplosionEffect);
    effect._init();
  }

  // 初始化粒子
  private _init(): void {
    // 爆炸音效
    AudioManager.instance?.playSFX('explosion', GAME_CONFIG.SFX_EXPLOSION_VOLUME);

    const count = randomInt(
      GAME_CONFIG.EXPLOSION_PARTICLE_COUNT_MIN,
      GAME_CONFIG.EXPLOSION_PARTICLE_COUNT_MAX
    );
    this._duration = randomRange(
      GAME_CONFIG.EXPLOSION_DURATION_MIN,
      GAME_CONFIG.EXPLOSION_DURATION_MAX
    );

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = randomRange(
        GAME_CONFIG.EXPLOSION_PARTICLE_SPEED_MIN,
        GAME_CONFIG.EXPLOSION_PARTICLE_SPEED_MAX
      );
      this._particles.push({
        x: 0,
        y: 0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: randomRange(2, 6),
        startAlpha: randomRange(200, 255),
      });
    }

    this._graphics = this.node.addComponent(Graphics);
    this._initialized = true;
  }

  update(deltaTime: number): void {
    if (!this._initialized) return;

    this._elapsed += deltaTime;
    const t = this._elapsed / this._duration;

    // 特效结束，销毁节点
    if (t >= 1.0) {
      this.node.destroy();
      return;
    }

    // 更新粒子位置
    for (const p of this._particles) {
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;
    }

    // 重绘所有粒子
    this._drawParticles(t);
  }

  // 绘制所有粒子（颜色从橙渐变到黄，透明度递减）
  private _drawParticles(t: number): void {
    if (!this._graphics) return;
    this._graphics.clear();

    // 解析颜色
    const startR = parseInt(GAME_CONFIG.EXPLOSION_COLOR_START.slice(1, 3), 16);
    const startG = parseInt(GAME_CONFIG.EXPLOSION_COLOR_START.slice(3, 5), 16);
    const startB = parseInt(GAME_CONFIG.EXPLOSION_COLOR_START.slice(5, 7), 16);
    const endR = parseInt(GAME_CONFIG.EXPLOSION_COLOR_END.slice(1, 3), 16);
    const endG = parseInt(GAME_CONFIG.EXPLOSION_COLOR_END.slice(3, 5), 16);
    const endB = parseInt(GAME_CONFIG.EXPLOSION_COLOR_END.slice(5, 7), 16);

    // 颜色插值：前半段从橙到黄，后半段保持黄色但透明度递减
    const colorT = Math.min(t * 2, 1); // 0→1 在 t=0.5 时达到黄色
    const r = Math.round(lerp(startR, endR, colorT));
    const g = Math.round(lerp(startG, endG, colorT));
    const b = Math.round(lerp(startB, endB, colorT));

    for (const p of this._particles) {
      // 透明度：前半段保持起始值，后半段衰减到 0
      let alpha: number;
      if (t < 0.3) {
        alpha = p.startAlpha;
      } else {
        alpha = Math.round(lerp(p.startAlpha, 0, (t - 0.3) / 0.7));
      }

      this._graphics.fillColor = new Color(r, g, b, Math.max(0, alpha));
      this._graphics.circle(p.x, p.y, p.size);
      this._graphics.fill();
    }
  }
}

// 辅助函数
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}
