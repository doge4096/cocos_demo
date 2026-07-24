// 子弹控制器
// 处理子弹移动、出界销毁、绘制
// 支持三种模式：直线垂直（STRAIGHT）、角度移动（ANGLE）、屏幕反弹（BOUNCE）

import { _decorator, Component, Graphics, Color, Sprite, SpriteFrame, ImageAsset, Texture2D, resources } from 'cc';
import { GAME_CONFIG } from './Config';
import { GameManager } from './GameManager';
const { ccclass } = _decorator;

// 子弹移动模式
export enum BulletMode {
  STRAIGHT = 'straight',   // 直线垂直移动（direction 控制上下）
  ANGLE = 'angle',         // 角度移动（dx/dy 速度向量，出界销毁）
  BOUNCE = 'bounce',       // 反弹移动（dx/dy 速度向量，碰边缘反弹）
}

@ccclass('BulletController')
export class BulletController extends Component {
  // 子弹速度（像素/秒）
  speed: number = GAME_CONFIG.BULLET_SPEED_BASE;

  // 方向：1=向上（玩家），-1=向下（敌机）—— 仅 STRAIGHT 模式使用
  direction: number = 1;

  // 子弹颜色
  color: string = GAME_CONFIG.BULLET_COLOR;

  // 子弹尺寸
  bulletWidth: number = GAME_CONFIG.BULLET_SIZE.width;
  bulletHeight: number = GAME_CONFIG.BULLET_SIZE.height;

  // 子弹威力（默认 1）
  power: number = 1;

  // 移动模式
  mode: BulletMode = BulletMode.STRAIGHT;

  // 角度移动的速度分量（ANGLE / BOUNCE 模式使用）
  dx: number = 0;
  dy: number = 0;

  // 最大反弹次数（BOUNCE 模式使用）
  maxBounces: number = 3;

  // 已反弹次数
  private _bounceCount: number = 0;

  // 存活时间上限（BOUNCE 模式兜底，防止无限存留）
  private _lifeTimer: number = 0;
  private _maxLifetime: number = 8; // 秒

  private _initialized: boolean = false;

  onLoad() {
    // 不在此处绘制，等待 init() 调用
  }

  // 初始化子弹参数并绘制
  init(opts: {
    speed?: number;
    direction?: number;
    color?: string;
    width?: number;
    height?: number;
    power?: number;
    mode?: BulletMode;
    dx?: number;
    dy?: number;
    maxBounces?: number;
  }): void {
    if (opts.speed !== undefined) this.speed = opts.speed;
    if (opts.direction !== undefined) this.direction = opts.direction;
    if (opts.color !== undefined) this.color = opts.color;
    if (opts.width !== undefined) this.bulletWidth = opts.width;
    if (opts.height !== undefined) this.bulletHeight = opts.height;
    if (opts.power !== undefined) this.power = opts.power;
    if (opts.mode !== undefined) this.mode = opts.mode;
    if (opts.dx !== undefined) this.dx = opts.dx;
    if (opts.dy !== undefined) this.dy = opts.dy;
    if (opts.maxBounces !== undefined) this.maxBounces = opts.maxBounces;

    this._drawBullet();
    this._initialized = true;
  }

  update(deltaTime: number) {
    if (!this._initialized) return;
    // 暂停时跳过游戏逻辑
    if (GameManager.instance?.isPaused) return;

    const pos = this.node.position;
    const halfW = GameManager.instance?.screenHalfW ?? GAME_CONFIG.DESIGN_WIDTH / 2;
    const halfH = GameManager.instance?.screenHalfH ?? GAME_CONFIG.DESIGN_HEIGHT / 2;
    const margin = 10; // 反弹边距，避免卡在边界

    switch (this.mode) {
      case BulletMode.STRAIGHT:
        // 传统方向移动
        pos.y += this.direction * this.speed * deltaTime;
        this.node.setPosition(pos);

        // 超出屏幕则销毁
        if (Math.abs(pos.y) > halfH + this.bulletHeight) {
          this.node.destroy();
          return;
        }
        break;

      case BulletMode.ANGLE:
        // 角度移动：出界即销毁
        pos.x += this.dx * this.speed * deltaTime;
        pos.y += this.dy * this.speed * deltaTime;
        this.node.setPosition(pos);

        if (Math.abs(pos.x) > halfW + 50 || Math.abs(pos.y) > halfH + 50) {
          this.node.destroy();
          return;
        }
        break;

      case BulletMode.BOUNCE:
        // 反弹移动：碰边缘反弹
        pos.x += this.dx * this.speed * deltaTime;
        pos.y += this.dy * this.speed * deltaTime;

        // 左右边缘反弹
        if (pos.x > halfW - margin) {
          pos.x = halfW - margin;
          this.dx = -Math.abs(this.dx); // 强制向左
          this._bounceCount++;
        } else if (pos.x < -halfW + margin) {
          pos.x = -halfW + margin;
          this.dx = Math.abs(this.dx); // 强制向右
          this._bounceCount++;
        }

        // 上下边缘反弹
        if (pos.y > halfH - margin) {
          pos.y = halfH - margin;
          this.dy = -Math.abs(this.dy); // 强制向下
          this._bounceCount++;
        } else if (pos.y < -halfH + margin) {
          pos.y = -halfH + margin;
          this.dy = Math.abs(this.dy); // 强制向上
          this._bounceCount++;
        }

        this.node.setPosition(pos);

        // 超过最大反弹次数或存活时间过长则销毁
        this._lifeTimer += deltaTime;
        if (this._bounceCount >= this.maxBounces || this._lifeTimer >= this._maxLifetime) {
          this.node.destroy();
          return;
        }
        break;
    }
  }

  // 绘制子弹 —— Sprite 优先，Graphics 兜底
  private _drawBullet(): void {
    // 先用 Graphics（立即可见）
    this._drawBulletFallback();

    // 尝试加载 Sprite
    const texName = this.direction === 1 ? 'textures/bullet_player' : 'textures/bullet_enemy';
    resources.load(texName, ImageAsset, (err, imageAsset) => {
      if (err || !imageAsset) return;
      const texture = new Texture2D();
      texture.image = imageAsset;
      const sf = new SpriteFrame();
      sf.texture = texture;
      const oldGfx = this.node.getComponent(Graphics);
      if (oldGfx) oldGfx.destroy();
      this.scheduleOnce(() => {
        let sprite = this.node.getComponent(Sprite);
        if (!sprite) sprite = this.node.addComponent(Sprite);
        sprite.spriteFrame = sf;
      });
    });
  }

  // Graphics 兜底
  private _drawBulletFallback(): void {
    const oldGraphics = this.node.getComponent(Graphics);
    if (oldGraphics) oldGraphics.clear();
    const graphics = oldGraphics || this.node.addComponent(Graphics);
    const w = this.bulletWidth / 2;
    const h = this.bulletHeight / 2;

    const r = parseInt(this.color.slice(1, 3), 16);
    const g = parseInt(this.color.slice(3, 5), 16);
    const b = parseInt(this.color.slice(5, 7), 16);

    graphics.fillColor = new Color(r, g, b, 255);
    graphics.rect(-w, -h, w * 2, h * 2);
    graphics.fill();

    graphics.fillColor = new Color(r, g, b, 100);
    graphics.rect(-w - 1, -h - 1, (w + 1) * 2, (h + 1) * 2);
    graphics.fill();
  }

  // 获取子弹包围盒（用于碰撞检测）
  getBoundingBox(): { x: number; y: number; w: number; h: number } {
    const pos = this.node.position;
    return {
      x: pos.x,
      y: pos.y,
      w: this.bulletWidth,
      h: this.bulletHeight,
    };
  }
}
